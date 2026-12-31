export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";

/**
 * 首屏绘制前同步 `<html class="dark">`，避免先亮后暗的主题闪动。
 * 由 root layout 内联进 `<head>` 的 script 执行，改这里要同步改 storage key。
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var d=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

export function getCurrentTheme(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle("dark", theme === "dark");
}
