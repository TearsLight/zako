import type { TocEntry } from "./markdown";

export interface OutlineNode extends TocEntry {
  number: string;
  rootId: string;
  ancestorIds: string[];
  children: OutlineNode[];
}

/** Build the hierarchy from actual Markdown depths; skipped levels do not create empty sections. */
export function buildArticleOutline(entries: TocEntry[]) {
  const roots: OutlineNode[] = [];
  const flat: OutlineNode[] = [];
  const stack: OutlineNode[] = [];

  for (const entry of entries) {
    while (stack.length && stack[stack.length - 1].depth >= entry.depth)
      stack.pop();
    const parent = stack[stack.length - 1];
    const siblings = parent ? parent.children : roots;
    const node: OutlineNode = {
      ...entry,
      number: parent
        ? `${parent.number}.${siblings.length + 1}`
        : String(siblings.length + 1),
      rootId: parent ? parent.rootId : entry.id,
      ancestorIds: stack.map((ancestor) => ancestor.id),
      children: [],
    };
    siblings.push(node);
    flat.push(node);
    stack.push(node);
  }

  return { roots, flat };
}
