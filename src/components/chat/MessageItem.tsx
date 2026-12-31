import { cn } from "cn";

import type { ChatMessage } from "@/api/chat-types";

interface MessageItemProps {
  readonly message: ChatMessage;
  readonly isStreaming?: boolean;
}

export function MessageItem({ message, isStreaming = false }: MessageItemProps) {
  const isUser = message.role === "user";
  return (
    <li className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-6 whitespace-pre-wrap sm:max-w-[75%]",
          isUser
            ? "bg-primary text-primary-foreground"
            : "border border-border bg-background text-foreground",
        )}
      >
        <span>{message.content}</span>
        {isStreaming ? (
          <span aria-hidden="true" className="ml-0.5 inline-block animate-pulse">
            ▍
          </span>
        ) : null}
        {message.usage ? (
          <p className="mt-2 text-xs text-muted-foreground tabular-nums">
            输入 {message.usage.promptTokens} · 输出 {message.usage.completionTokens} · 合计{" "}
            {message.usage.totalTokens} tokens
          </p>
        ) : null}
      </div>
    </li>
  );
}
