package com.imzako.zako.blog;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@Component
class BlogWriteAccess {
    private final byte[] key;
    private final AdminAuth auth;

    BlogWriteAccess(@Value("${blog.admin-key:}") String key, AdminAuth auth) {
        this.key = key.getBytes(StandardCharsets.UTF_8);
        this.auth = auth;
    }

    void require(HttpServletRequest request) {
        String supplied = request.getHeader("X-Blog-Admin-Key");
        if (key.length > 0 && supplied != null && MessageDigest.isEqual(key, supplied.getBytes(StandardCharsets.UTF_8))) return;
        auth.write(request);
    }

    String owner(HttpServletRequest request) {
        return Boolean.TRUE.equals(auth.session(request).get("authenticated")) ? auth.owner(request) : "api-key";
    }
}
