import type { ChatMessage } from "@/api/chat-types";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";

interface MessageItemProps {
  readonly message: ChatMessage;
  readonly isStreaming?: boolean;
}

export function MessageItem({ message, isStreaming = false }: MessageItemProps) {
  const isUser = message.role === "user";
  return (
    <Message from={message.role} className="gap-1.5">
      <MessageContent>
        {isUser ? (
          <p className="whitespace-pre-wrap">{message.content}</p>
        ) : (
          <MessageResponse isAnimating={isStreaming} mode={isStreaming ? "streaming" : "static"}>
            {message.content}
          </MessageResponse>
        )}
        {message.usage ? (
          <p className="text-xs text-muted-foreground tabular-nums">
            输入 {message.usage.promptTokens} · 输出 {message.usage.completionTokens} · 合计{" "}
            {message.usage.totalTokens} tokens
          </p>
        ) : null}
      </MessageContent>
    </Message>
  );
}
