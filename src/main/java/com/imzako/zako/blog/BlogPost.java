package com.imzako.zako.blog;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

record BlogPost(UUID id, String slug, String title, String excerpt, List<String> tags,
                OffsetDateTime publishedAt, int readingMinutes, String picture, String markdown) {
    Map<String, Object> response(boolean detail) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", id.toString());
        result.put("slug", slug);
        result.put("title", title);
        result.put("excerpt", excerpt);
        result.put("tags", tags);
        result.put("publishedAt", publishedAt.toString());
        result.put("readingMinutes", readingMinutes);
        if (picture != null) result.put("picture", picture);
        if (detail) result.put("content", MarkdownMetadata.parse(markdown).body());
        return result;
    }
}
