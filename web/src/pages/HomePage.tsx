import { useEffect } from "react";
import { ArrowDown, ArrowUpRight, RefreshCw } from "lucide-react";
import { useLoaderData } from "react-router-dom";
import type { HomeData } from "../lib/pageData";
import SiteLink from "../components/SiteLink";
import PostCover from "../components/PostCover";

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : dateFormatter.format(date).replaceAll("/", ".");
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export default function HomePage() {
  const initial = useLoaderData() as HomeData;
  const posts = initial.posts?.items ?? [];
  const total = initial.posts?.total ?? 0;

  useEffect(() => {
    document.title = "CherryLanterns";
  }, []);

  return (
    <>
      <section className="home-scene" aria-labelledby="hero-title">
        <div className="garden-hero">
          <div className="garden-backdrop" aria-hidden="true" />
          <div className="garden-wash" aria-hidden="true" />
          <div className="garden-composition">
            <div className="garden-intro glass-panel">
              <h1 id="hero-title" className="garden-title">
                Somewhere,
                <br />a little <em>Light.</em>
              </h1>
              <div className="garden-copy">
                <span className="garden-copy-line" aria-hidden="true" />
              </div>
              <div className="garden-actions">
                <SiteLink className="garden-primary" href="#journal">
                  博客
                </SiteLink>
                <SiteLink className="garden-about" href="/about">
                  关于
                </SiteLink>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        className="journal index-section"
        id="journal"
        aria-labelledby="journal-title"
      >
        <div className="index-inner">
          <header className="index-head" data-reveal>
            <div className="index-kicker">
              <span>{total > 0 ? `最新 ${posts.length} 篇` : "Blog"}</span>
            </div>
            <div className="index-title-row">
              <SiteLink className="index-all" href="/blog">
                浏览全部博客
              </SiteLink>
            </div>
          </header>
          <div className="journal-results index-list" aria-busy="false">
            {initial.error ? (
              <div className="empty-state" role="alert">
                <h3>暂时无法加载博客</h3>
                <p>{initial.error}</p>
                <button
                  className="pill-button"
                  onClick={() => window.location.reload()}
                >
                  重新加载 <RefreshCw size={17} aria-hidden="true" />
                </button>
              </div>
            ) : posts.length === 0 ? (
              <div className="empty-state">
                <h3>暂无内容</h3>
              </div>
            ) : (
              posts.map((post, index) => (
                <SiteLink
                  key={post.id}
                  className="index-row"
                  href={`/blog/${encodeURIComponent(post.slug)}`}
                  data-reveal
                  aria-label={post.title}
                >
                  <PostCover
                    key={post.picture || post.coverUrl || "default"}
                    src={post.picture || post.coverUrl}
                  />
                  <span className="index-num" aria-hidden="true">
                    {pad(index + 1)}
                  </span>
                  <div className="index-body">
                    <h3>{post.title}</h3>
                    <span className="index-meta">
                      <time dateTime={post.publishedAt}>
                        {formatDate(post.publishedAt)}
                      </time>
                      <span>{post.readingMinutes} 分钟阅读</span>
                      {post.tags.length > 0 && (
                        <span>{post.tags.slice(0, 3).join(" / ")}</span>
                      )}
                    </span>
                  </div>
                  <span className="post-arrow" aria-hidden="true">
                    <ArrowUpRight size={24} />
                  </span>
                </SiteLink>
              ))
            )}
          </div>

          {posts.length > 0 && (
            <SiteLink className="index-foot-link" href="/blog">
              归档
              <ArrowDown size={18} aria-hidden="true" />
            </SiteLink>
          )}
        </div>
      </section>
    </>
  );
}
