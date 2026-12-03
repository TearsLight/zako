package com.imzako.zako.blog;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;

@Service
class BlogImageService {
    private final BlogRepository repository;
    private final BlogService posts;
    BlogImageService(BlogRepository repository, BlogService posts) { this.repository = repository; this.posts = posts; }

    @Transactional
    public Map<String, Object> upload(String slug, MultipartFile file) throws IOException {
        var post = posts.require(slug, true);
        if (file.isEmpty() || file.getSize() > 10 * 1024 * 1024) throw BlogService.bad("图片大小必须为 1 字节～10MB");
        byte[] bytes = file.getBytes();
        String type = detectType(bytes);
        String filename = file.getOriginalFilename();
        if (filename == null) filename = "image";
        filename = filename.replace('\\', '/');
        filename = filename.substring(filename.lastIndexOf('/') + 1).replaceAll("[\\p{Cntrl}]", "");
        if (filename.isBlank()) filename = "image";
        if (filename.length() > 255) filename = filename.substring(filename.length() - 255);
        UUID id = UUID.randomUUID();
        repository.insertImage(id, post.id(), filename, type, bytes);
        return Map.of("id", id.toString(), "url", "/api/images/" + id,
                "filename", filename, "contentType", type, "size", bytes.length);
    }

    public BlogRepository.Image get(UUID id) {
        return repository.image(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "图片不存在"));
    }

    static String detectType(byte[] data) {
        if (data.length >= 24 && (data[0] & 255) == 137 && ascii(data, 1, 3).equals("PNG")
                && data[4] == 13 && data[5] == 10 && data[6] == 26 && data[7] == 10) return "image/png";
        if (data.length >= 3 && (data[0] & 255) == 255 && (data[1] & 255) == 216 && (data[2] & 255) == 255) return "image/jpeg";
        if (data.length >= 13 && (ascii(data, 0, 6).equals("GIF87a") || ascii(data, 0, 6).equals("GIF89a"))) return "image/gif";
        if (data.length >= 16 && ascii(data, 0, 4).equals("RIFF") && ascii(data, 8, 4).equals("WEBP")) return "image/webp";
        if (data.length >= 16 && ascii(data, 4, 4).equals("ftyp")
                && (ascii(data, 8, 4).equals("avif") || ascii(data, 8, 4).equals("avis"))) return "image/avif";
        throw BlogService.bad("只支持 PNG、JPEG、GIF、WebP 和 AVIF 图片");
    }

    private static String ascii(byte[] bytes, int offset, int length) {
        return new String(bytes, offset, length, StandardCharsets.US_ASCII);
    }
}
