package com.imzako.zako.blog;

import org.commonmark.node.*;
import org.commonmark.parser.IncludeSourceSpans;
import org.commonmark.parser.Parser;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.util.UriUtils;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.text.Normalizer;
import java.util.*;
import java.util.regex.Pattern;

@Configuration
@EnableScheduling
class BlogAssetScheduling {}

@Service
class BlogAssets {
    private final BlogRepository repository;
    private final SecureRandom random = new SecureRandom();
    private static final Parser PARSER = Parser.builder().includeSourceSpans(IncludeSourceSpans.BLOCKS_AND_INLINES).build();
    private static final Pattern PERMANENT = Pattern.compile("^/api/images/([0-9a-fA-F-]{36})(?:/[^?#]*)?$");

    BlogAssets(BlogRepository repository) { this.repository = repository; }

    Map<String, Object> upload(MultipartFile file, String owner) throws IOException {
        if (file.isEmpty() || file.getSize() > 10485760) throw BlogService.bad("图片大小必须为 1 字节～10MB");
        byte[] bytes = file.getBytes();
        String type = BlogImageService.detectType(bytes);
        String seed = System.currentTimeMillis() + ":" + HexFormat.of().formatHex(random.generateSeed(32));
        String hash;
        try { hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(seed.getBytes(StandardCharsets.UTF_8))); }
        catch (Exception ex) { throw new IllegalStateException(ex); }
        String token = hash + "." + extension(type);
        repository.insertTemp(token, owner, type, bytes);
        return Map.of("url", "/temp/" + token, "size", bytes.length, "contentType", type);
    }

    BlogRepository.TempImage readTemp(String token, String owner) {
        return repository.temp(token, owner, false).orElseThrow(() -> BlogService.bad("临时图片不存在或已过期"));
    }

    @Scheduled(fixedDelay = 3600000, initialDelay = 3600000)
    public void cleanup() { repository.cleanupTemps(); }

    // Called inside the same transaction that saves the article, including image promotion and URL rewrites.
    BlogPost finish(BlogPost post, String owner) {
        String markdown = post.markdown();
        var document = MarkdownMetadata.parse(markdown);
        String body = document.body();
        int headerLength = markdown.length() - body.length();
        List<Image> images = new ArrayList<>();
        PARSER.parse(body).accept(new AbstractVisitor() {
            @Override public void visit(Image image) { images.add(image); }
        });
        Set<String> usedNames = new HashSet<>();
        Set<UUID> usedIds = new HashSet<>();
        Map<String, BlogRepository.TempImage> temps = new HashMap<>();
        Map<String, String> replacements = new HashMap<>();
        List<Edit> edits = new ArrayList<>();
        for (Image image : images) {
            String alt = alt(image);
            String url = promote(image.getDestination(), alt, post.id(), owner, usedNames, usedIds, temps);
            if (url == null) continue;
            replacements.putIfAbsent(image.getDestination(), url);
            var spans = image.getSourceSpans();
            if (spans.isEmpty()) throw BlogService.bad("无法确定图片在 Markdown 中的位置");
            int start = spans.getFirst().getInputIndex();
            var last = spans.getLast();
            int end = last.getInputIndex() + last.getLength();
            String title = image.getTitle() == null ? "" : " \"" + image.getTitle().replace("\\", "\\\\").replace("\"", "\\\"") + "\"";
            String label = alt.replace("\\", "\\\\").replace("[", "\\[").replace("]", "\\]");
            edits.add(new Edit(start, end, "![" + label + "](" + url + title + ")"));
        }
        String picture = post.picture();
        if (picture != null) {
            String updated = replacements.get(picture);
            if (updated == null) updated = promote(picture, "封面", post.id(), owner, usedNames, usedIds, temps);
            if (updated != null) picture = updated;
        }
        var rewritten = new StringBuilder(body);
        edits.sort(Comparator.comparingInt(Edit::start).reversed());
        for (Edit edit : edits) rewritten.replace(edit.start(), edit.end(), edit.value());
        String header = markdown.substring(0, headerLength);
        if (post.picture() != null && picture != null && !post.picture().equals(picture))
            header = header.replace(post.picture(), picture);
        for (String token : temps.keySet()) repository.deleteTemp(token, owner);
        return new BlogPost(post.id(), post.slug(), post.title(), post.excerpt(), post.tags(), post.publishedAt(),
                post.readingMinutes(), picture, header + rewritten);
    }

    private String promote(String source, String alt, UUID postId, String owner, Set<String> usedNames,
                           Set<UUID> usedIds, Map<String, BlogRepository.TempImage> temps) {
        UUID id = null;
        String type;
        byte[] bytes;
        if (source.startsWith("/temp/")) {
            String token = source.substring(6);
            var temp = temps.computeIfAbsent(token, key -> repository.temp(key, owner, true)
                    .orElseThrow(() -> BlogService.bad("临时图片已过期或不属于当前登录会话，请重新上传")));
            type = temp.contentType(); bytes = temp.data();
        } else {
            var match = PERMANENT.matcher(source);
            if (!match.matches()) return null;
            var stored = repository.image(UUID.fromString(match.group(1))).orElse(null);
            if (stored == null || !stored.postId().equals(postId)) return null;
            type = stored.contentType(); bytes = stored.data();
            if (!usedIds.contains(stored.id())) id = stored.id();
        }
        String base = filename(alt);
        String ext = extension(type);
        String name = base + "." + ext;
        int number = 2;
        while (!usedNames.add(name.toLowerCase(Locale.ROOT))) name = base + "-" + number++ + "." + ext;
        if (id == null) {
            id = UUID.randomUUID();
            repository.insertImage(id, postId, name, type, bytes);
        } else repository.renameImage(id, name);
        usedIds.add(id);
        return "/api/images/" + id + "/" + UriUtils.encodePathSegment(name, StandardCharsets.UTF_8);
    }

    private static String alt(Image image) {
        StringBuilder value = new StringBuilder();
        image.accept(new AbstractVisitor() {
            @Override public void visit(Text text) { value.append(text.getLiteral()); }
            @Override public void visit(Code code) { value.append(code.getLiteral()); }
            @Override public void visit(SoftLineBreak line) { value.append(' '); }
            @Override public void visit(HardLineBreak line) { value.append(' '); }
        });
        return value.toString();
    }

    private static String filename(String alt) {
        String name = Normalizer.normalize(alt, Normalizer.Form.NFC).replaceAll("[<>:\"/\\\\|?*\\p{Cntrl}]", "_")
                .strip().replaceAll("[. ]+$", "");
        if (name.isBlank()) name = "image";
        int points = name.codePointCount(0, name.length());
        if (points > 100) name = name.substring(0, name.offsetByCodePoints(0, 100));
        return name;
    }

    static String extension(String type) {
        return switch (type) {
            case "image/png" -> "png";
            case "image/jpeg" -> "jpg";
            case "image/webp" -> "webp";
            case "image/gif" -> "gif";
            case "image/avif" -> "avif";
            default -> throw BlogService.bad("不支持的图片类型");
        };
    }

    private record Edit(int start, int end, String value) {}
}
