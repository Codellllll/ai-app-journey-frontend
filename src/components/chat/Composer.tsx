"use client";

import { Square } from "lucide-react";

import {
  PromptInput,
  PromptInputBody,
  PromptInputButton,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input";

interface ComposerProps {
  readonly onSend: (content: string) => void;
  readonly onStop: () => void;
  readonly isStreaming: boolean;
  readonly disabled: boolean;
  readonly streamingTokens: number;
}

export function Composer({
  onSend,
  onStop,
  isStreaming,
  disabled,
  streamingTokens,
}: ComposerProps) {
  const handleSubmit = (message: PromptInputMessage) => {
    onSend(message.text);
  };

  return (
    <div className="border-t border-border bg-card px-4 py-3 sm:px-6">
      <PromptInput onSubmit={handleSubmit} className="rounded-xl">
        <PromptInputBody>
          <PromptInputTextarea
            id="chat-input"
            aria-label="输入要咨询的账号问题"
            placeholder="描述一下账号问题，例如：账号被封怎么申诉？"
            className="min-h-16"
            disabled={disabled}
          />
        </PromptInputBody>
        <PromptInputFooter>
          <PromptInputTools>
            <span className="px-1.5 text-xs text-muted-foreground">
              Enter 发送 · Shift + Enter 换行 · 当前为模拟回答，未接入后端
            </span>
          </PromptInputTools>
          <div className="flex items-center gap-2">
            {isStreaming ? (
              <span className="text-xs text-muted-foreground tabular-nums">
                正在生成 · 已输出 {streamingTokens} tokens
              </span>
            ) : null}
            {isStreaming ? (
              <PromptInputButton type="button" aria-label="停止生成" onClick={onStop}>
                <Square className="size-4" aria-hidden="true" />
              </PromptInputButton>
            ) : (
              <PromptInputSubmit aria-label="发送" status="ready" disabled={disabled} />
            )}
          </div>
        </PromptInputFooter>
      </PromptInput>
    </div>
  );
}
