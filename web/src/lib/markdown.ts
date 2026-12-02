import GithubSlugger from "github-slugger";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import { toString } from "mdast-util-to-string";
import { visit } from "unist-util-visit";
import type { Root } from "mdast";
import type { Post } from "./blog";
import { parseMarkdownDocument } from "./frontmatter";

export interface TocEntry {
  id: string;
  text: string;
  depth: number;
}
function assignHeadingIds(tree: Root): TocEntry[] {
  const slugger = new GithubSlugger();
  const entries: TocEntry[] = [];
  visit(tree, "heading", (node) => {
    const text = toString(node);
    const id = `section-${slugger.slug(text)}`;
    node.data = {
      ...node.data,
      hProperties: { ...node.data?.hProperties, id },
    };
    entries.push({ id, text, depth: node.depth });
  });
  return entries;
}

// Renderer and contents list share one heading-ID algorithm, including duplicate headings.
export function remarkHeadingIds() {
  return (tree: Root) => {
    assignHeadingIds(tree);
  };
}
export function getTableOfContents(markdown: string): TocEntry[] {
  const tree = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .parse(parseMarkdownDocument(markdown).body);
  return assignHeadingIds(tree);
}

function escapeText(text: string) {
  return text.replace(/[\\`*_{}\[\]()#+.!|>~-]/g, "\\$&").replace(/</g, "&lt;");
}
export function toMarkdown(content: Post["content"]): string {
  if (typeof content === "string") return parseMarkdownDocument(content).body;
  return content
    .map((block) => {
      if (block.type === "heading") return `## ${escapeText(block.text)}`;
      if (block.type === "quote")
        return block.text
          .split("\n")
          .map((line) => `> ${escapeText(line)}`)
          .join("\n");
      if (block.type === "code") {
        const length = Math.max(
          3,
          ...Array.from(
            block.text.matchAll(/`+/g),
            (match) => match[0].length + 1,
          ),
        );
        const fence = "`".repeat(length);
        return `${fence}\n${block.text}\n${fence}`;
      }
      return escapeText(block.text);
    })
    .join("\n\n");
}
