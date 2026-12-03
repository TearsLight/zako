package com.imzako.zako.blog;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;

@RestController
class TempImageController {
    private final BlogAssets assets;
    private final AdminAuth auth;
    TempImageController(BlogAssets assets, AdminAuth auth) { this.assets = assets; this.auth = auth; }

    @PostMapping(value = "/api/admin/images/temp", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ResponseEntity<Map<String, Object>> upload(@RequestParam("file") MultipartFile file, HttpServletRequest request) throws IOException {
        auth.write(request);
        return ResponseEntity.status(201).cacheControl(CacheControl.noStore()).body(assets.upload(file, auth.owner(request)));
    }

    @GetMapping("/temp/{token}")
    ResponseEntity<byte[]> read(@PathVariable String token, HttpServletRequest request) {
        var image = assets.readTemp(token, auth.owner(request));
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(image.contentType()))
                .header("X-Content-Type-Options", "nosniff").cacheControl(CacheControl.noStore()).body(image.data());
    }
}
