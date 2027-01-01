"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { streamChat, toChatMessage, type ApiConversation } from "@/api/chat";
import type { ChatMessage } from "@/api/chat-types";
import type { ViewerRole } from "@/lib/viewer-role";

export interface ChatStreamCallbacks {
  readonly onUserMessage: (message: ChatMessage) => void;
  readonly onAssistantMessage: (message: ChatMessage) => void;
  /** 用户点停止：把本地半截回答作为占位消息放进去（后端也会把半截落库） */
  readonly onAbortPartial: (partial: ChatMessage) => void;
  /** done 事件带回的会话最新信息（标题/统计）；null 表示需要自己再去查一次 */
  readonly onDone: (conversation: ApiConversation | null, sessionId: string) => void;
  /** 收到 SSE error 事件（上游模型失败），后端已把半截回答落库 */
  readonly onStreamError: (message: string, sessionId: string) => void;
  /** 流开始前就失败（404/401/422、断网等） */
  readonly onRequestError: (caught: unknown) => void;
  readonly onAborted: (sessionId: string) => void;
}

export interface ChatStreamController {
  readonly streamingContent: string | null;
  readonly isStreaming: boolean;
  readonly send: (
    sessionId: string,
    content: string,
    viewerRole: ViewerRole,
    callbacks: ChatStreamCallbacks,
  ) => Promise<void>;
  readonly stop: () => void;
}

/** 流式问答：POST /api/v1/chat/stream 的 SSE 事件驱动状态，支持中途停止（abort） */
export function useChatStream(token: string): ChatStreamController {
  const [streamingContent, setStreamingContent] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const send = useCallback(
    async (
      sessionId: string,
      content: string,
      viewerRole: ViewerRole,
      callbacks: ChatStreamCallbacks,
    ) => {
      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);
      setStreamingContent(null);
      let accumulated = "";
      let doneReceived = false;
      let streamError: string | null = null;

      try {
        await streamChat(
          token,
          { conversationId: sessionId, content, viewerRole },
          {
            onUserMessage: (message) => callbacks.onUserMessage(toChatMessage(message)),
            onDelta: (delta) => {
              accumulated += delta;
              setStreamingContent((prev) => `${prev ?? ""}${delta}`);
            },
            onDone: ({ message, conversation }) => {
              doneReceived = true;
              if (message) {
                callbacks.onAssistantMessage(toChatMessage(message));
              }
              setStreamingContent(null);
              callbacks.onDone(conversation, sessionId);
            },
            onError: (payload) => {
              streamError = payload.message || "模型调用失败，请稍后重试";
            },
          },
          controller.signal,
        );
        if (streamError) {
          callbacks.onStreamError(streamError, sessionId);
        }
      } catch (caught) {
        if (controller.signal.aborted) {
          if (accumulated) {
            callbacks.onAbortPartial({
              id: `local-aborted-${Date.now()}`,
              sessionId,
              role: "assistant",
              content: accumulated,
              createdAt: new Date().toISOString(),
            });
          }
          callbacks.onAborted(sessionId);
        } else {
          callbacks.onRequestError(caught);
        }
      } finally {
        setStreamingContent(null);
        setIsStreaming(false);
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        if (!doneReceived && !controller.signal.aborted) {
          callbacks.onAborted(sessionId);
        }
      }
    },
    [token],
  );

  return { streamingContent, isStreaming, send, stop };
}
