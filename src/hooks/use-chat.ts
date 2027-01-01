"use client";

import { useCallback, useEffect, useState } from "react";

import { ApiError } from "@/api/http";
import type { ChatMessage, ChatSession } from "@/api/chat-types";
import { countTokens } from "@/api/chat-types";
import { useAuth } from "@/components/providers/AuthProvider";
import { useChatMessages } from "@/hooks/use-chat-messages";
import { useChatSessions } from "@/hooks/use-chat-sessions";
import { useChatStream } from "@/hooks/use-chat-stream";

export { MESSAGE_PAGE_SIZE } from "@/hooks/use-chat-messages";
export { SESSION_PAGE_SIZE } from "@/hooks/use-chat-sessions";

export interface UseChatResult {
  readonly sessions: ChatSession[];
  readonly hasMoreSessions: boolean;
  readonly isLoadingMoreSessions: boolean;
  readonly isLoadingSessions: boolean;
  readonly activeSessionId: string | null;
  readonly activeSession: ChatSession | null;
  readonly messages: ChatMessage[];
  readonly isLoading: boolean;
  readonly hasOlder: boolean;
  readonly isLoadingOlder: boolean;
  readonly streamingContent: string | null;
  readonly streamingTokens: number;
  readonly isStreaming: boolean;
  readonly error: string | null;
  readonly selectSession: (sessionId: string) => void;
  readonly startNewSession: () => void;
  readonly renameSession: (sessionId: string, title: string) => Promise<void>;
  readonly deleteSession: (sessionId: string) => Promise<void>;
  readonly loadMoreSessions: () => void;
  readonly loadOlderMessages: () => void;
  readonly sendMessage: (content: string) => void;
  readonly stopStreaming: () => void;
}

/**
 * 问答页总控：会话列表（offset 分页） + 消息历史（游标分页） + SSE 流式问答。
 * 细节拆在三个子 hook：useChatSessions / useChatMessages / useChatStream。
 */
export function useChat(): UseChatResult {
  const { user, logout } = useAuth();
  const token = user?.token ?? "";
  const [error, setError] = useState<string | null>(null);

  const handleFailure = useCallback(
    (caught: unknown, fallback: string): string => {
      if (caught instanceof ApiError) {
        if (caught.status === 401) {
          logout();
          return "登录已过期，请重新登录";
        }
        return caught.message;
      }
      return caught instanceof Error ? caught.message : fallback;
    },
    [logout],
  );

  const sessions = useChatSessions({ token, onFailure: handleFailure, onError: setError });
  const {
    activeSessionId,
    sessions: sessionList,
    bootstrap: bootstrapSessions,
    createSession,
    deleteSession: deleteSessionRequest,
    findBlankSession,
    applyConversation,
    refreshConversation,
    loadMoreSessions,
    renameSession,
    setActiveSessionId,
  } = sessions;

  const history = useChatMessages({
    token,
    activeSessionId,
    onFailure: handleFailure,
    onError: setError,
  });
  const { appendMessage, loadLatest, loadOlder, reset: resetMessages } = history;

  const stream = useChatStream(token);
  const { send: sendStream, stop: stopStream, isStreaming, streamingContent } = stream;

  useEffect(() => {
    if (!token) {
      return;
    }
    let cancelled = false;
    const run = async () => {
      try {
        const target = await bootstrapSessions();
        if (!cancelled && target) {
          await loadLatest(target.id);
        }
      } catch (caught) {
        if (!cancelled) {
          setError(handleFailure(caught, "会话加载失败"));
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [token, bootstrapSessions, loadLatest, handleFailure, stopStream]);

  const openSession = useCallback(
    (sessionId: string) => {
      stopStream();
      setError(null);
      setActiveSessionId(sessionId);
      void loadLatest(sessionId);
    },
    [stopStream, setActiveSessionId, loadLatest],
  );

  const selectSession = useCallback(
    (sessionId: string) => {
      if (sessionId === activeSessionId && !isStreaming) {
        return;
      }
      openSession(sessionId);
    },
    [activeSessionId, isStreaming, openSession],
  );

  const startNewSession = useCallback(async () => {
    const wasBusy = isStreaming || streamingContent !== null;
    stopStream();
    setError(null);
    // 已停留在空白会话（0 条消息）：留在当前会话，不再堆第二个空白会话
    const activeIsBlank = sessionList.some(
      (session) => session.id === activeSessionId && session.messageCount === 0,
    );
    if (activeIsBlank && history.messages.length === 0 && !wasBusy) {
      return;
    }
    // 列表里已有别的空白会话：切过去复用
    const reusable = findBlankSession(activeSessionId);
    if (reusable) {
      openSession(reusable.id);
      return;
    }
    const created = await createSession();
    if (created) {
      resetMessages();
    }
  }, [
    activeSessionId,
    createSession,
    findBlankSession,
    history.messages.length,
    isStreaming,
    openSession,
    resetMessages,
    sessionList,
    stopStream,
    streamingContent,
  ]);

  const deleteSession = useCallback(
    async (sessionId: string) => {
      const wasActive = activeSessionId === sessionId;
      await deleteSessionRequest(sessionId);
      if (!wasActive) {
        return;
      }
      stopStream();
      const fallback = sessionList.find((session) => session.id !== sessionId);
      if (fallback) {
        openSession(fallback.id);
        return;
      }
      // 删掉最后一个会话：补建一条空白会话，避免界面停在无会话状态
      const created = await createSession();
      if (created) {
        resetMessages();
      } else {
        setActiveSessionId(null);
      }
    },
    [
      activeSessionId,
      createSession,
      deleteSessionRequest,
      openSession,
      resetMessages,
      sessionList,
      setActiveSessionId,
      stopStream,
    ],
  );

  const sendMessage = useCallback(
    async (rawContent: string) => {
      const content = rawContent.trim();
      const sessionId = activeSessionId;
      if (!content || !sessionId || isStreaming) {
        return;
      }
      setError(null);
      await sendStream(sessionId, content, {
        onUserMessage: appendMessage,
        onAssistantMessage: appendMessage,
        onAbortPartial: appendMessage,
        onDone: (conversation, sid) => {
          if (conversation) {
            applyConversation(conversation);
          } else {
            void refreshConversation(sid);
          }
        },
        onStreamError: (message, sid) => {
          setError(message);
          // 后端已把半截回答落库（无 usage），以服务端为准静默同步一次
          void loadLatest(sid, true).then(() => refreshConversation(sid));
        },
        onRequestError: (caught) => setError(handleFailure(caught, "回复失败，请重试")),
        onAborted: (sid) => {
          void refreshConversation(sid);
        },
      });
    },
    [
      activeSessionId,
      applyConversation,
      appendMessage,
      handleFailure,
      isStreaming,
      loadLatest,
      refreshConversation,
      sendStream,
    ],
  );

  return {
    sessions: sessionList,
    hasMoreSessions: sessions.hasMoreSessions,
    isLoadingMoreSessions: sessions.isLoadingMoreSessions,
    isLoadingSessions: sessions.isLoadingSessions,
    activeSessionId,
    activeSession: sessions.activeSession,
    messages: history.messages,
    isLoading: history.isLoading,
    hasOlder: history.hasOlder,
    isLoadingOlder: history.isLoadingOlder,
    streamingContent,
    streamingTokens: streamingContent ? countTokens(streamingContent) : 0,
    isStreaming,
    error,
    selectSession,
    startNewSession: () => void startNewSession(),
    renameSession,
    deleteSession,
    loadMoreSessions: () => void loadMoreSessions(),
    loadOlderMessages: loadOlder,
    sendMessage: (content: string) => void sendMessage(content),
    stopStreaming: stopStream,
  };
}
