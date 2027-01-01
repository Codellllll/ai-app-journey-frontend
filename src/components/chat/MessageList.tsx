"use client";

import { useEffect, useRef } from "react";
import { MessageSquareText } from "lucide-react";
import { useStickToBottomContext } from "use-stick-to-bottom";

import type { ChatMessage } from "@/api/chat-types";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { MessageItem } from "@/components/chat/MessageItem";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const QUICK_PROMPTS = [
  "账号被封怎么申诉？",
  "账号被原主找回怎么办？",
  "交易订单纠纷怎么处理？",
] as const;

const STREAMING_MESSAGE_ID = "streaming";

interface OwnMessageScrollSyncProps {
  readonly ownMessageId: string | null;
}

/**
 * 流式回答期间由 use-stick-to-bottom 负责「只有贴底才跟随」，用户上滚后不会被拉回；
 * 但用户自己发一条新消息时（即使之前上滚过）需要跳回底部，这里补上这一步。
 */
function OwnMessageScrollSync({ ownMessageId }: OwnMessageScrollSyncProps) {
  const { scrollToBottom } = useStickToBottomContext();
  const lastSeenIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!ownMessageId || ownMessageId === lastSeenIdRef.current) {
      return;
    }
    lastSeenIdRef.current = ownMessageId;
    void scrollToBottom();
  }, [ownMessageId, scrollToBottom]);

  return null;
}

interface MessageListProps {
  readonly messages: ChatMessage[];
  readonly streamingContent: string | null;
  readonly isLoading: boolean;
  readonly canAsk: boolean;
  readonly onQuickAsk: (prompt: string) => void;
}

export function MessageList({
  messages,
  streamingContent,
  isLoading,
  canAsk,
  onQuickAsk,
}: MessageListProps) {
  const lastMessage = messages[messages.length - 1];
  const ownMessageId = lastMessage?.role === "user" ? lastMessage.id : null;
  const isEmpty = !isLoading && messages.length === 0 && streamingContent === null;

  return (
    <Conversation className="min-h-0">
      <OwnMessageScrollSync ownMessageId={ownMessageId} />
      {/* scroll-fade-y 是 shadcn 自带工具类：CSS 滚动驱动动画，视口上下还有内容时对应边缘渐隐 */}
      <ConversationContent
        className="gap-6 px-4 py-4 sm:px-6"
        scrollClassName="scroll-fade-y [--scroll-fade-size:2rem]"
      >
        {isLoading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-14 w-2/3 self-end" />
            <Skeleton className="h-24 w-3/4" />
            <Skeleton className="h-12 w-1/2 self-end" />
          </div>
        ) : null}

        {isEmpty ? (
          <ConversationEmptyState>
            <span className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
              <MessageSquareText className="size-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-foreground">还没有消息</h3>
              <p className="text-sm text-muted-foreground">
                可以直接点下面这些问题，或输入具体的账号问题。
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {QUICK_PROMPTS.map((prompt) => (
                <Button
                  key={prompt}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!canAsk}
                  onClick={() => onQuickAsk(prompt)}
                >
                  {prompt}
                </Button>
              ))}
            </div>
          </ConversationEmptyState>
        ) : null}

        {!isLoading && !isEmpty ? (
          <div className="flex flex-col gap-6">
            {messages.map((message) => (
              <MessageItem key={message.id} message={message} />
            ))}
            {streamingContent !== null ? (
              <MessageItem
                message={{
                  id: STREAMING_MESSAGE_ID,
                  sessionId: "",
                  role: "assistant",
                  content: streamingContent,
                  createdAt: "",
                }}
                isStreaming
              />
            ) : null}
          </div>
        ) : null}
      </ConversationContent>
      <ConversationScrollButton aria-label="回到底部" />
    </Conversation>
  );
}
