"use client";

import { useState } from "react";
import { BarChart3, MessageSquareText } from "lucide-react";

import { NEW_SESSION_TITLE, type ChatSession } from "@/api/chat-types";
import { Composer } from "@/components/chat/Composer";
import { DeleteSessionDialog } from "@/components/chat/DeleteSessionDialog";
import { MessageList } from "@/components/chat/MessageList";
import { RenameSessionDialog } from "@/components/chat/RenameSessionDialog";
import { SessionList } from "@/components/chat/SessionList";
import { UsageDialog } from "@/components/chat/UsageDialog";
import { ViewerRoleSelect } from "@/components/chat/ViewerRoleSelect";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Button } from "@/components/ui/button";
import { useChat } from "@/hooks/use-chat";

export function ChatPanel() {
  const chat = useChat();
  const [renameTarget, setRenameTarget] = useState<ChatSession | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChatSession | null>(null);
  const [isUsageOpen, setIsUsageOpen] = useState(false);
  // 草稿态（没有 activeSessionId）也能直接提问：首条消息发出时才创建会话
  const canAsk = !chat.isLoading;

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
            hasMore={chat.hasMoreSessions}
            isLoadingMore={chat.isLoadingMoreSessions}
            onLoadMore={chat.loadMoreSessions}
            onRename={setRenameTarget}
            onDelete={setDeleteTarget}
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
              <h1 className="truncate font-sans text-base text-card-foreground">
                {chat.activeSession?.title ??
                  (chat.isLoadingSessions ? "加载中…" : NEW_SESSION_TITLE)}
              </h1>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <ViewerRoleSelect
                value={chat.viewerRole}
                onChange={chat.setViewerRole}
                disabled={chat.isLoadingSessions}
              />
              <p className="hidden text-xs text-muted-foreground tabular-nums sm:inline">
                会话累计 {chat.activeSession?.totalTokens ?? 0} tokens
              </p>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="查看会话用量"
                disabled={!chat.activeSessionId}
                onClick={() => setIsUsageOpen(true)}
              >
                <BarChart3 aria-hidden="true" />
              </Button>
            </div>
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
            key={chat.viewKey}
            messages={chat.messages}
            streamingContent={chat.streamingContent}
            isLoading={chat.isLoading}
            canAsk={canAsk}
            onQuickAsk={chat.sendMessage}
            isAwaitingReply={chat.isStreaming && chat.streamingContent === null}
            hasOlder={chat.hasOlder}
            isLoadingOlder={chat.isLoadingOlder}
            onLoadOlder={chat.loadOlderMessages}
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

      <RenameSessionDialog
        session={renameTarget}
        onOpenChange={(open) => {
          if (!open) {
            setRenameTarget(null);
          }
        }}
        onRename={chat.renameSession}
      />
      <DeleteSessionDialog
        session={deleteTarget}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        onDelete={chat.deleteSession}
      />
      <UsageDialog
        open={isUsageOpen}
        onOpenChange={setIsUsageOpen}
        conversationId={chat.activeSessionId}
        conversationTitle={chat.activeSession?.title}
      />
    </div>
  );
}
