CREATE TABLE IF NOT EXISTS blog_posts (
    id UUID PRIMARY KEY,
    slug VARCHAR(200) NOT NULL UNIQUE CHECK (length(slug) > 0),
    title VARCHAR(300) NOT NULL CHECK (length(title) > 0),
    excerpt TEXT NOT NULL DEFAULT '',
    tags TEXT[] NOT NULL DEFAULT '{}',
    published_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reading_minutes INTEGER NOT NULL CHECK (reading_minutes >= 0),
    picture TEXT,
    markdown TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS blog_posts_published_idx ON blog_posts (published_at DESC, slug);
CREATE INDEX IF NOT EXISTS blog_posts_tags_idx ON blog_posts USING GIN (tags);

CREATE TABLE IF NOT EXISTS blog_images (
    id UUID PRIMARY KEY,
    post_id UUID NOT NULL REFERENCES blog_posts(id) ON DELETE CASCADE,
    filename VARCHAR(255) NOT NULL,
    content_type VARCHAR(50) NOT NULL,
    data BYTEA NOT NULL,
    size BIGINT NOT NULL CHECK (size > 0 AND size <= 10485760),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS blog_images_post_idx ON blog_images (post_id);

CREATE TABLE IF NOT EXISTS blog_temp_images (
    token VARCHAR(80) PRIMARY KEY,
    owner VARCHAR(80) NOT NULL,
    content_type VARCHAR(50) NOT NULL,
    data BYTEA NOT NULL,
    size BIGINT NOT NULL CHECK (size > 0 AND size <= 10485760),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS blog_temp_images_created_idx ON blog_temp_images (created_at);
