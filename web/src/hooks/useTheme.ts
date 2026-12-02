import { useEffect, useState } from "react";

type Theme = "light" | "dark";
const storageKey = "cherry-theme";

function readTheme(): Theme {
  try {
    return localStorage.getItem(storageKey) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export default function useTheme() {
  const [theme, setTheme] = useState<Theme>(readTheme);

  useEffect(() => {
    const apply = (next: Theme) => {
      document.documentElement.dataset.theme = next;
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", next === "dark" ? "#13171a" : "#ffffff");
      setTheme(next);
    };
    const syncTabs = (event: StorageEvent) => {
      if (event.key !== storageKey && event.key !== null) return;
      apply(readTheme());
    };
    apply(readTheme());
    window.addEventListener("storage", syncTabs);
    return () => {
      window.removeEventListener("storage", syncTabs);
    };
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", next === "dark" ? "#13171a" : "#ffffff");
    setTheme(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      /* Session-only theme. */
    }
  };

  return { theme, toggleTheme };
}
