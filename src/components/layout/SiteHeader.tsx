import Link from "next/link";

import { REPO_LINKS } from "@/lib/journey";

const EXTERNAL_LINK_CLASS =
  "rounded-control text-sm text-ink-muted underline-offset-4 transition-colors hover:text-accent-ink hover:underline";

export function SiteHeader() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-6">
      <Link href="/" className="group flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-control bg-accent font-serif text-sm text-paper"
        >
          旅
        </span>
        <span className="font-serif text-lg text-ink transition-colors group-hover:text-accent-ink">
          AI App Journey
        </span>
      </Link>
      <nav aria-label="仓库链接" className="flex items-center gap-5">
        <a
          href={REPO_LINKS.frontend}
          target="_blank"
          rel="noreferrer"
          className={EXTERNAL_LINK_CLASS}
        >
          前端仓库
        </a>
        <a
          href={REPO_LINKS.backend}
          target="_blank"
          rel="noreferrer"
          className={EXTERNAL_LINK_CLASS}
        >
          后端仓库
        </a>
      </nav>
    </header>
  );
}
