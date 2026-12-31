"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Send, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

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
  const [input, setInput] = useState("");
  const trimmed = input.trim();
  const canSubmit = trimmed.length > 0 && !disabled && !isStreaming;

  const submit = () => {
    if (!canSubmit) {
      return;
    }
    onSend(trimmed);
    setInput("");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="border-t border-border px-4 py-3 sm:px-6">
      <label htmlFor="chat-input" className="sr-only">
        输入要咨询的账号问题
      </label>
      <div className="flex items-end gap-2">
        <Textarea
          id="chat-input"
          name="question"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="描述一下账号问题，例如：账号被封怎么申诉？"
          rows={2}
          className="max-h-40 min-h-16 resize-none"
          disabled={disabled}
        />
        {isStreaming ? (
          <Button type="button" variant="outline" onClick={onStop} aria-label="停止生成">
            <Square aria-hidden="true" />
            停止
          </Button>
        ) : (
          <Button type="submit" disabled={!canSubmit}>
            <Send aria-hidden="true" />
            发送
          </Button>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Enter 发送 · Shift + Enter 换行 · 当前为模拟回答，未接入后端</span>
        {isStreaming ? (
          <span className="tabular-nums">正在生成 · 已输出 {streamingTokens} tokens</span>
        ) : null}
      </div>
    </form>
  );
}
