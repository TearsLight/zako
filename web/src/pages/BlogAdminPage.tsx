import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useBlocker } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  ImagePlus,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Plus,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Post, PostPage } from "../lib/blog";
import { toMarkdown } from "../lib/markdown";
import {
  adminDelete,
  adminList,
  adminLogin,
  adminLogout,
  adminRead,
  adminSave,
  adminSession,
  uploadTemp,
  type AdminSession,
} from "../lib/admin";
import MarkdownEditor from "../components/MarkdownEditor";
import CodeBlock from "../components/CodeBlock";
import "../admin.css";

interface Draft {
  title: string;
  slug: string;
  excerpt: string;
  tags: string;
  publishedAt: string;
  picture: string;
  content: string;
}
const localDate = (value: string) => {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
const emptyDraft = (): Draft => ({
  title: "",
  slug: "",
  excerpt: "",
  tags: "",
  publishedAt: localDate(new Date().toISOString()),
  picture: "",
  content: "",
});
const draftOf = (post: Post): Draft => ({
  title: post.title,
  slug: post.slug,
  excerpt: post.excerpt,
  tags: post.tags.join("，"),
  publishedAt: localDate(post.publishedAt),
  picture: post.picture || post.coverUrl || "",
  content: toMarkdown(post.content),
});
const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : "操作失败，请稍后重试。";
const previewOf = (content: string) => {
  try {
    return toMarkdown(content);
  } catch {
    return content;
  }
};

function ConfirmDialog({
  title,
  children,
  confirm,
  onConfirm,
  onCancel,
  danger = false,
}: {
  title: string;
  children: React.ReactNode;
  confirm: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="admin-dialog glass-panel"
      aria-labelledby="admin-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <h2 id="admin-dialog-title">{title}</h2>
      <div className="admin-dialog-copy">{children}</div>
      <div className="admin-actions">
        <button
          type="button"
          className="admin-button"
          onClick={onCancel}
          autoFocus
        >
          取消
        </button>
        <button
          type="button"
          className={`admin-button ${danger ? "is-danger" : "is-primary"}`}
          onClick={onConfirm}
        >
          {confirm}
        </button>
      </div>
    </dialog>
  );
}

export default function BlogAdminPage() {
  const [session, setSession] = useState<AdminSession | null>();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(0);
  const [posts, setPosts] = useState<PostPage | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [baseline, setBaseline] = useState("");
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [mode, setMode] = useState<"split" | "write" | "preview">("write");
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [discardAction, setDiscardAction] = useState<(() => void) | null>(null);
  const dirty = draft !== null && JSON.stringify(draft) !== baseline;
  const locked = busy || pending > 0;
  const blocker = useBlocker(dirty || pending > 0);
  const authenticated = session?.authenticated === true;
  const onPending = useCallback(
    (delta: number) => setPending((value) => Math.max(0, value + delta)),
    [],
  );

  useEffect(() => {
    document.title = "博客管理";
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex,nofollow";
    document.head.append(robots);
    let active = true;
    adminSession()
      .then((value) => {
        if (active) setSession(value.authenticated ? value : null);
      })
      .catch((value) => {
        if (active) {
          setSession(null);
          setError(messageOf(value));
        }
      });
    const expired = () => {
      setSession(null);
      setError("登录已过期，请重新登录。未保存的文字仍保留在当前页面。");
    };
    window.addEventListener("blog-admin-expired", expired);
    return () => {
      active = false;
      robots.remove();
      window.removeEventListener("blog-admin-expired", expired);
    };
  }, []);

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (dirty || pending > 0) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty, pending]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    if (!authenticated) return;
    const controller = new AbortController();
    setListLoading(true);
    adminList(page, query, controller.signal)
      .then(setPosts)
      .catch((value) => {
        if (!controller.signal.aborted) setError(messageOf(value));
      })
      .finally(() => {
        if (!controller.signal.aborted) setListLoading(false);
      });
    return () => controller.abort();
  }, [authenticated, page, query, refresh]);

  const update = (field: keyof Draft, value: string) =>
    setDraft((previous) =>
      previous ? { ...previous, [field]: value } : previous,
    );
  const install = (value: Draft, slug: string | null) => {
    setDraft(value);
    setBaseline(JSON.stringify(value));
    setEditingSlug(slug);
    setError("");
    setNotice("");
  };
  const guard = (action: () => void) => {
    if (dirty) setDiscardAction(() => action);
    else action();
  };
  const newArticle = () =>
    guard(() => {
      install(emptyDraft(), null);
      setMode("write");
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  const returnToList = () =>
    guard(() => {
      setDraft(null);
      setEditingSlug(null);
      setBaseline("");
      setError("");
      setNotice("");
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  const open = (slug: string) =>
    guard(() => {
      setBusy(true);
      setError("");
      adminRead(slug)
        .then((post) => {
          install(draftOf(post), post.slug);
          setMode("write");
          window.scrollTo({ top: 0, behavior: "instant" });
        })
        .catch((value) => setError(messageOf(value)))
        .finally(() => setBusy(false));
    });

  const login = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setSession(await adminLogin(username, password));
      setPassword("");
    } catch (value) {
      setError(messageOf(value));
    } finally {
      setBusy(false);
    }
  };
  const logout = () =>
    guard(() => {
      setBusy(true);
      setError("");
      adminLogout()
        .then(() => {
          setSession(null);
          setDraft(null);
          setBaseline("");
          setPosts(null);
          setNotice("");
        })
        .catch((value) => setError(messageOf(value)))
        .finally(() => setBusy(false));
    });
  const save = async () => {
    if (!draft || locked || !authenticated) return;
    if (!draft.title.trim() || !draft.slug.trim() || !draft.publishedAt) {
      setError("请填写标题、文章路径和发布时间。");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const post = await adminSave(editingSlug, {
        ...draft,
        title: draft.title.trim(),
        slug: draft.slug.trim(),
        tags: [
          ...new Set(
            draft.tags
              .split(/[,，]/)
              .map((tag) => tag.trim())
              .filter(Boolean),
          ),
        ],
        publishedAt: new Date(draft.publishedAt).toISOString(),
        picture: draft.picture.trim() || null,
      });
      install(draftOf(post), post.slug);
      setNotice("文章已保存，图片名称与引用已同步。");
      setRefresh((value) => value + 1);
    } catch (value) {
      setError(messageOf(value));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!editingSlug || locked) return;
    setDeleteConfirm(false);
    setBusy(true);
    setError("");
    try {
      await adminDelete(editingSlug);
      setDraft(null);
      setEditingSlug(null);
      setBaseline("");
      setNotice("文章及其图片已删除。");
      setPage(1);
      setRefresh((value) => value + 1);
    } catch (value) {
      setError(messageOf(value));
    } finally {
      setBusy(false);
    }
  };
  const cover = async (file: File) => {
    onPending(1);
    setError("");
    try {
      update("picture", (await uploadTemp(file)).url);
    } catch (value) {
      setError(messageOf(value));
    } finally {
      onPending(-1);
    }
  };

  if (session === undefined)
    return (
      <section className="blog-admin admin-loading">
        <LoaderCircle className="admin-spin" size={24} aria-hidden="true" />
        <p role="status">正在确认登录状态…</p>
      </section>
    );

  const dialogs = (
    <>
      {discardAction && (
        <ConfirmDialog
          title="放弃未保存的修改？"
          confirm="放弃修改"
          onCancel={() => setDiscardAction(null)}
          onConfirm={() => {
            const action = discardAction;
            setDiscardAction(null);
            action();
          }}
        >
          <p>当前文章的修改还没有保存。</p>
        </ConfirmDialog>
      )}
      {blocker.state === "blocked" && (
        <ConfirmDialog
          title="离开博客管理？"
          confirm="离开页面"
          onCancel={() => blocker.reset()}
          onConfirm={() => blocker.proceed()}
        >
          <p>未保存的修改和正在上传的图片将不会保存到文章。</p>
        </ConfirmDialog>
      )}
      {deleteConfirm && (
        <ConfirmDialog
          title="删除这篇文章？"
          confirm="删除文章"
          danger
          onCancel={() => setDeleteConfirm(false)}
          onConfirm={() => void remove()}
        >
          <p>「{draft?.title}」及其已保存的图片将被永久删除。</p>
        </ConfirmDialog>
      )}
    </>
  );

  if (!authenticated)
    return (
      <section className="blog-admin admin-login-shell">
        <div className="admin-login glass-panel">
          <span className="admin-eyebrow">
            <LockKeyhole size={15} aria-hidden="true" /> PRIVATE WORKSPACE
          </span>
          <h1>博客管理</h1>
          <p className="admin-muted">登录，继续写下你的故事。</p>
          <form onSubmit={login} className="admin-login-form">
            <label>
              用户名
              <input
                name="username"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
                maxLength={100}
                autoFocus
              />
            </label>
            <label>
              密码
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                maxLength={256}
              />
            </label>
            {error && (
              <p className="admin-error" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="admin-button is-primary"
              disabled={busy}
            >
              {busy ? (
                <LoaderCircle
                  className="admin-spin"
                  size={17}
                  aria-hidden="true"
                />
              ) : (
                <ArrowRight size={17} aria-hidden="true" />
              )}
              {busy ? "正在登录" : "进入管理"}
            </button>
          </form>
        </div>
        {dialogs}
      </section>
    );

  const totalPages = Math.max(1, Math.ceil((posts?.total || 0) / 20));
  return (
    <section className="blog-admin admin-workspace">
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">WRITING ROOM</span>
          <h1>
            博客管理<span>{posts?.total ?? "—"} 篇文章</span>
          </h1>
        </div>
        <div className="admin-actions">
          <span className="admin-account">{session?.username}</span>
          <button
            type="button"
            className="admin-button"
            onClick={logout}
            disabled={locked}
          >
            <LogOut size={16} aria-hidden="true" />
            退出登录
          </button>
          <button
            type="button"
            className="admin-button is-primary"
            onClick={newArticle}
            disabled={locked}
          >
            <Plus size={17} aria-hidden="true" />
            新建文章
          </button>
        </div>
      </header>
      <div className="admin-feedback" aria-live="polite">
        {error && (
          <p className="admin-error" role="alert">
            {error}
          </p>
        )}
        {notice && !error && (
          <p className="admin-success">
            <Check size={16} aria-hidden="true" />
            {notice}
          </p>
        )}
        {pending > 0 && (
          <p className="admin-muted">
            <LoaderCircle className="admin-spin" size={16} aria-hidden="true" />
            正在上传 {pending} 张图片，完成后即可保存。
          </p>
        )}
      </div>
      <div className="admin-grid">
        {!draft && (
          <section className="admin-library glass-panel" aria-label="文章列表">
            <label className="admin-search">
              <Search size={17} aria-hidden="true" />
              <span className="sr-only">搜索文章</span>
              <input
                placeholder="搜索文章"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <div className="admin-list-columns" aria-hidden="true">
              <span>文章</span>
              <span>发布时间</span>
              <span>标签</span>
              <span />
            </div>
            <div className="admin-post-list" aria-busy={listLoading}>
              {listLoading && !posts ? (
                <p className="admin-list-empty" role="status">
                  正在加载文章…
                </p>
              ) : posts?.items.length ? (
                posts.items.map((post) => (
                  <button
                    type="button"
                    key={post.id}
                    className={`admin-post ${editingSlug === post.slug ? "is-selected" : ""}`}
                    onClick={() => open(post.slug)}
                    disabled={locked}
                    aria-current={
                      editingSlug === post.slug ? "true" : undefined
                    }
                  >
                    <span className="admin-post-date">
                      {new Date(post.publishedAt).toLocaleDateString("zh-CN")}
                    </span>
                    <strong>{post.title}</strong>
                    <span className="admin-post-tags">
                      {post.tags.join(" / ") || "未设置标签"}
                    </span>
                    <ArrowRight
                      className="admin-post-arrow"
                      size={18}
                      aria-hidden="true"
                    />
                  </button>
                ))
              ) : (
                <p className="admin-list-empty">
                  {query
                    ? "没有找到相关文章。"
                    : "还没有文章，开始写第一篇吧。"}
                </p>
              )}
            </div>
            <nav className="admin-pagination" aria-label="管理列表分页">
              <button
                type="button"
                className="admin-button"
                aria-label="上一页"
                disabled={page <= 1 || listLoading}
                onClick={() => setPage((value) => value - 1)}
              >
                <ArrowLeft size={16} />
              </button>
              <span>
                {page} / {totalPages}
              </span>
              <button
                type="button"
                className="admin-button"
                aria-label="下一页"
                disabled={page >= totalPages || listLoading}
                onClick={() => setPage((value) => value + 1)}
              >
                <ArrowRight size={16} />
              </button>
            </nav>
          </section>
        )}
        {draft && (
          <div className="admin-composer glass-panel">
            <div className="admin-composer-heading">
              <div>
                <button
                  type="button"
                  className="admin-button admin-editor-back"
                  onClick={returnToList}
                  disabled={locked}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  返回文章列表
                </button>
                <span className="admin-eyebrow">
                  {editingSlug ? "EDIT ARTICLE" : "NEW ARTICLE"}
                </span>
                <h2>{editingSlug ? "编辑文章" : "新的故事"}</h2>
              </div>
              <span className={`admin-draft-state ${dirty ? "is-dirty" : ""}`}>
                {busy
                  ? "正在处理…"
                  : dirty
                    ? "尚未保存"
                    : editingSlug
                      ? "已保存"
                      : "准备开始"}
              </span>
            </div>
            <form
              className="admin-metadata"
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              <fieldset disabled={busy}>
                <label className="admin-title-field">
                  文章标题
                  <input
                    value={draft.title}
                    onChange={(event) => update("title", event.target.value)}
                    placeholder="给这篇文章一个名字"
                    maxLength={300}
                    required
                  />
                </label>
                <div className="admin-field-grid">
                  <label>
                    文章路径
                    <input
                      value={draft.slug}
                      onChange={(event) => update("slug", event.target.value)}
                      placeholder="hello-world"
                      maxLength={200}
                      required
                    />
                    <small>/blog/{draft.slug || "文章路径"}</small>
                  </label>
                  <label>
                    发布时间
                    <input
                      type="datetime-local"
                      value={draft.publishedAt}
                      onChange={(event) =>
                        update("publishedAt", event.target.value)
                      }
                      required
                    />
                  </label>
                </div>
                <label>
                  标签
                  <input
                    value={draft.tags}
                    onChange={(event) => update("tags", event.target.value)}
                    placeholder="随笔，编程，生活"
                  />
                  <small>使用逗号分隔多个标签</small>
                </label>
                <label>
                  摘要
                  <textarea
                    rows={2}
                    value={draft.excerpt}
                    onChange={(event) => update("excerpt", event.target.value)}
                    placeholder="用几句话介绍这篇文章"
                    maxLength={10000}
                  />
                </label>
                <div className="admin-cover-row">
                  <label>
                    封面图片
                    <input
                      value={draft.picture}
                      onChange={(event) =>
                        update("picture", event.target.value)
                      }
                      placeholder="图片 URL，或点击右侧上传"
                    />
                    <small>可选，保存前上传的图片为临时资源</small>
                  </label>
                  <label
                    className={`admin-button admin-cover-upload ${locked ? "is-disabled" : ""}`}
                  >
                    <ImagePlus size={17} aria-hidden="true" />
                    上传封面
                    <input
                      className="sr-only"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                      disabled={locked}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void cover(file);
                        event.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </fieldset>
            </form>
            <div className="admin-editor-heading">
              <span>正文</span>
              <div className="admin-mode" role="group" aria-label="编辑器视图">
                {(
                  [
                    ["write", "编辑"],
                    ["split", "对照"],
                    ["preview", "预览"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={mode === value}
                    onClick={() => setMode(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className={`admin-editor-grid mode-${mode}`}>
              <MarkdownEditor
                value={draft.content}
                disabled={busy}
                onChange={(value) => update("content", value)}
                onPending={onPending}
                onError={setError}
                onSave={() => void save()}
              />
              <div
                className="admin-preview markdown-body"
                aria-label="文章预览"
                data-lenis-prevent
              >
                {draft.content ? (
                  <Markdown
                    remarkPlugins={[remarkGfm]}
                    skipHtml
                    components={{
                      pre: ({ node: _node, ...props }) => (
                        <CodeBlock {...props} />
                      ),
                      a: ({ node: _node, ...props }) => (
                        <a
                          {...props}
                          target="_blank"
                          rel="noopener noreferrer"
                        />
                      ),
                      img: ({ node: _node, ...props }) => (
                        <img {...props} loading="lazy" />
                      ),
                    }}
                  >
                    {previewOf(draft.content)}
                  </Markdown>
                ) : (
                  <p className="admin-muted">文字和图片会在这里慢慢成形。</p>
                )}
              </div>
            </div>
            <p className="admin-editor-hint">
              粘贴或拖入图片即可上传。保存时按替代文字命名，同名自动添加 -2、-3
              后缀。Ctrl / ⌘ + S 保存。
            </p>
            <footer className="admin-savebar">
              <div>
                {editingSlug && (
                  <>
                    <button
                      type="button"
                      className="admin-button is-danger-quiet"
                      onClick={() => setDeleteConfirm(true)}
                      disabled={locked}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                      删除
                    </button>
                    <a
                      className="admin-button"
                      href={`/blog/${encodeURIComponent(editingSlug)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink size={16} aria-hidden="true" />
                      查看文章
                    </a>
                  </>
                )}
              </div>
              <button
                type="button"
                className="admin-button is-primary"
                onClick={() => void save()}
                disabled={locked}
              >
                {busy ? (
                  <LoaderCircle
                    className="admin-spin"
                    size={17}
                    aria-hidden="true"
                  />
                ) : (
                  <Save size={17} aria-hidden="true" />
                )}
                {busy ? "正在保存" : "保存文章"}
              </button>
            </footer>
          </div>
        )}
      </div>
      {dialogs}
    </section>
  );
}
