package com.imzako.zako.blog;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.text.Normalizer;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
class BlogService {
    private final BlogRepository repository;
    private final BlogAssets assets;
    BlogService(BlogRepository repository, BlogAssets assets) { this.repository = repository; this.assets = assets; }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Map<String, Object> list(int page, int pageSize, String tag, String q) {
        if (page < 1 || pageSize < 1 || pageSize > 100) throw bad("page 至少为 1，pageSize 范围为 1～100");
        if (tag.length() > 100 || q.length() > 300) throw bad("标签或搜索关键词过长");
        return repository.list(page, pageSize, normalize(tag.trim()), q.trim());
    }

    public List<String> tags() { return repository.tags(); }

    BlogPost require(String slug, boolean lock) {
        return repository.find(slug, lock).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "文章不存在"));
    }

    public Map<String, Object> detail(String slug) { return require(slug, false).response(true); }

    @Transactional
    public Map<String, Object> create(Map<String, Object> input, String owner) {
        BlogPost post = build(input, null);
        repository.save(post, true);
        post = assets.finish(post, owner);
        repository.save(post, false);
        return post.response(true);
    }

    @Transactional
    public Map<String, Object> update(String slug, Map<String, Object> input, String owner) {
        BlogPost post = build(input, require(slug, true));
        post = assets.finish(post, owner);
        repository.save(post, false);
        return post.response(true);
    }

    @Transactional
    public void delete(String slug) { repository.delete(require(slug, true).id()); }

    private BlogPost build(Map<String, Object> input, BlogPost old) {
        boolean create = old == null;
        String markdown = input.containsKey("content") ? text(input.get("content"), "content", 2_000_000)
                : create ? "" : old.markdown();
        if (create && !input.containsKey("content")) throw bad("缺少 Markdown content");
        MarkdownMetadata document = MarkdownMetadata.parse(markdown);
        // Only newly submitted frontmatter participates in a partial update.
        Map<?, ?> meta = create || input.containsKey("content") ? document.fields() : Map.of();
        String slug = text(value(input, meta, "slug", create ? null : old.slug()), "slug", 200).trim();
        if (slug.isEmpty() || slug.matches(".*[/?#\\\\\\s\\p{Cntrl}].*") || slug.equals(".") || slug.equals(".."))
            throw bad("slug 不能为空或包含空白、/、\\、?、#");
        String title = text(value(input, meta, "title", create ? null : old.title()), "title", 300).trim();
        if (title.isEmpty()) throw bad("title 不能为空");
        String excerpt = text(value(input, meta, "excerpt", create ? "" : old.excerpt()), "excerpt", 10_000);
        List<String> tags;
        if (input.containsKey("tags")) tags = tags(input.get("tags"));
        else if (input.containsKey("tag")) tags = tags(input.get("tag"));
        else if (input.containsKey("category")) tags = tags(input.get("category"));
        else if (meta.containsKey("tags") || meta.containsKey("tag")) {
            var combined = new LinkedHashSet<>(tags(meta.get("tags")));
            combined.addAll(tags(meta.get("tag")));
            tags = List.copyOf(combined);
        } else tags = create ? List.of() : old.tags();
        if (tags.size() > 50) throw bad("每篇文章最多 50 个标签");
        Object date = input.containsKey("publishedAt") ? input.get("publishedAt")
                : meta.containsKey("date") ? meta.get("date") : meta.get("publishedAt");
        OffsetDateTime published = date == null ? create ? OffsetDateTime.now(ZoneOffset.UTC) : old.publishedAt() : date(date);
        if (input.containsKey("publishedAt") && date == null) throw bad("publishedAt 不能为 null");
        String picture = create ? null : old.picture();
        if (input.containsKey("picture") || input.containsKey("coverUrl") || meta.containsKey("picture") || meta.containsKey("coverUrl")) {
            Object raw = input.containsKey("picture") ? input.get("picture") : input.containsKey("coverUrl") ? input.get("coverUrl")
                    : meta.containsKey("picture") ? meta.get("picture") : meta.get("coverUrl");
            picture = raw == null ? null : text(raw, "picture", 2000).trim();
            if (picture != null && picture.isEmpty()) picture = null;
            if (picture != null) {
                picture = picture.replace("{blog}", slug);
                if (picture.startsWith("./")) picture = "/" + picture.substring(2);
                if (!picture.matches("(?i)^(https?://[^\\s]+|/(?!/)[^\\s]*)$") || picture.indexOf('\\') >= 0)
                    throw bad("picture 必须是站内绝对路径或 HTTP(S) 地址");
            }
        }
        int minutes = Math.max(1, (int) Math.ceil(document.body().codePointCount(0, document.body().length()) / 400.0));
        return new BlogPost(create ? UUID.randomUUID() : old.id(), slug, title, excerpt, tags, published, minutes, picture, markdown);
    }

    private static Object value(Map<String, Object> input, Map<?, ?> meta, String key, Object fallback) {
        return input.containsKey(key) ? input.get(key) : meta.containsKey(key) ? meta.get(key) : fallback;
    }

    private static OffsetDateTime date(Object value) {
        try {
            if (value instanceof Date d) return d.toInstant().atOffset(ZoneOffset.UTC);
            return OffsetDateTime.parse(text(value, "publishedAt", 100));
        } catch (RuntimeException ex) { throw bad("发布时间必须是带时区的 ISO 8601 日期"); }
    }

    private static String text(Object value, String name, int max) {
        if (!(value instanceof String s) || s.length() > max || s.indexOf('\0') >= 0)
            throw bad(name + " 必须是字符串且长度不超过 " + max);
        return s;
    }

    private static List<String> tags(Object value) {
        if (value == null) return List.of();
        var values = value instanceof List<?> list ? list : List.of(value);
        var result = new LinkedHashSet<String>();
        for (Object item : values) {
            for (String part : text(item, "tag", 5000).split("[,，]")) {
                String tag = normalize(part.trim().replaceAll("^([\"'])(.*)\\1$", "$2").trim());
                if (tag.length() > 100) throw bad("标签最长 100 个字符");
                if (!tag.isEmpty()) result.add(tag);
            }
        }
        return new ArrayList<>(result);
    }

    private static String normalize(String value) { return Normalizer.normalize(value, Normalizer.Form.NFC); }
    static ResponseStatusException bad(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
}
