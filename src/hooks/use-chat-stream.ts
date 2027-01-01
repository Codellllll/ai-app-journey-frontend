"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { streamChat, toChatMessage, type ApiConversation } from "@/api/chat";
import type { ChatMessage } from "@/api/chat-types";
import type { ViewerRole } from "@/lib/viewer-role";

/** 打字机节奏：每 28ms 吐 2 个字（约 70 字/秒）；积压太多时按比例加速追赶 */
const TYPEWRITER_TICK_MS = 28;
const TYPEWRITER_CHARS_PER_TICK = 2;
const TYPEWRITER_BACKLOG_CAP = 240;
const TYPEWRITER_CATCHUP_DIVISOR = 24;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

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
  /** 当前已「打出来」的回答文本；null = 还没开始输出（等待首个 delta，可显示加载态） */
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

/**
 * 流式问答：POST /api/v1/chat/stream 的 SSE 事件驱动状态。
 * SSE 的 delta 往往成块到达，直接渲染会「整段直出」；这里先把增量放进队列，
 * 用固定节奏（每 28ms 2 个字）逐字吐出，形成打字机效果；收到 done 后等队列吐完再收尾。
 * 系统开启「减少动态效果」时直接整段显示。
 */
export function useChatStream(token: string): ChatStreamController {
  const [streamingContent, setStreamingContent] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const queueRef = useRef("");
  const shownRef = useRef("");
  const finishRef = useRef<(() => void) | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const resetTyping = useCallback(() => {
    clearTimer();
    queueRef.current = "";
    shownRef.current = "";
    finishRef.current = null;
  }, [clearTimer]);

  const ensureTyping = useCallback(() => {
    if (timerRef.current !== null) {
      return;
    }
    timerRef.current = setInterval(() => {
      const queue = queueRef.current;
      if (queue.length === 0) {
        clearTimer();
        return;
      }
      const take =
        queue.length > TYPEWRITER_BACKLOG_CAP
          ? Math.ceil(queue.length / TYPEWRITER_CATCHUP_DIVISOR)
          : TYPEWRITER_CHARS_PER_TICK;
      queueRef.current = queue.slice(take);
      shownRef.current += queue.slice(0, take);
      setStreamingContent(shownRef.current);
      if (queueRef.current.length > 0) {
        return;
      }
      // 刚把最后一个字打出来：若有被推迟的收尾（done），此刻执行并停表
      const finish = finishRef.current;
      if (finish) {
        finishRef.current = null;
        clearTimer();
        finish();
        return;
      }
      clearTimer();
    }, TYPEWRITER_TICK_MS);
  }, [clearTimer]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      resetTyping();
    },
    [resetTyping],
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
      const instant = prefersReducedMotion();
      resetTyping();
      setIsStreaming(true);
      setStreamingContent(null);
      let accumulated = "";
      let doneEventReceived = false;
      let streamError: string | null = null;

      try {
        await streamChat(
          token,
          { conversationId: sessionId, content, viewerRole },
          {
            onUserMessage: (message) => callbacks.onUserMessage(toChatMessage(message)),
            onDelta: (delta) => {
              accumulated += delta;
              if (instant) {
                shownRef.current += delta;
                setStreamingContent(shownRef.current);
                return;
              }
              queueRef.current += delta;
              ensureTyping();
            },
            onDone: ({ message, conversation }) => {
              doneEventReceived = true;
              const finish = () => {
                if (message) {
                  callbacks.onAssistantMessage(toChatMessage(message));
                }
                setStreamingContent(null);
                setIsStreaming(false);
                callbacks.onDone(conversation, sessionId);
              };
              if (instant || queueRef.current.length === 0) {
                clearTimer();
                finish();
              } else {
                // 队列里还有没打完的字：先记下收尾动作，等打字机吐完再执行
                finishRef.current = finish;
                ensureTyping();
              }
            },
            onError: (payload) => {
              streamError = payload.message || "模型调用失败，请稍后重试";
            },
          },
          controller.signal,
        );
        if (streamError) {
          resetTyping();
          setStreamingContent(null);
          setIsStreaming(false);
          callbacks.onStreamError(streamError, sessionId);
        } else if (!doneEventReceived) {
          resetTyping();
          setStreamingContent(null);
          setIsStreaming(false);
          callbacks.onAborted(sessionId);
        }
      } catch (caught) {
        resetTyping();
        setStreamingContent(null);
        setIsStreaming(false);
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
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [token, clearTimer, ensureTyping, resetTyping],
  );

  return { streamingContent, isStreaming, send, stop };
}
