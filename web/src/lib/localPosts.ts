import { getPostTags, parseMarkdownDocument } from "./frontmatter";
import type { Post } from "./blog";
import { getPictureValue, resolvePicture } from "./picture";

// Every Markdown document in this directory becomes a local article automatically.
const sources = import.meta.glob("../content/*.md", {
  eager: true,
  query: "?raw",
  import: "default",
});
const pictures = import.meta.glob(
  "../content/**/*.{png,jpg,jpeg,webp,avif,gif,svg}",
  { eager: true, query: "?url&no-inline", import: "default" },
);
let cached: Post[] | undefined;
export function getLocalPosts(): Post[] {
  if (cached) return cached;
  const posts = Object.entries(sources)
    .map(([path, source]) => {
      const { metadata, body } = parseMarkdownDocument(source as string);
      const filename = path.split("/").pop()!.replace(/\.md$/, "");
      const slug = typeof metadata.slug === "string" ? metadata.slug : filename;
      if (!slug || /[/?#]/.test(slug))
        throw new Error(`${filename}.md 的 slug 不能包含 /、? 或 #。`);
      const title =
        typeof metadata.title === "string" ? metadata.title : filename;
      const publishedAt =
        metadata.date ?? metadata.publishedAt ?? "1970-01-01T00:00:00Z";
      if (
        typeof publishedAt !== "string" ||
        Number.isNaN(Date.parse(publishedAt))
      )
        throw new Error(`${filename}.md 需要有效的 date 或 publishedAt。`);
      return {
        id: slug,
        slug,
        title,
        content: body,
        excerpt: typeof metadata.excerpt === "string" ? metadata.excerpt : "",
        tags: getPostTags({ ...metadata, content: source }),
        publishedAt,
        readingMinutes: Math.max(1, Math.ceil(body.length / 400)),
        picture: resolvePicture(getPictureValue(metadata), filename, pictures),
        ...(typeof metadata.coverUrl === "string"
          ? { coverUrl: metadata.coverUrl }
          : {}),
        demo: metadata.demo === true,
      };
    })
    .sort(
      (a, b) =>
        Date.parse(b.publishedAt) - Date.parse(a.publishedAt) ||
        a.slug.localeCompare(b.slug),
    );
  if (new Set(posts.map((post) => post.slug)).size !== posts.length)
    throw new Error("Markdown 文章的 slug 不能重复。");
  cached = posts;
  return posts;
}
