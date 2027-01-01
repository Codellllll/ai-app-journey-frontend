"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { countTokens, type ChatMessage, type ChatSession } from "@/api/chat-types";
import {
  appendUserMessage,
  createSession,
  listMessages,
  listSessions,
  streamAssistantReply,
} from "@/api/mock-chat";

interface UseChatResult {
  readonly sessions: ChatSession[];
  readonly activeSessionId: string | null;
  readonly activeSession: ChatSession | null;
  readonly messages: ChatMessage[];
  readonly streamingContent: string | null;
  readonly streamingTokens: number;
  readonly isStreaming: boolean;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly selectSession: (sessionId: string) => void;
  readonly startNewSession: () => void;
  readonly sendMessage: (content: string) => void;
  readonly stopStreaming: () => void;
}

function toMessage(caught: unknown, fallback: string): string {
  return caught instanceof Error ? caught.message : fallback;
}

export function useChat(): UseChatResult {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streamingContent, setStreamingContent] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const loadTokenRef = useRef(0);
  const creatingRef = useRef(false);

  const loadMessages = useCallback(async (sessionId: string) => {
    const token = loadTokenRef.current + 1;
    loadTokenRef.current = token;
    setIsLoading(true);
    try {
      const history = await listMessages(sessionId);
      if (loadTokenRef.current === token) {
        setMessages(history);
      }
    } catch (caught) {
      if (loadTokenRef.current === token) {
        setError(toMessage(caught, "历史消息加载失败"));
      }
    } finally {
      if (loadTokenRef.current === token) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const bootstrap = async () => {
      try {
        const nextSessions = await listSessions();
        if (cancelled) {
          return;
        }
        setSessions(nextSessions);
        const firstSession = nextSessions[0];
        if (firstSession) {
          setActiveSessionId(firstSession.id);
          await loadMessages(firstSession.id);
        } else {
          setIsLoading(false);
        }
      } catch (caught) {
        if (!cancelled) {
          setError(toMessage(caught, "会话加载失败"));
          setIsLoading(false);
        }
      }
    };
    void bootstrap();
    return () => {
      cancelled = true;
      abortRef.current?.abort();
    };
  }, [loadMessages]);

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const selectSession = useCallback(
    (sessionId: string) => {
      if (sessionId === activeSessionId && !isStreaming) {
        return;
      }
      stopStreaming();
      setStreamingContent(null);
      setIsStreaming(false);
      setError(null);
      setActiveSessionId(sessionId);
      setMessages([]);
      void loadMessages(sessionId);
    },
    [activeSessionId, isStreaming, loadMessages, stopStreaming],
  );

  const startNewSession = useCallback(async () => {
    const wasBusy = isStreaming || streamingContent !== null;
    stopStreaming();
    setStreamingContent(null);
    setIsStreaming(false);
    setError(null);

    // 已停留在空白会话时再点「新建会话」：留在当前会话，不再堆第二个空白会话
    const activeIsBlank = sessions.some(
      (session) => session.id === activeSessionId && session.messageCount === 0,
    );
    if (activeIsBlank && messages.length === 0 && !wasBusy) {
      return;
    }
    // 列表里已有别的空白会话（历史残留或并发创建）：切过去复用，不再新建
    const reusable = sessions.find(
      (session) => session.id !== activeSessionId && session.messageCount === 0,
    );
    if (reusable) {
      loadTokenRef.current += 1;
      setActiveSessionId(reusable.id);
      setMessages([]);
      setIsLoading(false);
      return;
    }
    // 连点/并发点击防护：同一时刻只发一次创建请求
    if (creatingRef.current) {
      return;
    }
    creatingRef.current = true;
    try {
      const session = await createSession();
      loadTokenRef.current += 1;
      setSessions((prev) => [session, ...prev]);
      setActiveSessionId(session.id);
      setMessages([]);
      setIsLoading(false);
    } catch (caught) {
      setError(toMessage(caught, "新建会话失败"));
    } finally {
      creatingRef.current = false;
    }
  }, [activeSessionId, isStreaming, messages.length, sessions, stopStreaming, streamingContent]);

  const sendMessage = useCallback(
    async (rawContent: string) => {
      const content = rawContent.trim();
      if (!content || !activeSessionId || isStreaming) {
        return;
      }
      const sessionId = activeSessionId;
      setError(null);
      try {
        const userMessage = appendUserMessage(sessionId, content);
        setMessages((prev) => [...prev, userMessage]);
      } catch (caught) {
        setError(toMessage(caught, "发送失败，请重新选择会话"));
        return;
      }

      setStreamingContent("");
      setIsStreaming(true);
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const reply = await streamAssistantReply({
          sessionId,
          prompt: content,
          signal: controller.signal,
          onDelta: (delta) => setStreamingContent((prev) => `${prev ?? ""}${delta}`),
        });
        setMessages((prev) => [...prev, reply]);
      } catch (caught) {
        setError(toMessage(caught, "回复失败，请重试"));
      } finally {
        setStreamingContent(null);
        setIsStreaming(false);
        abortRef.current = null;
        try {
          setSessions(await listSessions());
        } catch {
          // 统计刷新失败不影响当前对话
        }
      }
    },
    [activeSessionId, isStreaming],
  );

  const activeSession = sessions.find((session) => session.id === activeSessionId) ?? null;

  return {
    sessions,
    activeSessionId,
    activeSession,
    messages,
    streamingContent,
    streamingTokens: streamingContent ? countTokens(streamingContent) : 0,
    isStreaming,
    isLoading,
    error,
    selectSession,
    startNewSession: () => void startNewSession(),
    sendMessage: (content: string) => void sendMessage(content),
    stopStreaming,
  };
}
