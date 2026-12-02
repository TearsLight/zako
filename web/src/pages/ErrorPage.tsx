import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import SiteLink from "../components/SiteLink";

export default function ErrorPage({ status }: { status?: number }) {
  const [params] = useSearchParams();
  const requested = Number(params.get("status") || "500");
  const code =
    status ??
    (Number.isInteger(requested) && requested >= 400 && requested <= 599
      ? requested
      : 500);
  const title =
    code === 404
      ? "页面走丢了"
      : code === 403
        ? "暂时无法访问这个页面"
        : "页面暂时遇到了一点问题";

  useEffect(() => {
    document.title = `${code} · ${title} — CherryLanterns`;
  }, [code, title]);

  return (
    <section className="missing-page error-page" aria-labelledby="error-title">
      <div className="error-card glass-panel">
        <p className="error-brand">CherryLanterns / 留一盏灯，等一阵风。</p>
        <p className="error-code">{code}</p>
        <h1 id="error-title">{title}</h1>
        <p className="error-description">
          {code === 404
            ? "这个地址可能已经搬走，或者还没有写下故事。"
            : "请稍后重试，也可以先回到首页继续浏览。"}
        </p>
        <div className="error-actions">
          <SiteLink className="primary-button" href="/">
            返回首页
          </SiteLink>
          <SiteLink className="pill-button" href="/blog">
            浏览博客
          </SiteLink>
          {code !== 404 && (
            <button
              className="pill-button"
              type="button"
              onClick={() => window.location.reload()}
            >
              重新加载
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
