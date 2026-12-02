import { collectTags, getPostTags, normalizeTags } from "./frontmatter";
import { getPictureValue, resolvePicture } from "./picture";
export type ContentBlock = {
  type: "paragraph" | "heading" | "quote" | "code";
  text: string;
};
export interface PostSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  tags: string[];
  /** Optional legacy API field; no fixed list of categories. */
  category?: string;
  publishedAt: string;
  readingMinutes: number;
  coverUrl?: string;
  picture?: string;
  demo?: boolean;
}
export interface Post extends PostSummary {
  /** Markdown is preferred. Legacy content blocks remain readable during backend migration. */
  content: string | ContentBlock[];
}
export interface PostPage {
  items: PostSummary[];
  total: number;
  page: number;
  pageSize: number;
}
export interface PostQuery {
  tag?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}
export type PostInput = Omit<Post, "id" | "demo">;

async function localPosts() {
  return (await import("./localPosts")).getLocalPosts();
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function validatePostSummary(
  value: unknown,
): asserts value is PostSummary {
  const p = value as Partial<PostSummary> | null;
  if (
    !p ||
    typeof p.id !== "string" ||
    typeof p.slug !== "string" ||
    !p.slug ||
    typeof p.title !== "string" ||
    typeof p.excerpt !== "string" ||
    (p.category !== undefined && typeof p.category !== "string") ||
    !Array.isArray(p.tags) ||
    !p.tags.every((tag) => typeof tag === "string" && tag.trim().length > 0) ||
    typeof p.publishedAt !== "string" ||
    Number.isNaN(Date.parse(p.publishedAt)) ||
    typeof p.readingMinutes !== "number" ||
    !Number.isFinite(p.readingMinutes) ||
    p.readingMinutes < 0 ||
    (p.picture !== undefined &&
      (typeof p.picture !== "string" ||
        !/^(https?:\/\/|\/(?!\/))/.test(p.picture))) ||
    (p.coverUrl !== undefined &&
      (typeof p.coverUrl !== "string" ||
        !/^(https?:\/\/|\/(?!\/))/.test(p.coverUrl)))
  ) {
    throw new ApiError("文章数据格式不正确，请检查接口返回值。", 502);
  }
}

function normalizePost(value: unknown): PostSummary {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new ApiError("文章数据格式不正确。", 502);
  const raw = value as Record<string, unknown>;
  try {
    const post = {
      ...raw,
      tags: getPostTags(raw),
      picture: resolvePicture(
        getPictureValue(raw),
        typeof raw.slug === "string" ? raw.slug : "",
      ),
    };
    validatePostSummary(post);
    return post;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError("文章标签或 Markdown 元数据格式不正确。", 502);
  }
}

export function validatePostPage(value: unknown): asserts value is PostPage {
  const p = value as Partial<PostPage> | null;
  if (
    !p ||
    !Array.isArray(p.items) ||
    !Number.isInteger(p.total) ||
    p.total! < 0 ||
    !Number.isInteger(p.page) ||
    p.page! < 1 ||
    !Number.isInteger(p.pageSize) ||
    p.pageSize! < 1 ||
    p.items.length > p.pageSize! ||
    p.total! < p.items.length
  ) {
    throw new ApiError("文章列表格式不正确，请检查接口返回值。", 502);
  }
  p.items.forEach(validatePostSummary);
}

const baseUrl = (import.meta.env?.VITE_API_BASE_URL || "/api").replace(
  /\/$/,
  "",
);
export const isDemoMode = import.meta.env?.VITE_BLOG_DEMO !== "false";

async function request(path: string, init: RequestInit = {}) {
  const timeout = AbortSignal.timeout(12_000);
  const signal = init.signal
    ? AbortSignal.any([init.signal, timeout])
    : timeout;
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      signal,
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
    if (!response.ok)
      throw new ApiError(
        response.status === 404
          ? "这篇文章暂时找不到了。"
          : "文章加载失败，请稍后重试。",
        response.status,
      );
    return (await response.json()) as unknown;
  } catch (error) {
    if (init.signal?.aborted) throw error;
    if (error instanceof ApiError) throw error;
    throw new ApiError("暂时无法连接到文章服务，请稍后重试。", 0);
  }
}

export async function listPosts(
  query: PostQuery = {},
  signal?: AbortSignal,
): Promise<PostPage> {
  if (signal?.aborted) throw signal.reason;
  if (isDemoMode) {
    const page = query.page || 1;
    const pageSize = query.pageSize || 6;
    const items = (await localPosts()).filter(
      (p) =>
        (!query.tag || p.tags.includes(query.tag)) &&
        (!query.q ||
          `${p.title} ${p.excerpt}`
            .toLowerCase()
            .includes(query.q.trim().toLowerCase())),
    );
    return {
      items: items
        .slice((page - 1) * pageSize, page * pageSize)
        .map(({ content: _content, ...post }) => structuredClone(post)),
      total: items.length,
      page,
      pageSize,
    };
  }
  const params = new URLSearchParams({
    page: String(query.page || 1),
    pageSize: String(query.pageSize || 6),
  });
  if (query.tag) params.set("tag", query.tag);
  if (query.q?.trim()) params.set("q", query.q.trim());
  const result = await request(`/posts?${params}`, { signal });
  if (
    result &&
    typeof result === "object" &&
    Array.isArray((result as PostPage).items)
  ) {
    (result as PostPage).items = (result as PostPage).items.map(normalizePost);
  }
  validatePostPage(result);
  return result;
}

/** Fetch the complete tag index, independent of the current search and page. */
export async function listTags(signal?: AbortSignal): Promise<string[]> {
  if (signal?.aborted) throw signal.reason;
  if (isDemoMode) return collectTags(await localPosts());
  const result = await request("/tags", { signal });
  if (!Array.isArray(result) || !result.every((tag) => typeof tag === "string"))
    throw new ApiError("标签列表格式不正确。", 502);
  return normalizeTags(result);
}

export async function getPost(
  slug: string,
  signal?: AbortSignal,
): Promise<Post> {
  if (signal?.aborted) throw signal.reason;
  if (isDemoMode) {
    const post = (await localPosts()).find((post) => post.slug === slug);
    if (!post) throw new ApiError("这篇文章暂时找不到了。", 404);
    return structuredClone(post);
  }
  const result = await request(`/posts/${encodeURIComponent(slug)}`, {
    signal,
  });
  const post = normalizePost(result) as Post;
  if (
    typeof post.content !== "string" &&
    (!Array.isArray(post.content) ||
      !post.content.every(
        (b) =>
          b &&
          ["paragraph", "heading", "quote", "code"].includes(b.type) &&
          typeof b.text === "string",
      ))
  ) {
    throw new ApiError("文章正文格式不正确。", 502);
  }
  return post;
}

// Reserved for a future authenticated editor. No credentials are stored in the client.
export async function createPost(
  input: PostInput,
  signal?: AbortSignal,
): Promise<PostSummary> {
  if (isDemoMode)
    throw new ApiError("示例模式不支持发布文章，请先连接后端。", 405);
  const result = await request("/posts", {
    method: "POST",
    body: JSON.stringify({ ...input, tags: getPostTags(input) }),
    signal,
  });
  return normalizePost(result);
}
export async function updatePost(
  slug: string,
  input: Partial<PostInput>,
  signal?: AbortSignal,
): Promise<PostSummary> {
  if (isDemoMode)
    throw new ApiError("示例模式不支持修改文章，请先连接后端。", 405);
  const result = await request(`/posts/${encodeURIComponent(slug)}`, {
    method: "PATCH",
    body: JSON.stringify({
      ...input,
      ...("tags" in input ||
      "category" in input ||
      (typeof input.content === "string" &&
        /^\uFEFF?---[ \t]*\r?\n/.test(input.content))
        ? { tags: getPostTags(input) }
        : {}),
    }),
    signal,
  });
  return normalizePost(result);
}
