"use client";

import { MessageSquareText } from "lucide-react";

import { Composer } from "@/components/chat/Composer";
import { MessageList } from "@/components/chat/MessageList";
import { SessionList } from "@/components/chat/SessionList";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { useChat } from "@/hooks/use-chat";

export function ChatPanel() {
  const chat = useChat();
  const canAsk = Boolean(chat.activeSessionId) && !chat.isLoading;

  return (
    <div className="mx-auto flex h-dvh w-full max-w-6xl flex-col px-4 sm:px-6">
      <SiteHeader />
      <main className="flex min-h-0 flex-1 gap-6 pb-6">
        <aside className="hidden w-60 shrink-0 md:flex md:flex-col">
          <SessionList
            variant="sidebar"
            sessions={chat.sessions}
            activeSessionId={chat.activeSessionId}
            onSelect={chat.selectSession}
            onCreate={chat.startNewSession}
          />
        </aside>

        <section
          aria-label="客服问答"
          className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card"
        >
          <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <MessageSquareText
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <h1 className="truncate font-serif text-base text-card-foreground">
                {chat.activeSession?.title ?? "客服问答"}
              </h1>
            </div>
            <p className="shrink-0 text-xs text-muted-foreground tabular-nums">
              会话累计 {chat.activeSession?.totalTokens ?? 0} tokens
            </p>
          </header>

          <div className="border-b border-border px-4 py-2 md:hidden">
            <SessionList
              variant="chips"
              sessions={chat.sessions}
              activeSessionId={chat.activeSessionId}
              onSelect={chat.selectSession}
              onCreate={chat.startNewSession}
            />
          </div>

          <MessageList
            key={chat.activeSessionId ?? "no-session"}
            messages={chat.messages}
            streamingContent={chat.streamingContent}
            isLoading={chat.isLoading}
            canAsk={canAsk}
            onQuickAsk={chat.sendMessage}
          />

          {chat.error ? (
            <p role="alert" className="px-4 pb-2 text-sm text-destructive sm:px-6">
              {chat.error}
            </p>
          ) : null}

          <Composer
            onSend={chat.sendMessage}
            onStop={chat.stopStreaming}
            isStreaming={chat.isStreaming}
            disabled={!canAsk}
            streamingTokens={chat.streamingTokens}
          />
        </section>
      </main>
    </div>
  );
}
