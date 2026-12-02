import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
} from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowLeft, Check, Link, RefreshCw } from "lucide-react";
import { getPost, type Post } from "../lib/blog";
import { useLoaderData, useParams } from "react-router-dom";
import type { ArticleData } from "../lib/pageData";
import SiteLink from "../components/SiteLink";
import CodeBlock from "../components/CodeBlock";
import ArticleSidebar from "../components/ArticleSidebar";
import {
  getTableOfContents,
  remarkHeadingIds,
  toMarkdown,
} from "../lib/markdown";

function Heading({
  level,
  children,
  ...props
}: ComponentPropsWithoutRef<"h2"> & { level: 1 | 2 | 3 | 4 | 5 | 6 }) {
  const Tag = `h${level}` as const;
  return (
    <Tag {...props} tabIndex={-1}>
      {children}
      <SiteLink
        className="heading-anchor"
        href={`#${encodeURIComponent(props.id || "")}`}
        aria-label="链接到此段落"
      >
        <Link size={19} aria-hidden="true" />
      </SiteLink>
    </Tag>
  );
}

export default function ArticlePage() {
  const { slug = "" } = useParams();
  const initial = useLoaderData() as ArticleData;
  const [post, setPost] = useState<Post | null>(initial.post);
  const [error, setError] = useState(initial.error);
  const [retry, setRetry] = useState(0);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const articleRef = useRef<HTMLElement>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const markdown = useMemo(
    () => (post ? toMarkdown(post.content) : ""),
    [post],
  );
  const toc = useMemo(() => getTableOfContents(markdown), [markdown]);

  useEffect(() => {
    document.title = post ? `${post.title}` : "博客";
  }, [post]);

  useEffect(() => {
    if (retry === 0) return;
    const controller = new AbortController();
    setPost(null);
    setError("");
    document.title = "博客";
    getPost(slug, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setPost(result);
          document.title = `${result.title}`;
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message || "文章加载失败。");
      });
    return () => {
      controller.abort();
      clearTimeout(copyTimer.current);
    };
  }, [slug, retry]);

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
      setCopyFailed(false);
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopyFailed(true);
    }
  };

  return (
    <div className="article-page article-reading-grid">
      <div className="article-panel article-column glass-panel">
        <div className="article-toolbar">
          <SiteLink className="text-link" href="/blog">
            <ArrowLeft size={19} aria-hidden="true" /> 返回博客
          </SiteLink>
          <button
            className="icon-button"
            aria-label={copied ? "链接已复制" : "复制文章链接"}
            onClick={copy}
          >
            {copied ? (
              <Check size={19} aria-hidden="true" />
            ) : (
              <Link size={19} aria-hidden="true" />
            )}
          </button>
        </div>
        <span className="sr-only" role="status">
          {copied
            ? "链接已复制"
            : copyFailed
              ? "复制失败，请从浏览器地址栏复制链接。"
              : ""}
        </span>
        {error ? (
          <div className="empty-state" role="alert">
            <h1>暂时没能打开这篇文章</h1>
            <p>{error}</p>
            <button
              className="pill-button"
              onClick={() => setRetry((r) => r + 1)}
            >
              再试一次 <RefreshCw size={17} aria-hidden="true" />
            </button>
          </div>
        ) : !post ? (
          <div className="page-loading" role="status">
            正在加载文章…
          </div>
        ) : (
          <>
            <header className="article-header">
              <h1 id="article-title">{post.title}</h1>
              {post.demo && <span className="sr-only">示例文章</span>}
            </header>
            <article
              ref={articleRef}
              className="markdown-body"
              aria-labelledby="article-title"
            >
              <Markdown
                remarkPlugins={[remarkGfm, remarkHeadingIds]}
                skipHtml
                components={{
                  pre: ({ node: _node, ...props }) => <CodeBlock {...props} />,
                  a: ({ node: _node, href, ...props }) => (
                    <SiteLink
                      {...props}
                      href={
                        href?.startsWith("#") && !href.startsWith("#section-")
                          ? `#section-${href.slice(1)}`
                          : href
                      }
                    />
                  ),
                  h1: ({ node: _node, ...props }) => (
                    <Heading level={1} {...props} />
                  ),
                  h2: ({ node: _node, ...props }) => (
                    <Heading level={2} {...props} />
                  ),
                  h3: ({ node: _node, ...props }) => (
                    <Heading level={3} {...props} />
                  ),
                  h4: ({ node: _node, ...props }) => (
                    <Heading level={4} {...props} />
                  ),
                  h5: ({ node: _node, ...props }) => (
                    <Heading level={5} {...props} />
                  ),
                  h6: ({ node: _node, ...props }) => (
                    <Heading level={6} {...props} />
                  ),
                  img: ({ node: _node, ...props }) => (
                    <img {...props} loading="lazy" decoding="async" />
                  ),
                  table: ({ node: _node, ...props }) => (
                    <div className="markdown-table">
                      <table {...props} />
                    </div>
                  ),
                }}
              >
                {markdown}
              </Markdown>
            </article>
            <SiteLink className="article-return text-link" href="/blog">
              <ArrowLeft size={19} aria-hidden="true" /> 返回博客
            </SiteLink>
          </>
        )}
      </div>
      {post && !error && (
        <ArticleSidebar articleRef={articleRef} headings={toc} />
      )}
    </div>
  );
}
