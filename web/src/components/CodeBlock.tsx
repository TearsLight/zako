import {
  Children,
  createElement,
  isValidElement,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { Check, Copy } from "lucide-react";
import type { RootContent } from "hast";
import { highlightCode } from "../lib/highlight";

function renderToken(node: RootContent, key: number): ReactNode {
  if (node.type === "text") return node.value;
  if (node.type !== "element") return null;
  return createElement(
    "span",
    {
      key,
      className: Array.isArray(node.properties.className)
        ? node.properties.className.join(" ")
        : undefined,
    },
    node.children.map(renderToken),
  );
}

export default function CodeBlock({
  children,
  ...props
}: ComponentPropsWithoutRef<"pre">) {
  const child = Children.toArray(children).find((item) =>
    isValidElement<{ className?: string; children?: ReactNode }>(item),
  );
  const codeProps = isValidElement<{
    className?: string;
    children?: ReactNode;
  }>(child)
    ? child.props
    : undefined;
  const code =
    typeof codeProps?.children === "string" ? codeProps.children : "";
  const language = /(?:^|\s)language-([^\s]+)/.exec(
    codeProps?.className || "",
  )?.[1];
  const tokens = useMemo(() => highlightCode(code, language), [code, language]);
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("copied");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setStatus("idle"), 2000);
    } catch {
      setStatus("error");
    }
  };
  return (
    <div className="code-block" data-language={language || "text"}>
      <pre {...props}>
        <code className={codeProps?.className}>
          {tokens ? tokens.map(renderToken) : code}
        </code>
      </pre>
      <button
        className={`code-copy ${status !== "idle" ? "has-status" : ""}`}
        onClick={copy}
        aria-label={
          status === "copied"
            ? "代码已复制"
            : status === "error"
              ? "复制失败，点击重试"
              : "复制代码"
        }
        title={status === "copied" ? "已复制" : "复制代码"}
      >
        {status === "copied" ? (
          <Check size={16} aria-hidden="true" />
        ) : (
          <Copy size={16} aria-hidden="true" />
        )}
        <span>
          {status === "copied"
            ? "已复制"
            : status === "error"
              ? "重试"
              : "复制"}
        </span>
      </button>
      <span className="sr-only" role="status">
        {status === "copied"
          ? "代码已复制"
          : status === "error"
            ? "复制失败，请重试或选择代码手动复制。"
            : ""}
      </span>
    </div>
  );
}
