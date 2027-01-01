"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";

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
/** 距底部多少像素以内算「贴在底部」 */
const STICK_THRESHOLD_PX = 32;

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
  const isStuckRef = useRef(true);
  const lastSeenOwnMessageIdRef = useRef<string | null>(null);
  const [isStuck, setIsStuck] = useState(true);

  const handleScroll = useCallback(() => {
    const container = scrollRef.current;
    if (!container) {
      return;
    }
    const distanceToBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    const stuck = distanceToBottom <= STICK_THRESHOLD_PX;
    isStuckRef.current = stuck;
    setIsStuck(stuck);
  }, []);

  const handleScrollToBottom = useCallback(() => {
    const container = scrollRef.current;
    if (!container) {
      return;
    }
    isStuckRef.current = true;
    setIsStuck(true);
    container.scrollTop = container.scrollHeight;
  }, []);

  // 只在用户本来就在底部（或自己刚发出一条消息）时跟随新内容滚动；
  // 用户向上滚动后不再抢滚动条，滚回底部再恢复跟随。
  // 注意：发消息时 messages 与 streamingContent("") 会同一批更新，
  // 所以用「新的用户消息 id」判断刚发出消息，而不是看 streamingContent 是否为 null。
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) {
      return;
    }
    const lastMessage = messages[messages.length - 1];
    if (lastMessage?.role === "user" && lastMessage.id !== lastSeenOwnMessageIdRef.current) {
      lastSeenOwnMessageIdRef.current = lastMessage.id;
      isStuckRef.current = true;
    }
    if (isStuckRef.current) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, streamingContent]);

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto px-4 py-4 sm:px-6"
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

      {!isStuck ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleScrollToBottom}
          className="absolute right-4 bottom-4 shadow-sm"
        >
          <ArrowDown aria-hidden="true" />
          回到底部
        </Button>
      ) : null}
    </div>
  );
}
