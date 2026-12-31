import { CAPABILITIES } from "@/lib/workbench";

import { StatusBadge } from "../ui/StatusBadge";

export function CapabilityBoard() {
  return (
    <section aria-labelledby="capability-heading" className="flex flex-col gap-6">
      <header className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
        <h2 id="capability-heading" className="font-serif text-2xl text-ink">
          能力路线
        </h2>
        <p className="font-mono text-sm text-ink-muted">P0 → P2</p>
      </header>
      <ol className="flex flex-col gap-5">
        {CAPABILITIES.map((capability, index) => (
          <li key={capability.id} className="grid grid-cols-8 gap-x-3 gap-y-1">
            <span
              aria-hidden="true"
              className="pt-0.5 font-mono text-sm text-ink-muted tabular-nums"
            >
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="col-span-7 flex flex-wrap items-center gap-x-3 gap-y-1">
              <h3 className="text-base font-medium text-ink">{capability.title}</h3>
              <StatusBadge status={capability.status} />
              <span className="font-mono text-xs text-ink-muted">{capability.phase}</span>
            </div>
            <p className="col-span-7 col-start-2 text-sm leading-6 text-ink-muted">
              {capability.detail}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
