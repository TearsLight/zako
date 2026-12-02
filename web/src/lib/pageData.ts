import { getPost, listPosts, listTags, type Post, type PostPage } from "./blog";

export interface HomeData {
  posts: PostPage | null;
  tags: string[];
  error: string;
  tagError: boolean;
}
export interface ArticleData {
  post: Post | null;
  error: string;
}
export interface BlogData {
  posts: PostPage | null;
  tags: string[];
  total: number;
  page: number;
  error: string;
  tagError: boolean;
}

export const BLOG_PAGE_SIZE = 20;

export async function loadHome({
  request,
}: {
  request: Request;
}): Promise<HomeData> {
  const [posts, tags] = await Promise.allSettled([
    listPosts({ pageSize: 10 }, request.signal),
    listTags(request.signal),
  ]);
  if (request.signal.aborted) throw request.signal.reason;
  return {
    posts: posts.status === "fulfilled" ? posts.value : null,
    tags: tags.status === "fulfilled" ? tags.value : [],
    error:
      posts.status === "rejected"
        ? posts.reason?.message || "暂时无法加载博客。"
        : "",
    tagError: tags.status === "rejected",
  };
}

export async function loadBlog({
  request,
}: {
  request: Request;
}): Promise<BlogData> {
  const url = new URL(request.url);
  const parsed = Number.parseInt(url.searchParams.get("page") || "1", 10);
  const page = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  const tag = url.searchParams.get("tag")?.trim() || undefined;
  const q = url.searchParams.get("q")?.trim() || undefined;
  const [posts, tags] = await Promise.allSettled([
    listPosts({ page, pageSize: BLOG_PAGE_SIZE, tag, q }, request.signal),
    listTags(request.signal),
  ]);
  if (request.signal.aborted) throw request.signal.reason;
  return {
    posts: posts.status === "fulfilled" ? posts.value : null,
    tags: tags.status === "fulfilled" ? tags.value : [],
    total: posts.status === "fulfilled" ? posts.value.total : 0,
    page,
    error:
      posts.status === "rejected"
        ? posts.reason?.message || "暂时无法加载博客。"
        : "",
    tagError: tags.status === "rejected",
  };
}

export async function loadArticle({
  params,
  request,
}: {
  params: { slug?: string };
  request: Request;
}): Promise<ArticleData> {
  try {
    return {
      post: await getPost(params.slug || "", request.signal),
      error: "",
    };
  } catch (error) {
    if (request.signal.aborted) throw request.signal.reason;
    return {
      post: null,
      error: error instanceof Error ? error.message : "文章加载失败。",
    };
  }
}

export function preloadPage(pathname: string) {
  const path = pathname.replace(/\/$/, "");
  if (path === "/about") void import("../pages/AboutPage").catch(() => {});
  else if (path === "/blog") void import("../pages/BlogPage").catch(() => {});
  else if (/^\/blog\/[^/]+$/.test(path))
    void import("../pages/ArticlePage").catch(() => {});
}
