package com.imzako.zako.blog;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/admin")
class AdminController {
    private final AdminAuth auth;
    AdminController(AdminAuth auth) { this.auth = auth; }

    @GetMapping("/session")
    ResponseEntity<Map<String, Object>> session(HttpServletRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(auth.session(request));
    }

    @PostMapping(value = "/login", consumes = "application/json")
    ResponseEntity<Map<String, Object>> login(@RequestBody Map<String, String> input, HttpServletRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(auth.login(request, input));
    }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(HttpServletRequest request) {
        auth.write(request);
        request.getSession(false).invalidate();
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }
}
