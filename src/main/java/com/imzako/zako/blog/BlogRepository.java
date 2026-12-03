package com.imzako.zako.blog;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Repository
class BlogRepository {
    private final JdbcTemplate jdbc;
    private static final String SUMMARY_COLUMNS = "id, slug, title, excerpt, tags, published_at, reading_minutes, picture";
    private static final RowMapper<BlogPost> SUMMARY = (rs, row) -> read(rs, "");
    private static final RowMapper<BlogPost> DETAIL = (rs, row) -> read(rs, rs.getString("markdown"));

    BlogRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private static BlogPost read(ResultSet rs, String markdown) throws SQLException {
        var array = rs.getArray("tags");
        List<String> tags;
        try { tags = List.copyOf(Arrays.asList((String[]) array.getArray())); }
        finally { array.free(); }
        return new BlogPost(rs.getObject("id", UUID.class), rs.getString("slug"), rs.getString("title"),
                rs.getString("excerpt"), tags, rs.getObject("published_at", OffsetDateTime.class),
                rs.getInt("reading_minutes"), rs.getString("picture"), markdown);
    }

    Map<String, Object> list(int page, int pageSize, String tag, String q) {
        String where = " WHERE true";
        List<Object> args = new ArrayList<>();
        if (!tag.isBlank()) { where += " AND ? = ANY(tags)"; args.add(tag); }
        if (!q.isBlank()) {
            where += " AND strpos(lower(title || ' ' || excerpt), lower(?)) > 0";
            args.add(q);
        }
        long total = jdbc.queryForObject("SELECT count(*) FROM blog_posts" + where, Long.class, args.toArray());
        args.add(pageSize);
        args.add((long) (page - 1) * pageSize);
        var items = jdbc.query("SELECT " + SUMMARY_COLUMNS + " FROM blog_posts" + where
                + " ORDER BY published_at DESC, slug ASC LIMIT ? OFFSET ?", SUMMARY, args.toArray());
        return Map.of("items", items.stream().map(p -> p.response(false)).toList(),
                "total", total, "page", page, "pageSize", pageSize);
    }

    List<String> tags() {
        return jdbc.queryForList("SELECT DISTINCT unnest(tags) AS tag FROM blog_posts ORDER BY tag", String.class);
    }

    Optional<BlogPost> find(String slug, boolean lock) {
        return jdbc.query("SELECT " + SUMMARY_COLUMNS + ", markdown FROM blog_posts WHERE slug = ?"
                + (lock ? " FOR UPDATE" : ""), DETAIL, slug).stream().findFirst();
    }

    void save(BlogPost p, boolean create) {
        String sql = create
                ? "INSERT INTO blog_posts (slug,title,excerpt,tags,published_at,reading_minutes,picture,markdown,id) VALUES (?,?,?,?,?,?,?,?,?)"
                : "UPDATE blog_posts SET slug=?,title=?,excerpt=?,tags=?,published_at=?,reading_minutes=?,picture=?,markdown=?,updated_at=CURRENT_TIMESTAMP WHERE id=?";
        jdbc.update(connection -> {
            var statement = connection.prepareStatement(sql);
            statement.setString(1, p.slug());
            statement.setString(2, p.title());
            statement.setString(3, p.excerpt());
            statement.setArray(4, connection.createArrayOf("text", p.tags().toArray(String[]::new)));
            statement.setObject(5, p.publishedAt());
            statement.setInt(6, p.readingMinutes());
            statement.setString(7, p.picture());
            statement.setString(8, p.markdown());
            statement.setObject(9, p.id());
            return statement;
        });
    }

    void insertImage(UUID id, UUID postId, String filename, String type, byte[] data) {
        jdbc.update("INSERT INTO blog_images (id, post_id, filename, content_type, data, size) VALUES (?,?,?,?,?,?)",
                id, postId, filename, type, data, (long) data.length);
    }

    record Image(UUID id, UUID postId, String filename, String contentType, byte[] data) {}

    Optional<Image> image(UUID id) {
        return jdbc.query("SELECT id, post_id, filename, content_type, data FROM blog_images WHERE id=?",
                (rs, row) -> new Image(id, rs.getObject("post_id", UUID.class), rs.getString("filename"), rs.getString("content_type"), rs.getBytes("data")),
                id).stream().findFirst();
    }

    void renameImage(UUID id, String filename) {
        jdbc.update("UPDATE blog_images SET filename=? WHERE id=?", filename, id);
    }

    void delete(UUID id) { jdbc.update("DELETE FROM blog_posts WHERE id=?", id); }

    record TempImage(String token, String contentType, byte[] data) {}

    void insertTemp(String token, String owner, String type, byte[] data) {
        jdbc.update("INSERT INTO blog_temp_images (token,owner,content_type,data,size) VALUES (?,?,?,?,?)",
                token, owner, type, data, (long) data.length);
    }

    Optional<TempImage> temp(String token, String owner, boolean lock) {
        return jdbc.query("SELECT token,content_type,data FROM blog_temp_images WHERE token=? AND owner=?"
                        + " AND created_at > CURRENT_TIMESTAMP - INTERVAL '24 hours'" + (lock ? " FOR UPDATE" : ""),
                (rs, row) -> new TempImage(rs.getString("token"), rs.getString("content_type"), rs.getBytes("data")),
                token, owner).stream().findFirst();
    }

    void deleteTemp(String token, String owner) {
        jdbc.update("DELETE FROM blog_temp_images WHERE token=? AND owner=?", token, owner);
    }

    void cleanupTemps() {
        jdbc.update("DELETE FROM blog_temp_images WHERE created_at < CURRENT_TIMESTAMP - INTERVAL '24 hours'");
    }
}
