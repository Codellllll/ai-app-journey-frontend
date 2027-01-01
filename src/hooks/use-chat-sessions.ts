"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  createConversation,
  deleteConversation,
  getConversation,
  listConversations,
  renameConversation,
  toChatSession,
  type ApiConversation,
} from "@/api/chat";
import type { ChatSession } from "@/api/chat-types";
import { appendUniqueSessions, upsertSession } from "@/lib/chat-state";

export const SESSION_PAGE_SIZE = 20;

interface UseChatSessionsOptions {
  readonly token: string;
  /** 把异常转成可读文案（401 时由调用方负责登出） */
  readonly onFailure: (caught: unknown, fallback: string) => string;
  /** 列表分页等后台操作失败时的提示 */
  readonly onError: (message: string) => void;
}

export interface ChatSessionsController {
  readonly sessions: ChatSession[];
  readonly activeSessionId: string | null;
  readonly activeSession: ChatSession | null;
  readonly isLoadingSessions: boolean;
  readonly isLoadingMoreSessions: boolean;
  readonly hasMoreSessions: boolean;
  readonly setActiveSessionId: (sessionId: string | null) => void;
  /** 拉第一页会话（后端 offset 分页）；新账号没有会话时建一条空白会话 */
  readonly bootstrap: () => Promise<ChatSession | null>;
  readonly loadMoreSessions: () => Promise<void>;
  /** 列表里别的空白会话（可复用，避免点几次新建堆出多条空白会话） */
  readonly findBlankSession: (excludeId: string | null) => ChatSession | null;
  /** 在服务端新建会话并放到列表最前；并发点击只创建一次 */
  readonly createSession: () => Promise<ChatSession | null>;
  readonly renameSession: (sessionId: string, title: string) => Promise<void>;
  readonly deleteSession: (sessionId: string) => Promise<void>;
  /** 用服务端返回的最新会话覆盖本地（流式 done 事件里带的 conversation） */
  readonly applyConversation: (conversation: ApiConversation) => void;
  readonly refreshConversation: (sessionId: string) => Promise<void>;
}

export function useChatSessions({
  token,
  onFailure,
  onError,
}: UseChatSessionsOptions): ChatSessionsController {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [sessionsTotal, setSessionsTotal] = useState(0);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isLoadingSessions, setIsLoadingSessions] = useState(true);
  const [isLoadingMoreSessions, setIsLoadingMoreSessions] = useState(false);
  const creatingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const bootstrap = useCallback(async (): Promise<ChatSession | null> => {
    setIsLoadingSessions(true);
    try {
      const page = await listConversations(token, { limit: SESSION_PAGE_SIZE, offset: 0 });
      let items = page.items;
      let total = page.total;
      if (items.length === 0) {
        // 新账号还没有会话：建一条空白会话，下次刷新会直接复用它
        const created = await createConversation(token);
        items = [created];
        total = 1;
      }
      if (!mountedRef.current) {
        return null;
      }
      const mapped = items.map(toChatSession);
      setSessions(mapped);
      setSessionsTotal(total);
      const target = mapped.find((session) => session.messageCount === 0) ?? mapped[0] ?? null;
      setActiveSessionId(target?.id ?? null);
      return target;
    } finally {
      if (mountedRef.current) {
        setIsLoadingSessions(false);
      }
    }
  }, [token]);

  const loadMoreSessions = useCallback(async () => {
    if (isLoadingSessions || isLoadingMoreSessions || sessions.length >= sessionsTotal) {
      return;
    }
    setIsLoadingMoreSessions(true);
    try {
      const page = await listConversations(token, {
        limit: SESSION_PAGE_SIZE,
        offset: sessions.length,
      });
      if (!mountedRef.current) {
        return;
      }
      setSessions((prev) => appendUniqueSessions(prev, page.items.map(toChatSession)));
      setSessionsTotal(page.total);
    } catch (caught) {
      onError(onFailure(caught, "更多会话加载失败"));
    } finally {
      if (mountedRef.current) {
        setIsLoadingMoreSessions(false);
      }
    }
  }, [
    isLoadingSessions,
    isLoadingMoreSessions,
    sessions.length,
    sessionsTotal,
    token,
    onError,
    onFailure,
  ]);

  const findBlankSession = useCallback(
    (excludeId: string | null): ChatSession | null =>
      sessions.find((session) => session.id !== excludeId && session.messageCount === 0) ?? null,
    [sessions],
  );

  const createSession = useCallback(async (): Promise<ChatSession | null> => {
    if (creatingRef.current) {
      return null;
    }
    creatingRef.current = true;
    try {
      const created = toChatSession(await createConversation(token));
      if (!mountedRef.current) {
        return null;
      }
      setSessions((prev) => upsertSession(prev, created));
      setSessionsTotal((prev) => prev + 1);
      setActiveSessionId(created.id);
      return created;
    } catch (caught) {
      onError(onFailure(caught, "新建会话失败"));
      return null;
    } finally {
      creatingRef.current = false;
    }
  }, [token, onError, onFailure]);

  const renameSession = useCallback(
    async (sessionId: string, rawTitle: string) => {
      const title = rawTitle.trim();
      if (!title) {
        throw new Error("会话标题不能为空");
      }
      try {
        const updated = await renameConversation(token, sessionId, title);
        setSessions((prev) => upsertSession(prev, toChatSession(updated)));
      } catch (caught) {
        throw new Error(onFailure(caught, "重命名失败"));
      }
    },
    [token, onFailure],
  );

  const deleteSession = useCallback(
    async (sessionId: string) => {
      try {
        await deleteConversation(token, sessionId);
      } catch (caught) {
        throw new Error(onFailure(caught, "删除会话失败"));
      }
      setSessions((prev) => prev.filter((session) => session.id !== sessionId));
      setSessionsTotal((prev) => Math.max(0, prev - 1));
      setActiveSessionId((prev) => (prev === sessionId ? null : prev));
    },
    [token, onFailure],
  );

  const applyConversation = useCallback((conversation: ApiConversation) => {
    const next = toChatSession(conversation);
    setSessions((prev) =>
      prev.some((session) => session.id === next.id) ? upsertSession(prev, next) : prev,
    );
  }, []);

  const refreshConversation = useCallback(
    async (sessionId: string) => {
      try {
        const conversation = await getConversation(token, sessionId);
        if (mountedRef.current) {
          applyConversation(conversation);
        }
      } catch {
        // 统计刷新失败不影响当前对话
      }
    },
    [token, applyConversation],
  );

  const activeSession = sessions.find((session) => session.id === activeSessionId) ?? null;

  return {
    sessions,
    activeSessionId,
    activeSession,
    isLoadingSessions,
    isLoadingMoreSessions,
    hasMoreSessions: sessions.length < sessionsTotal,
    setActiveSessionId,
    bootstrap,
    loadMoreSessions,
    findBlankSession,
    createSession,
    renameSession,
    deleteSession,
    applyConversation,
    refreshConversation,
  };
}
