import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CAPABILITIES } from "@/lib/workbench";

import { StatusBadge } from "../ui/StatusBadge";

export function CapabilityBoard() {
  return (
    <Card aria-labelledby="capability-heading" className="gap-0">
      <CardHeader className="border-b border-border [.border-b]:pb-4">
        <div className="flex items-baseline justify-between gap-4">
          <CardTitle>
            <h2 id="capability-heading" className="font-serif text-xl">
              能力路线
            </h2>
          </CardTitle>
          <p className="font-mono text-sm text-muted-foreground">P0 → P2</p>
        </div>
      </CardHeader>
      <CardContent className="pt-4">
        <ol className="flex flex-col gap-5">
          {CAPABILITIES.map((capability, index) => (
            <li key={capability.id} className="grid grid-cols-8 gap-x-3 gap-y-1">
              <span
                aria-hidden="true"
                className="pt-0.5 font-mono text-sm text-muted-foreground tabular-nums"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="col-span-7 flex flex-wrap items-center gap-x-3 gap-y-1">
                <h3 className="text-base font-medium text-foreground">{capability.title}</h3>
                <StatusBadge status={capability.status} />
                <span className="font-mono text-xs text-muted-foreground">{capability.phase}</span>
              </div>
              <p className="col-span-7 col-start-2 text-sm leading-6 text-muted-foreground">
                {capability.detail}
              </p>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
