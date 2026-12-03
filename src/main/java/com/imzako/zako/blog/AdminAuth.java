package com.imzako.zako.blog;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Component
class AdminAuth {
    private static final String USER = "blog.admin.user", CSRF = "blog.admin.csrf", OWNER = "blog.admin.owner";
    private final String username;
    private final String passwordHash;
    private final ConcurrentHashMap<String, Attempt> attempts = new ConcurrentHashMap<>();
    private record Attempt(int count, long expires) {}

    AdminAuth(@Value("${blog.admin-username:admin}") String username,
              @Value("${blog.admin-password-hash:}") String passwordHash) {
        this.username = username; this.passwordHash = passwordHash;
    }

    Map<String, Object> session(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session == null || session.getAttribute(USER) == null) return Map.of("authenticated", false);
        return Map.of("authenticated", true, "username", session.getAttribute(USER), "csrfToken", session.getAttribute(CSRF));
    }

    Map<String, Object> login(HttpServletRequest request, Map<String, String> input) {
        sameOrigin(request);
        if (passwordHash.isBlank()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "管理员账号尚未配置");
        long now = System.currentTimeMillis();
        String address = request.getRemoteAddr();
        attempts.entrySet().removeIf(entry -> entry.getValue().expires() <= now);
        Attempt attempt = attempts.get(address);
        if (attempt != null && attempt.count() >= 5)
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "尝试次数过多，请 10 分钟后重试");
        String user = input.getOrDefault("username", ""), password = input.getOrDefault("password", "");
        boolean passwordValid = verify(password);
        if (!equal(username, user) || !passwordValid) {
            if (attempts.size() < 10000 || attempts.containsKey(address))
                attempts.compute(address, (key, previous) -> new Attempt(previous == null ? 1 : previous.count() + 1, now + 600000));
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "用户名或密码错误");
        }
        attempts.remove(address);
        HttpSession old = request.getSession(false);
        if (old != null) old.invalidate();
        HttpSession session = request.getSession(true);
        session.setMaxInactiveInterval(1800);
        session.setAttribute(USER, username);
        session.setAttribute(CSRF, UUID.randomUUID().toString());
        session.setAttribute(OWNER, UUID.randomUUID().toString());
        return session(request);
    }

    void read(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session == null || session.getAttribute(USER) == null)
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "请先登录博客管理");
    }

    void write(HttpServletRequest request) {
        read(request);
        sameOrigin(request);
        String supplied = request.getHeader("X-CSRF-Token");
        String expected = (String) request.getSession(false).getAttribute(CSRF);
        if (supplied == null || !equal(expected, supplied))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "会话校验失败，请刷新后重试");
    }

    String owner(HttpServletRequest request) {
        read(request);
        return (String) request.getSession(false).getAttribute(OWNER);
    }

    private boolean verify(String password) {
        if (password == null || password.length() > 256) return false;
        try {
            String[] parts = passwordHash.split(":");
            int iterations = Integer.parseInt(parts[0]);
            if (iterations < 100000 || iterations > 2000000) return false;
            byte[] salt = HexFormat.of().parseHex(parts[1]), expected = HexFormat.of().parseHex(parts[2]);
            PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, iterations, 256);
            try {
                return MessageDigest.isEqual(expected, SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded());
            } finally { spec.clearPassword(); }
        } catch (Exception ex) { return false; }
    }

    private static boolean equal(String a, String b) {
        return a != null && b != null && MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }

    private void sameOrigin(HttpServletRequest request) {
        String origin = request.getHeader("Origin");
        if (origin == null) return;
        try {
            URI uri = URI.create(origin);
            int port = uri.getPort() < 0 ? ("https".equals(uri.getScheme()) ? 443 : 80) : uri.getPort();
            if (request.getScheme().equals(uri.getScheme()) && request.getServerName().equalsIgnoreCase(uri.getHost())
                    && request.getServerPort() == port) return;
        } catch (RuntimeException ignored) { }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "请求来源不匹配");
    }
}
