import { useLayoutEffect, useRef } from "react";
import {
  useLocation,
  useNavigation,
  useNavigationType,
} from "react-router-dom";
import Lenis from "lenis";

function articleAnchorOffset(target: HTMLElement) {
  if (!target.closest(".article-reading-grid")) return 0;
  return -(
    Number.parseFloat(
      getComputedStyle(target).getPropertyValue("--article-anchor-offset"),
    ) || 120
  );
}

export default function useMotion() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const navigation = useNavigation();
  const holdingPosition = useRef(false);
  const lenis = useRef<Lenis | null>(null);
  const activeKey = useRef(location.key);
  const previous = useRef<typeof location | null>(null);
  const positions = useRef(new Map<string, number>());
  const pendingHash = useRef("");

  useLayoutEffect(() => {
    const browserRestoration = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const motion = new Lenis({
      autoRaf: true,
      lerp: 0.085,
      smoothWheel: !preference.matches,
      anchors: false,
    });
    lenis.current = motion;
    const observed = new WeakSet<Element>();
    const reveal = new IntersectionObserver(
      (entries) =>
        entries
          .filter((entry) => entry.isIntersecting)
          .forEach((entry, index) => {
            (entry.target as HTMLElement).style.setProperty(
              "--reveal-delay",
              `${Math.min(index, 5) * 55}ms`,
            );
            entry.target.classList.add("is-visible");
            reveal.unobserve(entry.target);
          }),
      { threshold: 0.08 },
    );
    const observe = () => {
      document.querySelectorAll("[data-reveal]").forEach((element) => {
        if (preference.matches) {
          element.classList.add("is-visible");
          return;
        }
        if (!observed.has(element)) {
          observed.add(element);
          reveal.observe(element);
        }
      });
      if (pendingHash.current) {
        try {
          const target = document.getElementById(
            decodeURIComponent(pendingHash.current.slice(1)),
          );
          if (target) {
            pendingHash.current = "";
            motion.resize();
            motion.scrollTo(target, {
              immediate: true,
              offset: articleAnchorOffset(target),
            });
          }
        } catch {
          pendingHash.current = "";
        }
      }
    };
    observe();
    document.documentElement.classList.add("motion-ready");
    const updatePreference = () => {
      motion.options.smoothWheel = !preference.matches;
      if (preference.matches) {
        motion.scrollTo(window.scrollY, { immediate: true, force: true });
        observe();
      }
    };
    preference.addEventListener("change", updatePreference);
    const mutations = new MutationObserver(observe);
    mutations.observe(document.getElementById("root")!, {
      childList: true,
      subtree: true,
    });
    const record = () => {
      if (holdingPosition.current) return;
      positions.current.set(activeKey.current, window.scrollY);
      if (positions.current.size > 100)
        positions.current.delete(positions.current.keys().next().value!);
    };
    const hold = () => {
      if (!holdingPosition.current)
        positions.current.set(activeKey.current, window.scrollY);
      holdingPosition.current = true;
    };
    const beforeLink = (event: MouseEvent) => {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor = (event.target as Element).closest<HTMLAnchorElement>(
        "a[data-site-link]",
      );
      if (
        anchor &&
        (!anchor.target || anchor.target === "_self") &&
        new URL(anchor.href).pathname !== window.location.pathname
      )
        hold();
    };
    document.addEventListener("click", beforeLink, true);
    window.addEventListener("popstate", hold);
    window.addEventListener("scroll", record, { passive: true });
    document.documentElement.classList.toggle(
      "has-view-transitions",
      typeof document.startViewTransition === "function",
    );
    return () => {
      history.scrollRestoration = browserRestoration;
      motion.destroy();
      lenis.current = null;
      reveal.disconnect();
      mutations.disconnect();
      preference.removeEventListener("change", updatePreference);
      document.documentElement.classList.remove("motion-ready");
      window.removeEventListener("scroll", record);
      document.removeEventListener("click", beforeLink, true);
      window.removeEventListener("popstate", hold);
    };
  }, []);

  // Layout changes may clamp the old document before the next route commits.
  // Preserve the last position while loaders and the transition are in flight.
  useLayoutEffect(() => {
    if (navigation.state !== "idle" && !holdingPosition.current)
      positions.current.set(activeKey.current, window.scrollY);
    holdingPosition.current = navigation.state !== "idle";
  }, [navigation.state]);

  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = location;
    activeKey.current = location.key;
    pendingHash.current = "";
    const motion = lenis.current;
    if (!motion) return;
    motion.resize();
    const samePage =
      old?.pathname === location.pathname && old?.search === location.search;
    const saved =
      navigationType === "POP"
        ? positions.current.get(location.key)
        : undefined;
    let target: HTMLElement | null = null;
    try {
      if (location.hash)
        target = document.getElementById(
          decodeURIComponent(location.hash.slice(1)),
        );
    } catch {
      /* Ignore malformed fragments. */
    }
    if (saved === undefined && location.hash && !target)
      pendingHash.current = location.hash;
    const destination = saved ?? (target?.id === "top" ? 0 : target) ?? 0;
    const focus = () => {
      const heading =
        target && /^H[1-6]$/.test(target.tagName)
          ? target
          : target?.querySelector<HTMLElement>("h1,h2") ||
            (!samePage ? document.querySelector<HTMLElement>("main h1") : null);
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    };
    motion.scrollTo(destination, {
      offset:
        typeof destination === "number" ? 0 : articleAnchorOffset(destination),
      immediate:
        !samePage ||
        navigationType === "POP" ||
        matchMedia("(prefers-reduced-motion: reduce)").matches,
      duration: 1.1,
      force: true,
      onComplete: focus,
    });
    holdingPosition.current = false;
  }, [location, navigationType]);
}
