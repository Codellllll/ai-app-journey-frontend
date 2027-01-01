"use client";

import { useState } from "react";
import { Loader2, MoreHorizontal, Plus } from "lucide-react";
import { cn } from "cn";

import type { ChatSession } from "@/api/chat-types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { MarqueeText } from "./MarqueeText";

interface SessionListProps {
  readonly sessions: ChatSession[];
  readonly activeSessionId: string | null;
  readonly onSelect: (sessionId: string) => void;
  readonly onCreate: () => void;
  readonly variant: "sidebar" | "chips";
  /** 列表分页（后端 offset 分页，每页 20 条） */
  readonly hasMore?: boolean;
  readonly isLoadingMore?: boolean;
  readonly onLoadMore?: () => void;
  readonly onRename?: (session: ChatSession) => void;
  readonly onDelete?: (session: ChatSession) => void;
}

export function SessionList({
  sessions,
  activeSessionId,
  onSelect,
  onCreate,
  variant,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
  onRename,
  onDelete,
}: SessionListProps) {
  // 鼠标悬停的整行（标题轮播按整行悬停触发，不要求指针落在文字上）
  const [hoveredSessionId, setHoveredSessionId] = useState<string | null>(null);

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
        {sessions.length === 0 ? (
          <p className="px-3 py-2 text-xs text-muted-foreground">还没有历史会话</p>
        ) : null}
        {sessions.map((session) => {
          const isActive = session.id === activeSessionId;
          // 空白的新会话（0 条消息）没有可重命名/删除的意义，不显示操作菜单
          const showMenu = session.messageCount > 0;
          return (
            <div
              key={session.id}
              className="group relative rounded-lg text-foreground"
              onPointerEnter={() => setHoveredSessionId(session.id)}
              onPointerLeave={() =>
                setHoveredSessionId((prev) => (prev === session.id ? null : prev))
              }
            >
              {/* 背景显隐都用 opacity 过渡：选中常亮、悬停/聚焦/按下淡入，比直接切 background-color 更顺滑 */}
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-0 rounded-lg bg-foreground/[0.08] transition-opacity duration-150 ease-standard",
                  isActive ? "opacity-100" : "opacity-0",
                )}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-lg bg-foreground/[0.06] opacity-0 transition-opacity duration-150 ease-standard"
              />
              <button
                type="button"
                onClick={() => onSelect(session.id)}
                aria-current={isActive ? "true" : undefined}
                className={cn(
                  "relative flex w-full min-w-0 cursor-pointer flex-col gap-0.5 rounded-lg px-3 py-2 text-left",
                  showMenu && "pr-8",
                  isActive && "font-medium",
                )}
              >
                <MarqueeText
                  text={session.title}
                  className="text-sm"
                  isActive={hoveredSessionId === session.id}
                />
                <span className="text-xs text-muted-foreground tabular-nums">
                  {session.messageCount} 条消息 · {session.totalTokens} tokens
                </span>
              </button>
              {showMenu ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`会话操作：${session.title}`}
                      className={cn(
                        "group/trigger absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer text-muted-foreground transition-opacity hover:bg-transparent hover:text-foreground dark:hover:bg-transparent",
                        isActive
                          ? "opacity-80 hover:opacity-100"
                          : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100",
                      )}
                    >
                      {/* 「…」自己的背景显隐：悬停 / 键盘聚焦 / 菜单打开时淡入 */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-md bg-foreground/10 opacity-0 transition-opacity duration-150 ease-standard group-hover/trigger:opacity-100 group-focus-visible/trigger:opacity-100 group-data-[state=open]/trigger:opacity-100"
                      />
                      <MoreHorizontal aria-hidden="true" className="relative" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-32">
                    <DropdownMenuItem onSelect={() => onRename?.(session)}>重命名</DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onSelect={() => onDelete?.(session)}>
                      删除
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>
          );
        })}
        {hasMore && onLoadMore ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-1 text-muted-foreground"
            disabled={isLoadingMore}
            onClick={onLoadMore}
          >
            {isLoadingMore ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {isLoadingMore ? "加载中…" : "加载更多会话"}
          </Button>
        ) : null}
      </nav>
    </div>
  );
}
