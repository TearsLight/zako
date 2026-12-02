import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type RefObject,
} from "react";
import { ChevronRight, ListTree } from "lucide-react";
import type { TocEntry } from "../lib/markdown";
import { buildArticleOutline, type OutlineNode } from "../lib/articleOutline";
import SiteLink from "./SiteLink";
import FloatingArticleNav from "./FloatingArticleNav";

interface ArticleSidebarProps {
  articleRef: RefObject<HTMLElement | null>;
  headings: TocEntry[];
}

export default function ArticleSidebar({
  articleRef,
  headings,
}: ArticleSidebarProps) {
  const outline = useMemo(() => buildArticleOutline(headings), [headings]);
  const [reading, setReading] = useState({ percent: 0, activeId: "" });
  const [overrides, setOverrides] = useState<Map<string, boolean>>(
    () => new Map(),
  );
  const [compact, setCompact] = useState(
    () => matchMedia("(max-aspect-ratio: 1/1)").matches,
  );
  const navRef = useRef<HTMLElement>(null);
  const active = outline.flat.find((node) => node.id === reading.activeId);
  const following = overrides.size === 0;

  useEffect(() => {
    const viewport = matchMedia("(max-aspect-ratio: 1/1)");
    const update = () => setCompact(viewport.matches);
    viewport.addEventListener("change", update);
    return () => viewport.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const article = articleRef.current;
    if (!article) return;
    let frame = 0;
    let disposed = false;
    let positions: { id: string; top: number }[] = [];
    let articleTop = 0;
    let articleBottom = 0;
    let offset = 120;
    let needsMeasure = true;

    const update = () => {
      frame = 0;
      if (disposed) return;
      if (needsMeasure) {
        const rect = article.getBoundingClientRect();
        articleTop = rect.top + window.scrollY;
        articleBottom = rect.bottom + window.scrollY;
        offset =
          Number.parseFloat(
            getComputedStyle(article).getPropertyValue(
              "--article-anchor-offset",
            ),
          ) || 120;
        positions = outline.flat.flatMap((node) => {
          const element = document.getElementById(node.id);
          return element && article.contains(element)
            ? [
                {
                  id: node.id,
                  top: element.getBoundingClientRect().top + window.scrollY,
                },
              ]
            : [];
        });
        needsMeasure = false;
      }
      // Measure the article itself, excluding site navigation, the footer, and sidebar space.
      const start = Math.max(0, articleTop - offset);
      const end = Math.max(start, articleBottom - window.innerHeight + 24);
      const percent =
        end > start
          ? Math.round(
              Math.min(
                1,
                Math.max(0, (window.scrollY - start) / (end - start)),
              ) * 100,
            )
          : articleBottom <= window.scrollY + window.innerHeight - 24
            ? 100
            : 0;
      const readLine = window.scrollY + offset + 16;
      let activeId = positions[0]?.id || "";
      for (const position of positions) {
        if (position.top > readLine) break;
        activeId = position.id;
      }
      if (percent === 100 && positions.length)
        activeId = positions[positions.length - 1].id;
      setReading((previous) =>
        previous.percent === percent && previous.activeId === activeId
          ? previous
          : { percent, activeId },
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const measure = () => {
      needsMeasure = true;
      schedule();
    };
    const resize = new ResizeObserver(measure);
    resize.observe(article);
    // Header/title changes can move the article without changing the article's own size.
    if (article.parentElement) resize.observe(article.parentElement);
    const readingGrid = article.closest(".article-reading-grid");
    if (readingGrid) resize.observe(readingGrid);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", measure);
    article.addEventListener("load", measure, true);
    void document.fonts.ready.then(() => {
      if (!disposed) measure();
    });
    update();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", measure);
      article.removeEventListener("load", measure, true);
    };
  }, [articleRef, outline]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || !following || nav.matches(":focus-within")) return;
    const current = Array.from(
      nav.querySelectorAll<HTMLElement>("[data-toc-id]"),
    ).find((element) => element.dataset.tocId === reading.activeId);
    if (!current) return;
    const bounds = nav.getBoundingClientRect();
    const item = current.getBoundingClientRect();
    if (item.top < bounds.top + 12) nav.scrollTop += item.top - bounds.top - 12;
    else if (item.bottom > bounds.bottom - 12)
      nav.scrollTop += item.bottom - bounds.bottom + 12;
  }, [reading.activeId, following, compact]);

  const isExpanded = (node: OutlineNode) =>
    overrides.get(node.id) ??
    (node.id === active?.rootId ||
      node.id === active?.id ||
      !!active?.ancestorIds.includes(node.id));

  const toggle = (node: OutlineNode) => {
    const expanded = isExpanded(node);
    setOverrides((previous) => new Map(previous).set(node.id, !expanded));
  };

  const renderNodes = (nodes: OutlineNode[]): ReactElement => (
    <ol className="outline-list">
      {nodes.map((node) => {
        const expanded = isExpanded(node);
        const current = node.id === reading.activeId;
        const ancestor = !!active?.ancestorIds.includes(node.id);
        return (
          <li
            key={node.id}
            className={`outline-item${current ? " is-current" : ""}${ancestor ? " is-ancestor" : ""}`}
          >
            <div className="outline-row">
              {node.children.length > 0 ? (
                <button
                  className="outline-toggle"
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={`toc-children-${node.id}`}
                  aria-label={`${expanded ? "收起" : "展开"} ${node.number} ${node.text}`}
                  onClick={() => toggle(node)}
                >
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              ) : (
                <span className="outline-leaf" aria-hidden="true" />
              )}
              <SiteLink
                className="outline-link"
                href={`#${encodeURIComponent(node.id)}`}
                data-toc-id={node.id}
                aria-current={current ? "location" : undefined}
              >
                <span className="outline-number">{node.number}</span>
                <span>{node.text || "未命名章节"}</span>
              </SiteLink>
            </div>
            {node.children.length > 0 && (
              <div id={`toc-children-${node.id}`} hidden={!expanded}>
                {renderNodes(node.children)}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );

  if (compact)
    return (
      <FloatingArticleNav
        percent={reading.percent}
        activeId={reading.activeId}
        headings={outline.flat}
      />
    );

  return (
    <aside className="article-sidebar" aria-label="文章阅读导航">
      <section
        className="article-progress-panel glass-panel"
        aria-labelledby="article-progress-label"
      >
        <div className="article-progress-heading">
          <span id="article-progress-label">阅读进度</span>
          <span className="article-progress-value">
            {reading.percent}
            <small>%</small>
          </span>
        </div>
        <progress
          max={100}
          value={reading.percent}
          aria-labelledby="article-progress-label"
        />
      </section>
      <section
        className="article-outline-panel glass-panel"
        aria-labelledby="article-outline-label"
      >
        <div className="article-outline-heading">
          <span id="article-outline-label">
            <ListTree size={17} aria-hidden="true" />
            文章目录
          </span>
          <button
            className="outline-follow"
            type="button"
            disabled={following}
            onClick={() => setOverrides(new Map())}
            title="根据正在阅读的章节自动展开目录"
          >
            {following ? "自动跟随" : "恢复跟随"}
          </button>
        </div>
        <nav
          ref={navRef}
          id="article-outline-nav"
          className="article-outline-nav"
          aria-label="文章章节"
          data-lenis-prevent
        >
          {outline.roots.length ? (
            renderNodes(outline.roots)
          ) : (
            <p className="outline-empty">这篇文章没有分节标题。</p>
          )}
        </nav>
      </section>
      <div className="article-sidebar-reserved" aria-hidden="true" />
    </aside>
  );
}
