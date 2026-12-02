import type { ComponentPropsWithoutRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { preloadPage } from "../lib/pageData";

/** HTTP(S) URLs open a new tab; relative site pages continue through the router. */
export default function SiteLink({
  href = "",
  onPointerEnter,
  onFocus,
  onTouchStart,
  ...props
}: ComponentPropsWithoutRef<"a">) {
  const location = useLocation();
  if (/^https?:\/\//i.test(href.trim())) {
    const rel = Array.from(
      new Set([
        ...(props.rel
          ?.split(/\s+/)
          .filter((token) => token && token.toLowerCase() !== "opener") || []),
        "noopener",
        "noreferrer",
      ]),
    ).join(" ");
    return (
      <a
        {...props}
        href={href}
        target="_blank"
        rel={rel}
        onPointerEnter={onPointerEnter}
        onFocus={onFocus}
        onTouchStart={onTouchStart}
      />
    );
  }
  let url: URL;
  try {
    url = new URL(href, window.location.href);
  } catch {
    return (
      <a
        {...props}
        href={href}
        onPointerEnter={onPointerEnter}
        onFocus={onFocus}
        onTouchStart={onTouchStart}
      />
    );
  }
  const internal =
    url.origin === window.location.origin &&
    /^(?:\/|\/(?:about|error)\/?|\/blog(?:\/[^/]+)?\/?)$/.test(url.pathname) &&
    (props.download === undefined || props.download === false);
  if (!internal)
    return (
      <a
        {...props}
        href={href}
        onPointerEnter={onPointerEnter}
        onFocus={onFocus}
        onTouchStart={onTouchStart}
      />
    );
  const changingPage = url.pathname !== location.pathname;
  return (
    <Link
      {...props}
      data-site-link
      to={`${url.pathname}${url.search}${url.hash}`}
      viewTransition={
        changingPage &&
        typeof document.startViewTransition === "function" &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      }
      onPointerEnter={(event) => {
        if (changingPage) preloadPage(url.pathname);
        onPointerEnter?.(event);
      }}
      onFocus={(event) => {
        if (changingPage) preloadPage(url.pathname);
        onFocus?.(event);
      }}
      onTouchStart={(event) => {
        if (changingPage) preloadPage(url.pathname);
        onTouchStart?.(event);
      }}
    />
  );
}
