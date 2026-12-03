import { useEffect, useRef, useState } from "react";
import { uploadTemp } from "../lib/admin";

interface Props {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onPending: (delta: number) => void;
  onError: (error: string) => void;
  onSave: () => void;
}

// Editor.md lives in its own document so its legacy CSS, globals and event handlers
// have the same lifecycle as the editor. Preview uses the site's Markdown renderer.
export default function MarkdownEditor(props: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const current = useRef(props);
  current.current = props;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const lastValue = useRef("");

  const send = (message: Record<string, unknown>) =>
    frame.current?.contentWindow?.postMessage(
      { channel: "zako-editor", ...message },
      location.origin,
    );

  useEffect(() => {
    setReady(false);
    setFailed(false);
    const timeout = window.setTimeout(() => setFailed(true), 20000);
    const syncTheme = () => {
      const style = getComputedStyle(document.documentElement);
      send({
        type: "theme",
        ink: style.getPropertyValue("--ink"),
        muted: style.getPropertyValue("--muted"),
        accent: style.getPropertyValue("--accent"),
        line: style.getPropertyValue("--line"),
        light: document.documentElement.dataset.theme === "light",
      });
    };
    const receive = async (event: MessageEvent) => {
      if (
        event.origin !== location.origin ||
        event.source !== frame.current?.contentWindow ||
        event.data?.channel !== "zako-editor"
      )
        return;
      const message = event.data;
      if (message.type === "ready") {
        clearTimeout(timeout);
        setReady(true);
        setFailed(false);
        lastValue.current = current.current.value;
        send({ type: "set", value: current.current.value });
        send({ type: "disabled", value: current.current.disabled });
        syncTheme();
      } else if (
        message.type === "change" &&
        typeof message.value === "string"
      ) {
        lastValue.current = message.value;
        current.current.onChange(message.value);
      } else if (message.type === "save") current.current.onSave();
      else if (message.type === "upload" && message.file instanceof File) {
        current.current.onPending(1);
        try {
          const result = await uploadTemp(message.file);
          send({ type: "uploaded", id: message.id, url: result.url });
        } catch (error) {
          current.current.onError(
            error instanceof Error ? error.message : "图片上传失败",
          );
          send({ type: "uploaded", id: message.id, error: true });
        } finally {
          current.current.onPending(-1);
        }
      }
    };
    window.addEventListener("message", receive);
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("message", receive);
      observer.disconnect();
    };
  }, [revision]);

  useEffect(() => {
    if (ready && props.value !== lastValue.current) {
      lastValue.current = props.value;
      send({ type: "set", value: props.value });
    }
  }, [props.value, ready]);
  useEffect(() => {
    if (ready) send({ type: "disabled", value: props.disabled });
  }, [props.disabled, ready]);

  return (
    <div className="admin-editor-frame" data-lenis-prevent>
      {!ready && (
        <div className="admin-editor-loading" role="status">
          {failed ? (
            <>
              <span>编辑器暂时未能加载。</span>
              <button
                type="button"
                className="admin-button"
                onClick={() => setRevision((v) => v + 1)}
              >
                重新加载
              </button>
            </>
          ) : (
            "正在准备编辑器…"
          )}
        </div>
      )}
      <iframe
        key={revision}
        ref={frame}
        src="/vendor/blog-editor.html"
        title="Markdown 正文编辑器"
        className={ready ? "is-ready" : ""}
      />
    </div>
  );
}
