"use client";

import { Plus } from "lucide-react";
import { cn } from "cn";

import type { ChatSession } from "@/api/chat-types";
import { Button } from "@/components/ui/button";

interface SessionListProps {
  readonly sessions: ChatSession[];
  readonly activeSessionId: string | null;
  readonly onSelect: (sessionId: string) => void;
  readonly onCreate: () => void;
  readonly variant: "sidebar" | "chips";
}

export function SessionList({
  sessions,
  activeSessionId,
  onSelect,
  onCreate,
  variant,
}: SessionListProps) {
  if (variant === "chips") {
    return (
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <Button type="button" variant="outline" size="xs" onClick={onCreate} className="shrink-0">
          <Plus aria-hidden="true" />
          新会话
        </Button>
        {sessions.map((session) => (
          <button
            key={session.id}
            type="button"
            onClick={() => onSelect(session.id)}
            aria-current={session.id === activeSessionId ? "true" : undefined}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-xs whitespace-nowrap transition-colors",
              session.id === activeSessionId
                ? "border-primary/40 bg-secondary text-secondary-foreground"
                : "border-border text-muted-foreground hover:bg-muted",
            )}
          >
            {session.title}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-muted-foreground">会话</h2>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onCreate}
          aria-label="新建会话"
        >
          <Plus aria-hidden="true" />
        </Button>
      </div>
      <nav aria-label="会话列表" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
        {sessions.map((session) => (
          <button
            key={session.id}
            type="button"
            onClick={() => onSelect(session.id)}
            aria-current={session.id === activeSessionId ? "true" : undefined}
            className={cn(
              "flex flex-col gap-0.5 rounded-lg px-3 py-2 text-left transition-colors",
              session.id === activeSessionId
                ? "bg-secondary text-secondary-foreground"
                : "text-foreground hover:bg-muted",
            )}
          >
            <span className="truncate text-sm">{session.title}</span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {session.messageCount} 条消息 · {session.totalTokens} tokens
            </span>
          </button>
        ))}
      </nav>
    </div>
  );
}
