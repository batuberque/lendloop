"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { Button } from "./ui/button";

let running: ViewTransition | undefined;

/** Colors the bar of the browser. The two tags of the layout follow the system, and the first tag that matches wins. */
function colorBrowserBar(theme: "light" | "dark" | undefined) {
  document.getElementById("theme-color")?.remove();
  const chosen = document
    .querySelector(`meta[name="theme-color"][media*="${theme}"]`)
    ?.cloneNode() as HTMLMetaElement | undefined;
  if (!chosen) return;
  chosen.id = "theme-color";
  chosen.removeAttribute("media");
  document.head.prepend(chosen);
}

/** Changes between light and dark. A choice that equals the system setting is not stored, so the page follows the system again. */
function switchTheme() {
  const { dataset } = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
  const theme = (dataset.theme ?? system) === "dark" ? "light" : "dark";
  if (theme === system) delete dataset.theme;
  else dataset.theme = theme;
  colorBrowserBar(theme === system ? undefined : theme);
  try {
    if (theme === system) localStorage.removeItem("theme");
    else localStorage.setItem("theme", theme);
  } catch {
    // Storage is blocked. The choice lasts until the page is loaded again.
  }
}

/** The new theme grows out of the button. */
function revealTheme(button: HTMLElement) {
  const root = document.documentElement;
  if (
    !document.startViewTransition ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    // Without the transitions of the single parts, which would change at different speeds.
    root.dataset.themeChange = "";
    switchTheme();
    requestAnimationFrame(() =>
      requestAnimationFrame(() => delete root.dataset.themeChange),
    );
    return;
  }
  const { x, y, width, height } = button.getBoundingClientRect();
  root.style.setProperty("--reveal-x", `${x + width / 2}px`);
  root.style.setProperty("--reveal-y", `${y + height / 2}px`);
  root.dataset.themeChange = "";
  const transition = (running = document.startViewTransition(switchTheme));
  // Rejects when a second click comes first. That is fine.
  transition.ready.catch(() => {});
  transition.finished.finally(() => {
    if (running === transition) delete root.dataset.themeChange;
  });
}

export function ThemeToggle() {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Switch between light and dark theme"
      onClick={(event) => revealTheme(event.currentTarget)}
    >
      {/* CSS picks the icon, because the server does not know the theme. */}
      <SunIcon className="dark:hidden" />
      <MoonIcon className="hidden dark:block" />
    </Button>
  );
}
