package com.imzako.zako.blog;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.URI;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class BlogController {
    private final BlogService posts;
    private final BlogImageService images;
    private final BlogWriteAccess access;

    BlogController(BlogService posts, BlogImageService images, BlogWriteAccess access) {
        this.posts = posts; this.images = images; this.access = access;
    }

    @GetMapping("/posts")
    public Map<String, Object> list(@RequestParam(defaultValue = "1") int page,
                                    @RequestParam(defaultValue = "6") int pageSize,
                                    @RequestParam(defaultValue = "") String tag,
                                    @RequestParam(defaultValue = "") String q) {
        return posts.list(page, pageSize, tag, q);
    }

    @GetMapping("/tags")
    public List<String> tags() { return posts.tags(); }

    @GetMapping("/posts/{slug}")
    public Map<String, Object> detail(@PathVariable String slug) { return posts.detail(slug); }

    @PostMapping("/posts")
    public ResponseEntity<Map<String, Object>> create(@RequestBody Map<String, Object> input, HttpServletRequest request) {
        access.require(request);
        var post = posts.create(input, access.owner(request));
        return ResponseEntity.status(201).body(post);
    }

    @PatchMapping("/posts/{slug}")
    public Map<String, Object> update(@PathVariable String slug, @RequestBody Map<String, Object> input, HttpServletRequest request) {
        access.require(request);
        return posts.update(slug, input, access.owner(request));
    }

    @DeleteMapping("/posts/{slug}")
    public ResponseEntity<Void> delete(@PathVariable String slug, HttpServletRequest request) {
        access.require(request);
        posts.delete(slug);
        return ResponseEntity.noContent().build();
    }

    @PostMapping(value = "/posts/{slug}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> upload(@PathVariable String slug, @RequestParam("file") MultipartFile file,
                                                     HttpServletRequest request) throws IOException {
        access.require(request);
        var image = images.upload(slug, file);
        return ResponseEntity.created(URI.create((String) image.get("url"))).body(image);
    }

    @GetMapping({"/images/{id}", "/images/{id}/{filename}"})
    public ResponseEntity<byte[]> image(@PathVariable UUID id) {
        var image = images.get(id);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(image.contentType()))
                .contentLength(image.data().length).header("X-Content-Type-Options", "nosniff")
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                .eTag("\"" + id + "\"").body(image.data());
    }
}
