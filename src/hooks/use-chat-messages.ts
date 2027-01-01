"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { listMessages, toChatMessage } from "@/api/chat";
import type { ChatMessage } from "@/api/chat-types";
import { appendUniqueMessage, mergeOlderMessages } from "@/lib/chat-state";

export const MESSAGE_PAGE_SIZE = 30;

interface OlderCursor {
  readonly hasMore: boolean;
  readonly nextBefore: string | null;
}

const NO_OLDER: OlderCursor = { hasMore: false, nextBefore: null };

interface UseChatMessagesOptions {
  readonly token: string;
  readonly activeSessionId: string | null;
  readonly onFailure: (caught: unknown, fallback: string) => string;
  readonly onError: (message: string) => void;
}

export interface ChatMessagesController {
  readonly messages: ChatMessage[];
  readonly isLoading: boolean;
  readonly hasOlder: boolean;
  readonly isLoadingOlder: boolean;
  /** 追加消息（按 id 去重：流式 user_message / done 与历史分页都可能带回同一条） */
  readonly appendMessage: (message: ChatMessage) => void;
  /** 取最新一页替换当前列表；silent=true 不显示骨架屏（流中途出错后同步服务端落库结果） */
  readonly loadLatest: (sessionId: string, silent?: boolean) => Promise<void>;
  /** 滚到顶部时按游标（before=上一页第一条 id）往更早翻一页，拼到当前列表前面 */
  readonly loadOlder: () => void;
  /** 清空消息与游标，并让进行中的加载失效（切会话 / 新建会话时调用） */
  readonly reset: () => void;
}

export function useChatMessages({
  token,
  activeSessionId,
  onFailure,
  onError,
}: UseChatMessagesOptions): ChatMessagesController {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [olderCursor, setOlderCursor] = useState<OlderCursor>(NO_OLDER);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);

  const olderAbortRef = useRef<AbortController | null>(null);
  const loadingOlderRef = useRef(false);
  const loadTokenRef = useRef(0);
  const sessionIdRef = useRef<string | null>(null);

  useEffect(() => {
    sessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  useEffect(
    () => () => {
      olderAbortRef.current?.abort();
    },
    [],
  );

  const resetOlder = useCallback(() => {
    olderAbortRef.current?.abort();
    olderAbortRef.current = null;
    loadingOlderRef.current = false;
    setIsLoadingOlder(false);
    setOlderCursor(NO_OLDER);
  }, []);

  const reset = useCallback(() => {
    loadTokenRef.current += 1;
    resetOlder();
    setMessages([]);
    setIsLoading(false);
  }, [resetOlder]);

  const appendMessage = useCallback((message: ChatMessage) => {
    setMessages((prev) => appendUniqueMessage(prev, message));
  }, []);

  const loadLatest = useCallback(
    async (sessionId: string, silent = false) => {
      const requestToken = silent ? loadTokenRef.current : loadTokenRef.current + 1;
      if (!silent) {
        loadTokenRef.current = requestToken;
        resetOlder();
        setIsLoading(true);
      }
      try {
        const page = await listMessages(token, sessionId, { limit: MESSAGE_PAGE_SIZE });
        if (loadTokenRef.current !== requestToken) {
          return;
        }
        setMessages(page.items.map(toChatMessage));
        setOlderCursor({ hasMore: page.hasMore, nextBefore: page.nextBefore });
      } catch (caught) {
        if (!silent && loadTokenRef.current === requestToken) {
          onError(onFailure(caught, "历史消息加载失败"));
        }
      } finally {
        if (!silent && loadTokenRef.current === requestToken) {
          setIsLoading(false);
        }
      }
    },
    [token, onFailure, onError, resetOlder],
  );

  const loadOlder = useCallback(async () => {
    const sessionId = sessionIdRef.current;
    const cursor = olderCursor.nextBefore;
    if (!sessionId || !olderCursor.hasMore || !cursor || isLoading) {
      return;
    }
    if (loadingOlderRef.current) {
      return;
    }
    const requestToken = loadTokenRef.current;
    olderAbortRef.current?.abort();
    const controller = new AbortController();
    olderAbortRef.current = controller;
    loadingOlderRef.current = true;
    setIsLoadingOlder(true);
    try {
      const page = await listMessages(token, sessionId, {
        limit: MESSAGE_PAGE_SIZE,
        before: cursor,
        signal: controller.signal,
      });
      // 请求期间切了会话/重新加载（loadTokenRef 变了）→ 丢弃过期结果，避免拼错会话
      if (loadTokenRef.current !== requestToken || sessionIdRef.current !== sessionId) {
        return;
      }
      setMessages((prev) => mergeOlderMessages(page.items.map(toChatMessage), prev));
      setOlderCursor({ hasMore: page.hasMore, nextBefore: page.nextBefore });
    } catch (caught) {
      if (!controller.signal.aborted && loadTokenRef.current === requestToken) {
        onError(onFailure(caught, "更早的消息加载失败"));
      }
    } finally {
      if (olderAbortRef.current === controller) {
        olderAbortRef.current = null;
        loadingOlderRef.current = false;
        if (loadTokenRef.current === requestToken) {
          setIsLoadingOlder(false);
        }
      }
    }
  }, [olderCursor, isLoading, token, onFailure, onError]);

  return {
    messages,
    isLoading,
    hasOlder: olderCursor.hasMore,
    isLoadingOlder,
    appendMessage,
    loadLatest,
    loadOlder: () => void loadOlder(),
    reset,
  };
}
