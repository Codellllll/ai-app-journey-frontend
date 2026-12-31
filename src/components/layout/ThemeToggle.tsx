"use client";

import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import { applyTheme, getCurrentTheme, THEME_STORAGE_KEY } from "@/lib/theme";

export function ThemeToggle() {
  const handleToggle = () => {
    const nextTheme = getCurrentTheme() === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // 隐私模式下写不进 localStorage 时只在本次会话生效
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label="切换深浅色主题"
      onClick={handleToggle}
    >
      {/* 图标显隐交给 CSS，服务端无需知道当前主题，避免水合不一致 */}
      <Sun className="hidden dark:block" aria-hidden="true" />
      <Moon className="block dark:hidden" aria-hidden="true" />
    </Button>
  );
}
