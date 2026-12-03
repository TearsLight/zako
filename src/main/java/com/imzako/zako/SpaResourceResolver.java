package com.imzako.zako;

import jakarta.servlet.http.HttpServletRequest;
import org.jspecify.annotations.Nullable;
import org.springframework.core.io.Resource;
import org.springframework.web.servlet.resource.PathResourceResolver;
import org.springframework.web.servlet.resource.ResourceResolverChain;

import java.util.List;
import java.util.Set;

/** Serve existing files first, then let React handle browser page navigation. */
final class SpaResourceResolver extends PathResourceResolver {

    private static final Set<String> SERVER_PATHS = Set.of(
            "api", "temp", "vendor", "actuator", "Cia", "error", "static", "assets", "zako-assets", "fonts"
    );

    @Override
    protected @Nullable Resource resolveResourceInternal(
            @Nullable HttpServletRequest request,
            String requestPath,
            List<? extends Resource> locations,
            ResourceResolverChain chain) {
        Resource resource = super.resolveResourceInternal(request, requestPath, locations, chain);
        if (resource != null || !isPageNavigation(request, requestPath)) {
            return resource;
        }
        return super.resolveResourceInternal(request, "index.html", locations, chain);
    }

    private boolean isPageNavigation(@Nullable HttpServletRequest request, String requestPath) {
        if (request == null || !("GET".equals(request.getMethod()) || "HEAD".equals(request.getMethod()))) {
            return false;
        }
        String path = requestPath.startsWith("/") ? requestPath.substring(1) : requestPath;
        String firstSegment = path.split("/", 2)[0];
        if (SERVER_PATHS.contains(firstSegment)) {
            return false;
        }

        String destination = request.getHeader("Sec-Fetch-Dest");
        if (destination != null && !destination.equals("document")
                && !destination.equals("iframe") && !destination.equals("empty")) {
            return false;
        }
        String accept = request.getHeader("Accept");
        if (accept != null && !accept.contains("text/html") && !accept.contains("*/*")) {
            return false;
        }

        // A post slug may contain dots; other file-like URLs retain a real 404.
        return path.matches("blog/[^/]+/?") || !path.contains(".");
    }
}
