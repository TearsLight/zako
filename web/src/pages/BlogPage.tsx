import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import {
  useLoaderData,
  useNavigation,
  useSearchParams,
} from "react-router-dom";
import type { BlogData } from "../lib/pageData";
import { BLOG_PAGE_SIZE } from "../lib/pageData";
import type { PostSummary } from "../lib/blog";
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

type PageItem = number | "gap";

export function paginationItems(current: number, total: number): PageItem[] {
  if (total <= 7)
    return Array.from({ length: total }, (_, index) => index + 1);
  const pages = new Set([1, 2, current - 1, current, current + 1, total - 1, total]);
  const sorted = [...pages]
    .filter((page) => page >= 1 && page <= total)
    .sort((a, b) => a - b);
  const items: PageItem[] = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) items.push("gap");
    items.push(page);
  });
  return items;
}

function BlogRow({
  post,
  index,
}: {
  post: PostSummary;
  index: number;
}) {
  return (
    <SiteLink
      className="blog-row"
      href={`/blog/${encodeURIComponent(post.slug)}`}
      data-reveal
      aria-label={post.title}
    >
      <span className="blog-num" aria-hidden="true">
        {pad(index)}
      </span>
      <PostCover
        key={post.picture || post.coverUrl || "default"}
        src={post.picture || post.coverUrl}
      />
      <div className="blog-row-body">
        <h2>{post.title}</h2>
        {post.excerpt && <span className="blog-excerpt">{post.excerpt}</span>}
      </div>
      <div className="blog-row-meta">
        <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
        {post.tags.length > 0 && (
          <span className="blog-tags">
            {post.tags.slice(0, 3).map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </span>
        )}
      </div>
      <span className="post-arrow" aria-hidden="true">
        <ArrowUpRight size={22} />
      </span>
    </SiteLink>
  );
}

export default function BlogPage() {
  const data = useLoaderData() as BlogData;
  const navigation = useNavigation();
  const [params, setParams] = useSearchParams();
  const tag = params.get("tag") || undefined;
  const q = params.get("q") || "";
  const [search, setSearch] = useState(q);
  const pending = navigation.state !== "idle";
  const posts = data.posts?.items ?? [];
  const totalPages = Math.max(1, Math.ceil(data.total / BLOG_PAGE_SIZE));

  useEffect(() => {
    document.title = "博客";
  }, []);

  useEffect(() => {
    setSearch(q);
  }, [q]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const value = search.trim();
      if ((params.get("q") || "") === value) return;
      const next = new URLSearchParams(params);
      if (value) next.set("q", value);
      else next.delete("q");
      next.delete("page");
      setParams(next, { replace: true });
    }, 280);
    return () => clearTimeout(timer);
  }, [search, params, setParams]);

  const selectTag = (nextTag?: string) => {
    const next = new URLSearchParams(params);
    if (nextTag) next.set("tag", nextTag);
    else next.delete("tag");
    next.delete("page");
    setParams(next);
  };

  const pageHref = (page: number) => {
    const next = new URLSearchParams(params);
    if (page <= 1) next.delete("page");
    else next.set("page", String(page));
    const query = next.toString();
    return query ? `/blog?${query}` : "/blog";
  };

  const filtered = Boolean(tag || q);
  const outOfRange = !filtered && data.total > 0 && posts.length === 0;

  return (
    <div className="blog-page">
      {pending && <div className="blog-pending-bar" aria-hidden="true" />}
      <div className="blog-inner">
        <header className="blog-head">
          <p className="blog-count" aria-live="polite">
            <strong>{data.total}</strong> 篇文章
            <span aria-hidden="true"> · </span>
            第 {data.page} / {totalPages} 页
          </p>
        </header>

        <div className="blog-toolbar">
          <div className="category-tabs" role="group" aria-label="博客标签">
            <button
              aria-pressed={!tag}
              className={!tag ? "selected" : ""}
              onClick={() => selectTag()}
            >
              全部
            </button>
            {data.tags.map((item) => (
              <button
                key={item}
                aria-pressed={tag === item}
                className={tag === item ? "selected" : ""}
                onClick={() => selectTag(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <label className="blog-search">
            <Search size={18} aria-hidden="true" />
            <input
              aria-label="搜索博客"
              placeholder="搜索博客"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setSearch("");
              }}
            />
            {search && (
              <button
                type="button"
                aria-label="清除搜索"
                onClick={() => setSearch("")}
              >
                <X size={17} aria-hidden="true" />
              </button>
            )}
          </label>
        </div>

        <div
          className={`blog-list${pending ? " is-pending" : ""}`}
          aria-busy={pending}
          key={`${data.page}-${tag || ""}-${q}`}
        >
          {data.error ? (
            <div className="empty-state" role="alert">
              <h2>暂时无法加载博客</h2>
              <p>{data.error}</p>
              <button
                className="pill-button"
                onClick={() => window.location.reload()}
              >
                重新加载 <RefreshCw size={17} aria-hidden="true" />
              </button>
            </div>
          ) : posts.length === 0 ? (
            <div className="empty-state">
              <h2>
                {filtered
                  ? "没有找到相关博客"
                  : outOfRange
                    ? "还没有文章。"
                    : "还没有文章。"}
              </h2>
              {filtered || outOfRange ? (
                <button
                  className="pill-button"
                  onClick={() => {
                    setSearch("");
                    setParams(new URLSearchParams());
                  }}
                >
                  {outOfRange ? "回到第一页" : "查看全部博客"}
                </button>
              ) : (
                <p>第一篇博客写好后，会自动出现在这里。</p>
              )}
            </div>
          ) : (
            posts.map((post, index) => (
              <BlogRow
                key={post.id}
                post={post}
                index={(data.page - 1) * BLOG_PAGE_SIZE + index + 1}
              />
            ))
          )}
        </div>

        {data.total > 0 && (
          <nav className="pagination" aria-label="博客分页">
            <div className="page-numbers">
              {paginationItems(data.page, totalPages).map((item, index) =>
                item === "gap" ? (
                  <span className="page-gap" key={`gap-${index}`}>
                    …
                  </span>
                ) : (
                  <SiteLink
                    key={item}
                    className="page-number"
                    href={pageHref(item)}
                    aria-current={item === data.page ? "page" : undefined}
                    aria-label={`第 ${item} 页`}
                  >
                    {item}
                  </SiteLink>
                ),
              )}
            </div>
            <span className="page-counter" aria-label={`第 ${data.page} 页，共 ${totalPages} 页`}>
              {data.page}/{totalPages}
            </span>
          </nav>
        )}
      </div>
    </div>
  );
}
