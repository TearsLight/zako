import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigation } from "react-router-dom";
import { ArrowUp, Asterisk, Moon, Sun } from "lucide-react";
import useMotion from "../hooks/useMotion";
import useTheme from "../hooks/useTheme";
import SiteLink from "./SiteLink";
import SiteFooter from "./SiteFooter";
import AmbientEffects from "./AmbientEffects";

export default function Layout() {
  const location = useLocation();
  const navigation = useNavigation();
  const initialLocation = useRef(location.key);
  const path = location.pathname.replace(/\/$/, "") || "/";
  const page =
    path === "/"
      ? "home"
      : path === "/blog-admin"
        ? "admin"
      : path === "/about"
        ? "about"
        : path === "/blog"
          ? "blog"
          : /^\/blog\/[^/]+$/.test(path)
            ? "article"
            : "error";
  useMotion();
  const { theme, toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [inJournal, setInJournal] = useState(false);
  useEffect(() => {
    let frame = 0;
    const scroll = () => {
      frame = 0;
      setScrolled(window.scrollY > 50);
      const journal = document.getElementById("journal");
      setInJournal(
        !!journal && journal.getBoundingClientRect().top < innerHeight * 0.45,
      );
      document.documentElement.style.setProperty(
        "--hero-progress",
        String(
          Math.min(
            Math.max(
              scrollY /
                (document.querySelector<HTMLElement>(".garden-hero")
                  ?.offsetHeight || innerHeight),
              0,
            ),
            1,
          ),
        ),
      );
      const distance = document.documentElement.scrollHeight - innerHeight;
      document.documentElement.style.setProperty(
        "--reading-progress",
        String(distance > 0 ? Math.min(Math.max(scrollY / distance, 0), 1) : 0),
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(scroll);
    };
    scroll();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [location.pathname]);
  const active =
    page === "home"
      ? inJournal
        ? "journal"
        : "home"
      : page === "error" || page === "admin"
        ? ""
        : page === "about"
          ? "about"
          : "journal";
  return (
    <div
      id="top"
      className={`site-layout page-${page}${inJournal ? " in-journal" : ""}`}
    >
      <SiteLink className="skip-link" href="#main">
        跳转到正文
      </SiteLink>
      {page !== "article" && (
        <header className="site-header">
          <SiteLink
            className="site-brand"
            href="/"
            aria-label="CherryLanterns 首页"
          >
            <span className="brand-flower" aria-hidden="true">
              <Asterisk size={30} strokeWidth={1.25} />
            </span>
          </SiteLink>
          <nav className="main-nav" aria-label="主导航">
            {[
              { id: "home", label: "首页", href: "/" },
              { id: "journal", label: "博客", href: "/blog" },
              { id: "about", label: "关于", href: "/about" },
            ].map((item) => (
              <SiteLink
                key={item.id}
                href={item.href}
                className={active === item.id ? "active" : ""}
                aria-current={active === item.id ? "page" : undefined}
              >
                {item.label}
              </SiteLink>
            ))}
          </nav>
          <button
            className="theme-toggle"
            type="button"
            role="switch"
            aria-checked={theme === "dark"}
            aria-label="夜间模式"
            onClick={toggleTheme}
            title={theme === "dark" ? "切换至日间模式" : "切换至夜间模式"}
          >
            <Sun size={16} aria-hidden="true" />
            <Moon size={15} aria-hidden="true" />
            <span className="theme-toggle-thumb" aria-hidden="true" />
          </button>
        </header>
      )}
      {page === "blog" && (
        <div className="reading-progress" aria-hidden="true" />
      )}
      <main id="main" aria-busy={navigation.state !== "idle"}>
        <div
          className={`route-view ${location.key !== initialLocation.current ? "is-route-navigation" : ""}`}
          key={location.pathname}
        >
          <Outlet />
        </div>
      </main>
      {page !== "admin" && <SiteFooter />}
      <AmbientEffects />
      {scrolled && (
        <SiteLink
          className="back-top icon-button"
          href="#top"
          aria-label="回到顶部"
        >
          <ArrowUp size={19} aria-hidden="true" />
        </SiteLink>
      )}
    </div>
  );
}
