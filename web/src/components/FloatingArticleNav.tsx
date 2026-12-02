import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { ListTree, X } from "lucide-react";
import type { OutlineNode } from "../lib/articleOutline";
import SiteLink from "./SiteLink";

interface Props {
  percent: number;
  activeId: string;
  headings: OutlineNode[];
}
type Position = { x: number; y: number; edge: "left" | "right" };
const buttonWidth = 52;
const buttonHeight = 44;
const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(min, value), Math.max(min, max));

function viewport() {
  const view = window.visualViewport;
  return {
    left: view?.offsetLeft || 0,
    top: view?.offsetTop || 0,
    width: view?.width || innerWidth,
    height: view?.height || innerHeight,
  };
}

export default function FloatingArticleNav({
  percent,
  activeId,
  headings,
}: Props) {
  const [position, setPosition] = useState<Position>(() => {
    const view = viewport();
    return {
      x: view.left + view.width - buttonWidth - 8,
      y: view.top + view.height * 0.68,
      edge: "right",
    };
  });
  const [dragging, setDragging] = useState(false);
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const suppressClick = useRef(false);
  const navigating = useRef(false);
  const drag = useRef<{
    id: number;
    startX: number;
    startY: number;
    origin: Position;
    last: Position;
    moved: boolean;
  } | null>(null);

  const snap = (point: Position): Position => {
    const view = viewport();
    const edge =
      point.x + buttonWidth / 2 < view.left + view.width / 2 ? "left" : "right";
    return {
      edge,
      x:
        edge === "left"
          ? view.left + 8
          : view.left + view.width - buttonWidth - 8,
      y: clamp(
        point.y,
        view.top + 12,
        view.top + view.height - buttonHeight - 12,
      ),
    };
  };

  useEffect(() => {
    const resize = () =>
      setPosition((previous) => {
        const view = viewport();
        return {
          ...previous,
          x:
            previous.edge === "left"
              ? view.left + 8
              : view.left + view.width - buttonWidth - 8,
          y: clamp(
            previous.y,
            view.top + 12,
            view.top + view.height - buttonHeight - 12,
          ),
        };
      });
    resize();
    window.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("scroll", resize);
    return () => {
      window.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("scroll", resize);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("article-menu-open", open);
    return () => document.documentElement.classList.remove("article-menu-open");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const nav = navRef.current;
    const current = Array.from(
      nav?.querySelectorAll<HTMLElement>("[data-toc-id]") || [],
    ).find((item) => item.dataset.tocId === activeId);
    if (!nav || !current) return;
    const bounds = nav.getBoundingClientRect();
    const item = current.getBoundingClientRect();
    if (item.top < bounds.top || item.bottom > bounds.bottom)
      nav.scrollTop +=
        item.top - bounds.top - bounds.height / 2 + item.height / 2;
  }, [activeId, open]);

  useEffect(() => () => dialogRef.current?.close(), []);

  const close = () => dialogRef.current?.close();
  const beginDrag = (event: PointerEvent<HTMLButtonElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick.current = false;
    drag.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origin: position,
      last: position,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event: PointerEvent<HTMLButtonElement>) => {
    const gesture = drag.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    if (!gesture.moved && Math.hypot(dx, dy) < 6) return;
    gesture.moved = true;
    const view = viewport();
    gesture.last = {
      ...gesture.origin,
      x: clamp(
        gesture.origin.x + dx,
        view.left + 8,
        view.left + view.width - buttonWidth - 8,
      ),
      y: clamp(
        gesture.origin.y + dy,
        view.top + 12,
        view.top + view.height - buttonHeight - 12,
      ),
    };
    setDragging(true);
    setPosition(gesture.last);
  };
  const endDrag = (event: PointerEvent<HTMLButtonElement>) => {
    const gesture = drag.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    suppressClick.current = gesture.moved;
    setPosition(snap(gesture.last));
    setDragging(false);
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const view = viewport();
  const panelWidth = Math.min(320, view.width - 32);
  const panelHeight = Math.min(
    view.height * 0.7,
    64 + Math.min(Math.max(1, headings.length) * 44 + 16, view.height * 0.55),
  );
  const panelLeft = clamp(
    position.edge === "left"
      ? position.x
      : position.x + buttonWidth - panelWidth,
    view.left + 16,
    view.left + view.width - panelWidth - 16,
  );
  const panelTop = clamp(
    position.y - panelHeight / 2 + buttonHeight / 2,
    view.top + 16,
    view.top + view.height - panelHeight - 16,
  );

  return createPortal(
    <>
      <button
        ref={buttonRef}
        className={`reading-float glass-panel${dragging ? " is-dragging" : ""}`}
        style={{ left: position.x, top: position.y }}
        type="button"
        aria-label={`阅读进度 ${percent}%，点击打开文章目录，可拖动贴边`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="floating-article-outline"
        onPointerDown={beginDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          if (!dialogRef.current?.open) {
            dialogRef.current?.showModal();
            setOpen(true);
          }
        }}
      >
        <span>
          {percent}
          <small>%</small>
        </span>
        <span
          className="reading-float-meter"
          style={{ transform: `scaleX(${percent / 100})` }}
          aria-hidden="true"
        />
      </button>
      <dialog
        ref={dialogRef}
        id="floating-article-outline"
        className="floating-outline glass-panel"
        style={{
          left: panelLeft,
          top: panelTop,
          width: panelWidth,
          maxHeight: Math.min(
            view.height * 0.7,
            view.top + view.height - panelTop - 16,
          ),
        }}
        aria-labelledby="floating-outline-title"
        data-lenis-prevent
        onClose={() => {
          setOpen(false);
          if (!navigating.current)
            buttonRef.current?.focus({ preventScroll: true });
          navigating.current = false;
        }}
        onPointerDown={(event) => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            close();
        }}
      >
        <header className="floating-outline-heading">
          <h2 id="floating-outline-title">
            <ListTree size={16} aria-hidden="true" />
            文章目录 <small>{headings.length}</small>
          </h2>
          <button
            className="floating-outline-close"
            type="button"
            aria-label="关闭文章目录"
            onClick={close}
            autoFocus
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <nav
          ref={navRef}
          className="floating-outline-nav"
          aria-label="文章章节"
          data-lenis-prevent
        >
          {headings.length ? (
            <ol className="outline-list">
              {headings.map((heading) => (
                <li
                  key={heading.id}
                  className={activeId === heading.id ? "is-current" : ""}
                  style={
                    {
                      "--outline-depth": heading.ancestorIds.length,
                    } as CSSProperties
                  }
                >
                  <SiteLink
                    className="outline-link"
                    data-toc-id={heading.id}
                    href={`#${encodeURIComponent(heading.id)}`}
                    aria-current={
                      activeId === heading.id ? "location" : undefined
                    }
                    onClick={() => {
                      navigating.current = true;
                      close();
                    }}
                  >
                    <span className="outline-number">{heading.number}</span>
                    <span>{heading.text || "未命名章节"}</span>
                  </SiteLink>
                </li>
              ))}
            </ol>
          ) : (
            <p className="outline-empty">这篇文章没有分节标题。</p>
          )}
        </nav>
      </dialog>
    </>,
    document.body,
  );
}
