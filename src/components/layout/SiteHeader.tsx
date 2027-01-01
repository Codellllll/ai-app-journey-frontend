import Link from "next/link";

import { AuthActions } from "@/components/auth/AuthActions";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Button } from "@/components/ui/button";
import { REPO_LINKS } from "@/lib/workbench";

export function SiteHeader() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-6">
      <Link href="/" className="group flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="grid size-7 place-items-center rounded-md bg-foreground font-mono text-xs text-background"
        >
          答
        </span>
        <span className="text-sm font-semibold tracking-tight text-foreground transition-colors group-hover:text-primary">
          游戏账号客服 RAG
        </span>
      </Link>
      <nav aria-label="账号与仓库" className="flex items-center gap-1">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/knowledge">知识库</Link>
        </Button>
        <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
          <a href={REPO_LINKS.frontend} target="_blank" rel="noreferrer">
            前端仓库
          </a>
        </Button>
        <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
          <a href={REPO_LINKS.backend} target="_blank" rel="noreferrer">
            后端仓库
          </a>
        </Button>
        <ThemeToggle />
        <AuthActions />
      </nav>
    </header>
  );
}
