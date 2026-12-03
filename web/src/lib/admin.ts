import type { Post, PostPage } from "./blog";

export interface AdminSession {
  authenticated: boolean;
  username?: string;
  csrfToken?: string;
}
const base = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
let csrf = "";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(base + path, {
    ...init,
    credentials: "same-origin",
    cache: "no-store",
    signal: init.signal || AbortSignal.timeout(30000),
    headers: {
      Accept: "application/json",
      ...(init.body && !(init.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...(csrf ? { "X-CSRF-Token": csrf } : {}),
      ...init.headers,
    },
  });
  if (!response.ok) {
    if (response.status === 401 && path !== "/admin/login")
      window.dispatchEvent(new Event("blog-admin-expired"));
    const error = await response.json().catch(() => ({}));
    throw new Error(
      error.detail || error.message || `请求失败（${response.status}）`,
    );
  }
  return response.status === 204
    ? (undefined as T)
    : (response.json() as Promise<T>);
}

export async function adminSession() {
  const session = await request<AdminSession>("/admin/session");
  csrf = session.csrfToken || "";
  return session;
}
export async function adminLogin(username: string, password: string) {
  const session = await request<AdminSession>("/admin/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  csrf = session.csrfToken || "";
  return session;
}
export async function adminLogout() {
  await request<void>("/admin/logout", { method: "POST" });
  csrf = "";
}
export function adminList(page: number, q: string, signal: AbortSignal) {
  return request<PostPage>(
    `/posts?${new URLSearchParams({ page: String(page), pageSize: "20", q })}`,
    { signal },
  );
}
export function adminRead(slug: string) {
  return request<Post>(`/posts/${encodeURIComponent(slug)}`);
}
export function adminSave(slug: string | null, input: Record<string, unknown>) {
  return request<Post>(slug ? `/posts/${encodeURIComponent(slug)}` : "/posts", {
    method: slug ? "PATCH" : "POST",
    body: JSON.stringify(input),
  });
}
export function adminDelete(slug: string) {
  return request<void>(`/posts/${encodeURIComponent(slug)}`, {
    method: "DELETE",
  });
}
export function uploadTemp(file: File) {
  if (file.size > 10 * 1024 * 1024)
    return Promise.reject(new Error("图片不能超过 10MB"));
  const body = new FormData();
  body.append("file", file);
  return request<{ url: string }>("/admin/images/temp", {
    method: "POST",
    body,
  });
}
