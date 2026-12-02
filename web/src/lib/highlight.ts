import { createLowlight } from "lowlight";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import json from "highlight.js/lib/languages/json";
import css from "highlight.js/lib/languages/css";
import xml from "highlight.js/lib/languages/xml";
import bash from "highlight.js/lib/languages/bash";
import python from "highlight.js/lib/languages/python";
import sql from "highlight.js/lib/languages/sql";
import yaml from "highlight.js/lib/languages/yaml";

const highlighter = createLowlight({
  java,
  javascript,
  typescript,
  json,
  css,
  xml,
  bash,
  python,
  sql,
  yaml,
});
highlighter.registerAlias({
  javascript: ["js", "jsx"],
  typescript: ["ts", "tsx"],
  xml: ["html", "svg"],
  bash: ["sh", "shell"],
  python: ["py"],
  yaml: ["yml"],
});

export function highlightCode(code: string, language?: string) {
  const name = language?.toLowerCase();
  return name && highlighter.registered(name)
    ? highlighter.highlight(name, code).children
    : null;
}
