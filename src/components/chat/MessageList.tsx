"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { Loader2, MessageSquareText } from "lucide-react";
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
/** 滚动到距顶部多少像素内就请求更早一页（对应后端游标分页的 before） */
const LOAD_OLDER_THRESHOLD_PX = 48;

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

interface OlderMessagesControllerProps {
  readonly messages: ChatMessage[];
  readonly hasOlder: boolean;
  readonly isLoadingOlder: boolean;
  readonly onLoadOlder: () => void;
}

/**
 * 消息列表顶部滚动加载（游标分页）与滚动锚定：
 * - 滚到距顶 LOAD_OLDER_THRESHOLD_PX 内且还有更早消息时触发 onLoadOlder；
 * - 更早一页拼到最前面后，用「新增高度」补偿 scrollTop，让视口停在原来那条消息上。
 * 流式回答在数组尾部追加，不影响这里（首条 id 不变就不补偿）。
 */
function OlderMessagesController({
  messages,
  hasOlder,
  isLoadingOlder,
  onLoadOlder,
}: OlderMessagesControllerProps) {
  const { scrollRef } = useStickToBottomContext();
  const liveRef = useRef({ hasOlder, isLoadingOlder, onLoadOlder });
  const anchorRef = useRef<{ height: number; top: number } | null>(null);
  const prevRef = useRef({ count: messages.length, firstId: messages[0]?.id ?? null });
  // 切会话后先由 use-stick-to-bottom 把视口滚到底部（scrollTop 从 0 开始涨），
  // 这期间不能把「scrollTop 很小」当成用户上滚到顶，否则会一进来就把更早的页全拉完。
  const armedRef = useRef(false);

  useEffect(() => {
    liveRef.current = { hasOlder, isLoadingOlder, onLoadOlder };
  }, [hasOlder, isLoadingOlder, onLoadOlder]);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) {
      return;
    }
    const handleScroll = () => {
      if (!armedRef.current) {
        if (scroller.scrollTop > LOAD_OLDER_THRESHOLD_PX) {
          armedRef.current = true;
        }
        return;
      }
      const live = liveRef.current;
      if (!live.hasOlder || live.isLoadingOlder) {
        return;
      }
      if (scroller.scrollTop <= LOAD_OLDER_THRESHOLD_PX) {
        anchorRef.current = { height: scroller.scrollHeight, top: scroller.scrollTop };
        live.onLoadOlder();
      }
    };
    scroller.addEventListener("scroll", handleScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", handleScroll);
  }, [scrollRef]);

  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    const prev = prevRef.current;
    const nextFirstId = messages[0]?.id ?? null;
    const anchor = anchorRef.current;
    const prepended = prev.firstId !== null && nextFirstId !== null && nextFirstId !== prev.firstId;
    if (scroller && anchor && prepended && messages.length > prev.count) {
      scroller.scrollTop = scroller.scrollHeight - anchor.height + anchor.top;
      anchorRef.current = null;
    }
    prevRef.current = { count: messages.length, firstId: nextFirstId };
  }, [messages, scrollRef]);

  return null;
}

interface MessageListProps {
  readonly messages: ChatMessage[];
  readonly streamingContent: string | null;
  readonly isLoading: boolean;
  readonly canAsk: boolean;
  readonly onQuickAsk: (prompt: string) => void;
  /** 已发出提问、但模型还没吐出第一个字（显示加载态） */
  readonly isAwaitingReply: boolean;
  /** 还有更早的历史消息（后端游标分页 hasMore） */
  readonly hasOlder: boolean;
  readonly isLoadingOlder: boolean;
  readonly onLoadOlder: () => void;
}

export function MessageList({
  messages,
  streamingContent,
  isLoading,
  canAsk,
  onQuickAsk,
  isAwaitingReply,
  hasOlder,
  isLoadingOlder,
  onLoadOlder,
}: MessageListProps) {
  const lastMessage = messages[messages.length - 1];
  const ownMessageId = lastMessage?.role === "user" ? lastMessage.id : null;
  const isEmpty = !isLoading && messages.length === 0 && streamingContent === null;

  return (
    <Conversation className="min-h-0">
      <OwnMessageScrollSync ownMessageId={ownMessageId} />
      <OlderMessagesController
        messages={messages}
        hasOlder={hasOlder}
        isLoadingOlder={isLoadingOlder}
        onLoadOlder={onLoadOlder}
      />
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
            {hasOlder ? (
              <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                {isLoadingOlder ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    正在加载更早的消息…
                  </>
                ) : (
                  "上滑加载更早的消息"
                )}
              </p>
            ) : null}
            {messages.map((message) => (
              <MessageItem key={message.id} message={message} />
            ))}
            {isAwaitingReply ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2 text-sm text-muted-foreground"
              >
                <span className="flex items-center gap-1" aria-hidden="true">
                  <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/70 [animation-delay:-0.3s]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/70 [animation-delay:-0.15s]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/70" />
                </span>
                正在思考…
              </div>
            ) : null}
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
