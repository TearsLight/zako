import { parseDocument } from "yaml";

export function normalizeTags(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  const values = Array.isArray(value) ? value : [value];
  if (!values.every((item) => typeof item === "string"))
    throw new Error("标签必须是字符串或字符串数组。");
  return [
    ...new Set(
      values
        .flatMap((item) => (item as string).split(/[,，]/))
        .map((tag) =>
          tag
            .trim()
            .replace(/^(["'])(.*)\1$/, "$2")
            .trim()
            .normalize("NFC"),
        )
        .filter(Boolean),
    ),
  ];
}

export function parseMarkdownDocument(source: string): {
  body: string;
  metadata: Record<string, unknown>;
  tags: string[];
} {
  const match = source.match(
    /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/,
  );
  if (!match) return { body: source, metadata: {}, tags: [] };
  // Also accept the author's shorthand: tag: "编程","开发".
  const header = match[1].replace(
    /^(tags?):[ \t]*(.+)$/gm,
    (line, key: string, value: string) => {
      if (/^["']/.test(value) && /["']\s*[,，]\s*["']/.test(value))
        return `${key}: [${value.replace(/，/g, ",")}]`;
      return line;
    },
  );
  const document = parseDocument(header, { logLevel: "error" });
  if (document.errors.length)
    throw new Error("Markdown 页首元数据格式不正确，请检查 tag 等字段。");
  const metadata: unknown = document.toJS({ maxAliasCount: 50 });
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata))
    throw new Error("Markdown 页首元数据必须是键值对象。");
  const fields = metadata as Record<string, unknown>;
  return {
    body: source.slice(match[0].length).replace(/^\s*\n/, ""),
    metadata: fields,
    tags: [
      ...new Set([...normalizeTags(fields.tags), ...normalizeTags(fields.tag)]),
    ],
  };
}

export function getPostTags(post: {
  tags?: unknown;
  tag?: unknown;
  category?: unknown;
  content?: unknown;
}): string[] {
  const explicit = [...normalizeTags(post.tags), ...normalizeTags(post.tag)];
  const frontmatter =
    typeof post.content === "string"
      ? parseMarkdownDocument(post.content).tags
      : [];
  const tags = [...new Set([...explicit, ...frontmatter])];
  return tags.length ? tags : normalizeTags(post.category);
}

export function collectTags(
  posts: {
    tags?: unknown;
    tag?: unknown;
    category?: unknown;
    content?: unknown;
  }[],
): string[] {
  return [...new Set(posts.flatMap(getPostTags))].sort((a, b) =>
    a.localeCompare(b, "zh-CN"),
  );
}
