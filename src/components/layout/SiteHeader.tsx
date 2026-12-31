import Link from "next/link";

import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Button } from "@/components/ui/button";
import { REPO_LINKS } from "@/lib/workbench";

export function SiteHeader() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-6">
      <Link href="/" className="group flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-lg bg-primary font-serif text-sm text-primary-foreground"
        >
          答
        </span>
        <span className="font-serif text-lg text-foreground transition-colors group-hover:text-primary">
          游戏账号客服 RAG
        </span>
      </Link>
      <nav aria-label="仓库链接" className="flex items-center gap-1">
        <Button variant="ghost" size="sm" asChild>
          <a href={REPO_LINKS.frontend} target="_blank" rel="noreferrer">
            前端仓库
          </a>
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <a href={REPO_LINKS.backend} target="_blank" rel="noreferrer">
            后端仓库
          </a>
        </Button>
        <ThemeToggle />
      </nav>
    </header>
  );
}
