import { parseMarkdownDocument } from "./frontmatter";

export function getPictureValue(post: {
  picture?: unknown;
  coverUrl?: unknown;
  content?: unknown;
}): string | undefined {
  const metadata =
    typeof post.content === "string"
      ? parseMarkdownDocument(post.content).metadata
      : {};
  const value =
    post.picture ?? metadata.picture ?? post.coverUrl ?? metadata.coverUrl;
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string")
    throw new Error("picture 必须是图片路径字符串。");
  return value.trim() || undefined;
}

/** Relative cover paths belong to the Markdown directory, never to the current route. */
export function resolvePicture(
  value: string | undefined,
  blog: string,
  assets: Record<string, unknown> = {},
  directory = "../content",
): string | undefined {
  if (!value) return undefined;
  const path = value.replaceAll("{blog}", blog);
  if (/^https?:\/\//i.test(path) || /^\/(?!\/)/.test(path)) return path;
  if (path.startsWith("//") || /[:\\]/.test(path))
    throw new Error("picture 需要相对路径、站内路径或 HTTP(S) 地址。");
  const relative = path.replace(/^\.\//, "");
  const segments = relative.split("/");
  if (
    !relative ||
    segments.some((part) => !part || part === ".." || part === ".")
  )
    throw new Error("picture 的相对路径格式不正确。");
  const bundled = assets[`${directory}/${relative}`];
  // Also support files in public/<blog>/, and API-supplied relative public paths.
  return typeof bundled === "string"
    ? bundled
    : `/${segments.map(encodeURIComponent).join("/")}`;
}
