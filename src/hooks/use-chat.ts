"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { updateConversationViewerRole } from "@/api/chat";
import { ApiError } from "@/api/http";
import type { ChatMessage, ChatSession } from "@/api/chat-types";
import { countTokens } from "@/api/chat-types";
import { useAuth } from "@/components/providers/AuthProvider";
import { useChatMessages } from "@/hooks/use-chat-messages";
import { useChatSessions } from "@/hooks/use-chat-sessions";
import { useChatStream } from "@/hooks/use-chat-stream";
import { DEFAULT_VIEWER_ROLE, type ViewerRole } from "@/lib/viewer-role";

export { MESSAGE_PAGE_SIZE } from "@/hooks/use-chat-messages";
export { SESSION_PAGE_SIZE } from "@/hooks/use-chat-sessions";

export interface UseChatResult {
  readonly sessions: ChatSession[];
  readonly hasMoreSessions: boolean;
  readonly isLoadingMoreSessions: boolean;
  readonly isLoadingSessions: boolean;
  /** 当前会话 id；null 表示草稿态（新对话还没发第一条消息、尚未落库） */
  readonly activeSessionId: string | null;
  readonly activeSession: ChatSession | null;
  /** 消息列表的挂载键：切会话 / 进入草稿时递增，草稿首次发消息落库时不递增（避免流式中途重挂载） */
  readonly viewKey: number;
  /** 当前会话的咨询视角（F-18）：未指定 / 买家 / 卖家；草稿态取草稿视角 */
  readonly viewerRole: ViewerRole;
  readonly setViewerRole: (role: ViewerRole) => void;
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
 *
 * 新对话是「草稿态」：没有历史会话或点「新建会话」时 activeSessionId=null，
 * 侧栏不出现空会话条目；直到用户发出第一条消息才 POST /conversations 落库。
 */
export function useChat(): UseChatResult {
  const { user, logout } = useAuth();
  const token = user?.token ?? "";
  const [error, setError] = useState<string | null>(null);
  const [viewKey, setViewKey] = useState(0);
  const [viewerRoleOverrides, setViewerRoleOverrides] = useState<Record<string, ViewerRole>>({});
  const [draftViewerRole, setDraftViewerRole] = useState<ViewerRole>(DEFAULT_VIEWER_ROLE);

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

  // 当前视角：草稿态用草稿视角；已有会话优先本地覆盖值，其次后端返回的会话级视角
  const currentViewerRole: ViewerRole = activeSessionId
    ? (viewerRoleOverrides[activeSessionId] ??
      sessions.activeSession?.viewerRole ??
      DEFAULT_VIEWER_ROLE)
    : draftViewerRole;

  const stream = useChatStream(token);
  const { send: sendStream, stop: stopStream, isStreaming, streamingContent } = stream;

  const sendingRef = useRef(false);
  const bumpView = useCallback(() => setViewKey((key) => key + 1), []);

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
      bumpView();
      void loadLatest(sessionId);
    },
    [stopStream, setActiveSessionId, bumpView, loadLatest],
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

  const startNewSession = useCallback(() => {
    const wasBusy = isStreaming || streamingContent !== null;
    const alreadyDraft = activeSessionId === null && history.messages.length === 0;
    stopStream();
    setError(null);
    setDraftViewerRole(DEFAULT_VIEWER_ROLE);
    if (alreadyDraft && !wasBusy) {
      return;
    }
    // 进入草稿态：不建空会话，侧栏不留「新会话」条目，第一条消息发出时才落库
    setActiveSessionId(null);
    resetMessages();
    bumpView();
  }, [
    activeSessionId,
    bumpView,
    history.messages.length,
    isStreaming,
    resetMessages,
    setActiveSessionId,
    stopStream,
    streamingContent,
  ]);

  /** 切换咨询视角（F-18）：本地立即生效，并 PATCH 会话；失败则回滚并提示 */
  const setViewerRole = useCallback(
    (role: ViewerRole) => {
      if (!activeSessionId) {
        setDraftViewerRole(role);
        return;
      }
      const sessionId = activeSessionId;
      const active = sessionList.find((item) => item.id === sessionId);
      const previous = viewerRoleOverrides[sessionId] ?? active?.viewerRole ?? DEFAULT_VIEWER_ROLE;
      if (previous === role) {
        return;
      }
      setViewerRoleOverrides((prev) => ({ ...prev, [sessionId]: role }));
      if (!active) {
        return;
      }
      // 老版本后端会忽略 viewerRole，本地覆盖值仍然生效；新后端会持久化到会话
      void updateConversationViewerRole(token, sessionId, active.title, role)
        .then((updated) => applyConversation(updated))
        .catch((caught: unknown) => {
          setViewerRoleOverrides((prev) => {
            const next = { ...prev };
            if (previous === (active.viewerRole ?? DEFAULT_VIEWER_ROLE)) {
              delete next[sessionId];
            } else {
              next[sessionId] = previous;
            }
            return next;
          });
          setError(handleFailure(caught, "切换视角失败"));
        });
    },
    [activeSessionId, applyConversation, handleFailure, sessionList, token, viewerRoleOverrides],
  );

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
      // 删掉最后一个会话：回到草稿态（不补建空会话）
      setActiveSessionId(null);
      resetMessages();
      bumpView();
    },
    [
      activeSessionId,
      bumpView,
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
      if (!content || isStreaming || sendingRef.current) {
        return;
      }
      setError(null);
      sendingRef.current = true;
      const roleForRequest = currentViewerRole;
      try {
        let sessionId = activeSessionId;
        if (!sessionId) {
          // 草稿态：先把会话落库（默认标题「新会话」，后端首条消息会自动改标题），再开流
          const created = await createSession(roleForRequest);
          if (!created) {
            return;
          }
          sessionId = created.id;
          setViewerRoleOverrides((prev) => ({ ...prev, [created.id]: roleForRequest }));
        }
        await sendStream(sessionId, content, roleForRequest, {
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
      } finally {
        sendingRef.current = false;
      }
    },
    [
      activeSessionId,
      applyConversation,
      appendMessage,
      createSession,
      currentViewerRole,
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
    viewKey,
    viewerRole: currentViewerRole,
    setViewerRole,
    messages: history.messages,
    isLoading: history.isLoading,
    hasOlder: history.hasOlder,
    isLoadingOlder: history.isLoadingOlder,
    streamingContent,
    streamingTokens: streamingContent ? countTokens(streamingContent) : 0,
    isStreaming,
    error,
    selectSession,
    startNewSession,
    renameSession,
    deleteSession,
    loadMoreSessions: () => void loadMoreSessions(),
    loadOlderMessages: loadOlder,
    sendMessage: (content: string) => void sendMessage(content),
    stopStreaming: stopStream,
  };
}
