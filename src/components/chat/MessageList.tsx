"use client";

import { useEffect, useRef } from "react";

import type { ChatMessage } from "@/api/chat-types";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { MessageItem } from "./MessageItem";

const QUICK_PROMPTS = [
  "账号被封怎么申诉？",
  "账号被原主找回怎么办？",
  "交易订单纠纷怎么处理？",
] as const;

const STREAMING_MESSAGE_ID = "streaming";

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
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = scrollRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages.length, streamingContent]);

  return (
    <div
      ref={scrollRef}
      className="flex-1 overflow-y-auto px-4 py-4 sm:px-6"
      aria-live="polite"
      aria-busy={isLoading || streamingContent !== null}
    >
      {isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-14 w-2/3 self-end" />
          <Skeleton className="h-24 w-3/4" />
          <Skeleton className="h-12 w-1/2 self-end" />
        </div>
      ) : null}

      {!isLoading && messages.length === 0 && streamingContent === null ? (
        <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
          <p className="text-sm text-muted-foreground">
            还没有消息。可以直接问下面这些，或输入具体账号问题。
          </p>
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
        </div>
      ) : null}

      {!isLoading ? (
        <ul className="flex flex-col gap-3">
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
        </ul>
      ) : null}
    </div>
  );
}
