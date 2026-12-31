"use client";

import { useId, useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CHECKLIST_TASKS } from "@/lib/workbench";

export function ReadinessChecklist() {
  const baseId = useId();
  const headingId = `${baseId}-heading`;
  const [doneIds, setDoneIds] = useState<ReadonlySet<string>>(
    () => new Set(CHECKLIST_TASKS.filter((task) => task.done).map((task) => task.id)),
  );

  const totalCount = CHECKLIST_TASKS.length;
  const doneCount = doneIds.size;
  const percent = totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100);

  const handleToggle = (taskId: string) => {
    setDoneIds((current) => {
      const next = new Set(current);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  };

  return (
    <Card aria-labelledby={headingId} className="gap-0">
      <CardHeader className="border-b border-border [.border-b]:pb-4">
        <div className="flex items-baseline justify-between gap-4">
          <CardTitle>
            <h2 id={headingId} className="font-serif text-xl">
              接入清单
            </h2>
          </CardTitle>
          <p className="text-sm text-muted-foreground tabular-nums">
            {doneCount} / {totalCount}
          </p>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 pt-4">
        <div
          role="progressbar"
          aria-label="接入完成度"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] ease-standard"
            style={{ width: `${percent}%` }}
          />
        </div>
        <ul className="flex flex-col divide-y divide-border">
          {CHECKLIST_TASKS.map((task) => {
            const inputId = `${baseId}-${task.id}`;
            const isDone = doneIds.has(task.id);
            return (
              <li key={task.id} className="flex items-start gap-3 py-3">
                <input
                  id={inputId}
                  type="checkbox"
                  checked={isDone}
                  onChange={() => handleToggle(task.id)}
                  className="mt-1 size-4 shrink-0 accent-primary"
                />
                <label
                  htmlFor={inputId}
                  className={
                    isDone
                      ? "text-[15px] leading-6 text-muted-foreground line-through decoration-border"
                      : "text-[15px] leading-6 text-foreground"
                  }
                >
                  {task.label}
                </label>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
