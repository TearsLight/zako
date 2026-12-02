import { useEffect, useState } from "react";
import SiteLink from "./SiteLink";

interface Sentence {
  hitokoto: string;
  from?: string;
  from_who?: string | null;
  uuid?: string;
}
const cacheKey = "cherry-hitokoto";

function isSentence(value: unknown): value is Sentence {
  if (!value || typeof value !== "object") return false;
  const sentence = value as Partial<Sentence>;
  return (
    typeof sentence.hitokoto === "string" &&
    !!sentence.hitokoto.trim() &&
    (sentence.from === undefined || typeof sentence.from === "string") &&
    (sentence.from_who == null || typeof sentence.from_who === "string") &&
    (sentence.uuid === undefined || typeof sentence.uuid === "string")
  );
}

export default function SiteFooter() {
  const [sentence, setSentence] = useState<Sentence | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    try {
      const cached = JSON.parse(sessionStorage.getItem(cacheKey) || "null");
      if (
        cached &&
        Date.now() - cached.time < 30 * 60 * 1000 &&
        isSentence(cached.sentence)
      ) {
        setSentence(cached.sentence);
        return;
      }
    } catch {
      /* Fetch normally if storage is unavailable. */
    }
    const controller = new AbortController();
    let disposed = false;
    const timeout = window.setTimeout(() => controller.abort(), 7000);
    void fetch("https://v1.hitokoto.cn/?encode=json&max_length=48", {
      signal: controller.signal,
      referrerPolicy: "no-referrer",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Sentence unavailable");
        const value: unknown = await response.json();
        if (!isSentence(value)) throw new Error("Invalid sentence");
        if (disposed) return;
        setSentence(value);
        try {
          sessionStorage.setItem(
            cacheKey,
            JSON.stringify({ time: Date.now(), sentence: value }),
          );
        } catch {
          /* Caching is optional. */
        }
      })
      .catch(() => {
        if (!disposed) setUnavailable(true);
      })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      disposed = true;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, []);

  return (
    <footer className="site-footer">
      <span className="footer-credit">@CherryLanterns 2026</span>
      <div className="footer-sentence" aria-live="polite">
        {sentence ? (
          <SiteLink
            href={
              sentence.uuid
                ? `https://hitokoto.cn/?uuid=${encodeURIComponent(sentence.uuid)}`
                : "https://hitokoto.cn/"
            }
            target="_blank"
            rel="noopener noreferrer"
            title={
              [sentence.from_who, sentence.from].filter(Boolean).join(" · ") ||
              "一言"
            }
          >
            <span>{sentence.hitokoto}</span>
            {(sentence.from_who || sentence.from) && (
              <small>— {sentence.from_who || sentence.from}</small>
            )}
          </SiteLink>
        ) : (
          <span>
            {unavailable
              ? "一言暂时未送达，愿你今天也能遇见一点光。"
              : "正在捎来一句话…"}
          </span>
        )}
      </div>
      <div className="footer-space" aria-hidden="true" />
    </footer>
  );
}
