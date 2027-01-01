import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as ChatApi from "@/api/chat";
import type { ApiConversation, ApiMessage, ApiMessageList } from "@/api/chat";
import { ApiError } from "@/api/http";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { AUTH_STORAGE_KEY } from "@/lib/auth";

import { useChat } from "./use-chat";

vi.mock("@/api/auth", () => ({
  loginRequest: vi.fn(),
  registerRequest: vi.fn(),
  meRequest: vi.fn(),
}));

vi.mock("@/api/chat", async (importOriginal) => {
  const actual = await importOriginal<typeof ChatApi>();
  return {
    ...actual,
    listConversations: vi.fn(),
    createConversation: vi.fn(),
    getConversation: vi.fn(),
    renameConversation: vi.fn(),
    deleteConversation: vi.fn(),
    listMessages: vi.fn(),
    getUsage: vi.fn(),
    streamChat: vi.fn(),
    updateConversationViewerRole: vi.fn(),
  };
});

import { meRequest } from "@/api/auth";
import {
  createConversation,
  deleteConversation,
  getConversation,
  listConversations,
  listMessages,
  renameConversation,
  streamChat,
  updateConversationViewerRole,
} from "@/api/chat";

const API_USER = { id: "u-1", username: "kefu", displayName: "客服小美", role: "agent" };
const STORED_USER = { ...API_USER, token: "jwt-token" };
const T0 = "2027-01-01T00:00:00Z";

function conversation(id: string, overrides: Partial<ApiConversation> = {}): ApiConversation {
  return {
    id,
    title: `会话 ${id}`,
    messageCount: 2,
    totalTokens: 100,
    createdAt: T0,
    updatedAt: T0,
    ...overrides,
  };
}

function message(id: string, role: "user" | "assistant", content: string): ApiMessage {
  return {
    id,
    conversationId: "c1",
    role,
    content,
    citations: [],
    usage: null,
    createdAt: T0,
  };
}

/** 模拟后端的游标分页：取 all 中 before 之前的 limit 条，按时间升序返回 */
function mockMessages(all: ApiMessage[]) {
  vi.mocked(listMessages).mockImplementation(async (_token, _cid, params = {}) => {
    const limit = params.limit ?? 50;
    const end = params.before ? all.findIndex((m) => m.id === params.before) : all.length;
    const safeEnd = end === -1 ? 0 : end;
    const start = Math.max(0, safeEnd - limit);
    const items = all.slice(start, safeEnd);
    return {
      items,
      hasMore: start > 0,
      nextBefore: start > 0 ? (items[0]?.id ?? null) : null,
    };
  });
}

function wrapper({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}

async function waitReady(result: { readonly current: ReturnType<typeof useChat> }) {
  await waitFor(() => {
    expect(result.current.isLoadingSessions).toBe(false);
    expect(result.current.isLoading).toBe(false);
  });
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(STORED_USER));
  vi.clearAllMocks();
  vi.mocked(meRequest).mockResolvedValue(API_USER);
  vi.mocked(getConversation).mockImplementation(async (_token, id) =>
    conversation(id, { messageCount: 2 }),
  );
  vi.mocked(createConversation).mockResolvedValue(conversation("c-new", { messageCount: 0 }));
  vi.mocked(deleteConversation).mockResolvedValue(undefined);
  vi.mocked(updateConversationViewerRole).mockImplementation(
    async (_token, id, _title, viewerRole) => conversation(id, { viewerRole }),
  );
  vi.mocked(listMessages).mockResolvedValue({ items: [], hasMore: false, nextBefore: null });
});

describe("useChat 初始化与分页", () => {
  it("should stay in draft state without creating a conversation when there is no history", async () => {
    vi.mocked(listConversations).mockResolvedValue({ items: [], total: 0 });

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);

    expect(createConversation).not.toHaveBeenCalled();
    expect(result.current.sessions).toEqual([]);
    expect(result.current.activeSessionId).toBeNull();
    expect(result.current.messages).toEqual([]);
    expect(listMessages).not.toHaveBeenCalled();
  });

  it("should open the most recent session and load only its latest message page", async () => {
    const newest = conversation("c1", { updatedAt: "2027-01-02T00:00:00Z" });
    const older = conversation("c2", { messageCount: 0 });
    vi.mocked(listConversations).mockResolvedValue({ items: [newest, older], total: 2 });
    vi.mocked(listMessages).mockResolvedValue({
      items: [message("m2", "assistant", "旧回答")],
      hasMore: true,
      nextBefore: "m2",
    });

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);

    expect(result.current.activeSessionId).toBe("c1");
    expect(listMessages).toHaveBeenCalledWith("jwt-token", "c1", { limit: 30 });
    expect(result.current.hasOlder).toBe(true);
    expect(createConversation).not.toHaveBeenCalled();
  });

  it("should load older messages by cursor and merge them to the front", async () => {
    vi.mocked(listConversations).mockResolvedValue({ items: [conversation("c1")], total: 1 });
    const all = Array.from({ length: 45 }, (_, index) =>
      message(`m${index + 1}`, index % 2 === 0 ? "user" : "assistant", `消息 ${index + 1}`),
    );
    mockMessages(all);

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);
    expect(result.current.messages).toHaveLength(30);
    expect(result.current.messages[0]?.id).toBe("m16");
    expect(result.current.hasOlder).toBe(true);

    await act(async () => {
      result.current.loadOlderMessages();
    });
    await waitFor(() => {
      expect(result.current.messages).toHaveLength(45);
    });

    expect(listMessages).toHaveBeenLastCalledWith("jwt-token", "c1", {
      limit: 30,
      before: "m16",
      signal: expect.any(AbortSignal),
    });
    expect(result.current.messages[0]?.id).toBe("m1");
    expect(result.current.messages[44]?.id).toBe("m45");
    expect(result.current.hasOlder).toBe(false);
  });

  it("should drop an older-page response that arrives after switching sessions", async () => {
    vi.mocked(listConversations).mockResolvedValue({
      items: [conversation("c1"), conversation("c2")],
      total: 2,
    });
    let resolveOlder: ((page: ApiMessageList) => void) | undefined;
    vi.mocked(listMessages).mockImplementation((_token, cid, params = {}) => {
      if (cid === "c1" && params.before) {
        return new Promise<ApiMessageList>((resolve) => {
          resolveOlder = resolve;
        });
      }
      if (cid === "c1") {
        return Promise.resolve({
          items: [message("m2", "assistant", "c1 最新")],
          hasMore: true,
          nextBefore: "m2",
        });
      }
      return Promise.resolve({
        items: [{ ...message("x1", "user", "c2 消息"), conversationId: "c2" }],
        hasMore: false,
        nextBefore: null,
      });
    });

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);

    act(() => {
      result.current.loadOlderMessages();
    });
    await waitFor(() => {
      expect(resolveOlder).toBeDefined();
    });

    act(() => {
      result.current.selectSession("c2");
    });
    await waitReady(result);

    await act(async () => {
      resolveOlder?.({
        items: [message("m1", "user", "c1 更早")],
        hasMore: false,
        nextBefore: null,
      });
      await Promise.resolve();
    });

    expect(result.current.activeSessionId).toBe("c2");
    expect(result.current.messages.map((item) => item.id)).toEqual(["x1"]);
  });

  it("should load the next page of sessions with offset pagination", async () => {
    const firstPage = Array.from({ length: 20 }, (_, index) => conversation(`c${index + 1}`));
    vi.mocked(listConversations)
      .mockResolvedValueOnce({ items: firstPage, total: 23 })
      .mockResolvedValueOnce({
        items: [conversation("c21"), conversation("c22"), conversation("c23")],
        total: 23,
      });

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);
    expect(result.current.hasMoreSessions).toBe(true);

    await act(async () => {
      result.current.loadMoreSessions();
    });
    await waitFor(() => {
      expect(result.current.sessions).toHaveLength(23);
    });

    expect(listConversations).toHaveBeenLastCalledWith("jwt-token", { limit: 20, offset: 20 });
    expect(result.current.hasMoreSessions).toBe(false);
  });
});

describe("useChat 流式问答", () => {
  it("should append user message, stream deltas, then apply the done payload", async () => {
    vi.mocked(listConversations).mockResolvedValue({ items: [conversation("c1")], total: 1 });
    vi.mocked(listMessages).mockResolvedValue({ items: [], hasMore: false, nextBefore: null });
    vi.mocked(streamChat).mockImplementation(async (_token, _body, handlers) => {
      handlers.onUserMessage?.({
        ...message("u1", "user", "账号被封怎么申诉？"),
        conversationId: "c1",
      });
      handlers.onDelta?.("先确认");
      handlers.onDelta?.("封禁原因");
      handlers.onDone?.({
        message: {
          ...message("a1", "assistant", "先确认封禁原因"),
          usage: { promptTokens: 9, completionTokens: 6, totalTokens: 15 },
        },
        conversation: conversation("c1", {
          title: "账号被封怎么申诉？",
          messageCount: 2,
          totalTokens: 115,
          updatedAt: "2027-01-02T00:00:00Z",
        }),
      });
    });

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);

    await act(async () => {
      result.current.sendMessage("账号被封怎么申诉？");
    });

    await waitFor(() => {
      expect(result.current.isStreaming).toBe(false);
      expect(result.current.messages).toHaveLength(2);
    });
    expect(result.current.messages.map((item) => item.id)).toEqual(["u1", "a1"]);
    expect(result.current.messages[1]?.usage?.totalTokens).toBe(15);
    expect(result.current.streamingContent).toBeNull();
    expect(result.current.activeSession?.title).toBe("账号被封怎么申诉？");
    expect(result.current.activeSession?.totalTokens).toBe(115);
  });

  it("should create a conversation on the first message sent from draft state", async () => {
    vi.mocked(listConversations).mockResolvedValue({ items: [], total: 0 });
    vi.mocked(streamChat).mockImplementation(async (_token, body, handlers) => {
      handlers.onUserMessage?.({
        ...message("u1", "user", "你好"),
        conversationId: body.conversationId,
      });
      handlers.onDone?.({
        message: { ...message("a1", "assistant", "你好呀"), conversationId: body.conversationId },
        conversation: conversation("c-new", { title: "你好", messageCount: 2, totalTokens: 20 }),
      });
    });

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);
    expect(result.current.activeSessionId).toBeNull();

    await act(async () => {
      result.current.sendMessage("你好");
    });
    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
    });

    expect(createConversation).toHaveBeenCalledWith("jwt-token", {
      viewerRole: "unspecified",
    });
    expect(streamChat).toHaveBeenCalledWith(
      "jwt-token",
      { conversationId: "c-new", content: "你好", viewerRole: "unspecified" },
      expect.anything(),
      expect.anything(),
    );
    expect(result.current.activeSessionId).toBe("c-new");
    expect(result.current.sessions.map((item) => item.id)).toEqual(["c-new"]);
    expect(result.current.activeSession?.title).toBe("你好");
  });

  it("should keep the partial answer locally when the user stops streaming", async () => {
    vi.mocked(listConversations).mockResolvedValue({ items: [conversation("c1")], total: 1 });
    vi.mocked(listMessages).mockResolvedValue({ items: [], hasMore: false, nextBefore: null });
    vi.mocked(streamChat).mockImplementation(
      (_token, _body, handlers, signal) =>
        new Promise<void>((_resolve, reject) => {
          handlers.onDelta?.("已经生成的一半");
          signal?.addEventListener("abort", () => {
            reject(new DOMException("The operation was aborted.", "AbortError"));
          });
        }),
    );

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);

    act(() => {
      result.current.sendMessage("讲讲找回流程");
    });
    await waitFor(() => {
      expect(result.current.streamingContent).toBe("已经生成的一半");
    });

    act(() => {
      result.current.stopStreaming();
    });
    await waitFor(() => {
      expect(result.current.isStreaming).toBe(false);
    });

    expect(result.current.error).toBeNull();
    expect(result.current.messages.at(-1)?.content).toBe("已经生成的一半");
  });

  it("should surface an SSE error and sync the persisted partial message from the server", async () => {
    vi.mocked(listConversations).mockResolvedValue({ items: [conversation("c1")], total: 1 });
    vi.mocked(listMessages)
      .mockResolvedValueOnce({ items: [], hasMore: false, nextBefore: null })
      .mockResolvedValueOnce({
        items: [message("u1", "user", "你好"), message("a1", "assistant", "半截回答")],
        hasMore: false,
        nextBefore: null,
      });
    vi.mocked(streamChat).mockImplementation(async (_token, _body, handlers) => {
      handlers.onUserMessage?.(message("u1", "user", "你好"));
      handlers.onDelta?.("半截回答");
      handlers.onError?.({ code: "llm_error", message: "上游模型限流，请稍后重试" });
    });

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);

    await act(async () => {
      result.current.sendMessage("你好");
    });

    await waitFor(() => {
      expect(result.current.error).toBe("上游模型限流，请稍后重试");
      expect(result.current.messages.map((item) => item.id)).toEqual(["u1", "a1"]);
    });
  });

  it("should show a 404 error when the active conversation was deleted on the server", async () => {
    vi.mocked(listConversations).mockResolvedValue({ items: [conversation("c1")], total: 1 });
    vi.mocked(listMessages).mockResolvedValue({ items: [], hasMore: false, nextBefore: null });
    vi.mocked(streamChat).mockRejectedValue(new ApiError(404, "会话不存在：c1"));

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);

    await act(async () => {
      result.current.sendMessage("还在吗");
    });

    await waitFor(() => {
      expect(result.current.error).toBe("会话不存在：c1");
    });
  });
});

describe("useChat 会话管理", () => {
  it("should enter draft state on new session without creating a conversation", async () => {
    vi.mocked(listConversations).mockResolvedValue({ items: [conversation("c1")], total: 1 });

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);
    expect(result.current.activeSessionId).toBe("c1");

    act(() => {
      result.current.startNewSession();
    });
    expect(result.current.activeSessionId).toBeNull();
    expect(result.current.messages).toEqual([]);

    // 已在草稿态再点一次：仍然不创建会话
    act(() => {
      result.current.startNewSession();
    });
    expect(createConversation).not.toHaveBeenCalled();
  });

  it("should rename a session and delete the active one with fallback to the next", async () => {
    vi.mocked(listConversations).mockResolvedValue({
      items: [conversation("c1"), conversation("c2")],
      total: 2,
    });
    vi.mocked(renameConversation).mockResolvedValue(conversation("c1", { title: "被改名了" }));

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);
    expect(result.current.activeSessionId).toBe("c1");

    await act(async () => {
      await result.current.renameSession("c1", "  被改名了  ");
    });
    expect(renameConversation).toHaveBeenCalledWith("jwt-token", "c1", "被改名了");
    expect(result.current.sessions.find((s) => s.id === "c1")?.title).toBe("被改名了");

    await act(async () => {
      await result.current.deleteSession("c1");
    });
    await waitReady(result);
    expect(deleteConversation).toHaveBeenCalledWith("jwt-token", "c1");
    expect(result.current.sessions.map((s) => s.id)).toEqual(["c2"]);
    expect(result.current.activeSessionId).toBe("c2");

    // 删掉最后一个会话后回到草稿态，不补建空会话
    await act(async () => {
      await result.current.deleteSession("c2");
    });
    await waitReady(result);
    expect(result.current.sessions).toEqual([]);
    expect(result.current.activeSessionId).toBeNull();
    expect(createConversation).not.toHaveBeenCalled();
  });
});

describe("useChat 咨询视角（F-18）", () => {
  it("should default to unspecified and send the chosen role with the chat request", async () => {
    const c1 = conversation("c1", { title: "交易纠纷" });
    vi.mocked(listConversations).mockResolvedValue({ items: [c1], total: 1 });
    vi.mocked(listMessages).mockResolvedValue({ items: [], hasMore: false, nextBefore: null });
    vi.mocked(streamChat).mockImplementation(async (_token, _body, handlers) => {
      handlers.onDone?.({
        message: { ...message("a1", "assistant", "卖家流程"), conversationId: "c1" },
        conversation: conversation("c1", { viewerRole: "seller" }),
      });
    });

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);
    expect(result.current.viewerRole).toBe("unspecified");

    act(() => {
      result.current.setViewerRole("seller");
    });
    await waitFor(() => {
      expect(updateConversationViewerRole).toHaveBeenCalledWith(
        "jwt-token",
        "c1",
        "交易纠纷",
        "seller",
      );
    });
    expect(result.current.viewerRole).toBe("seller");

    await act(async () => {
      result.current.sendMessage("账号被找回了怎么办");
    });
    expect(streamChat).toHaveBeenCalledWith(
      "jwt-token",
      { conversationId: "c1", content: "账号被找回了怎么办", viewerRole: "seller" },
      expect.anything(),
      expect.anything(),
    );
  });

  it("should carry the draft viewer role into conversation creation and the chat request", async () => {
    vi.mocked(listConversations).mockResolvedValue({ items: [], total: 0 });
    vi.mocked(createConversation).mockResolvedValue(
      conversation("c-new", { viewerRole: "buyer", messageCount: 0 }),
    );
    vi.mocked(streamChat).mockImplementation(async (_token, _body, handlers) => {
      handlers.onDone?.({
        message: { ...message("a1", "assistant", "买家流程"), conversationId: "c-new" },
        conversation: conversation("c-new", { viewerRole: "buyer" }),
      });
    });

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);
    expect(result.current.activeSessionId).toBeNull();

    act(() => {
      result.current.setViewerRole("buyer");
    });
    expect(result.current.viewerRole).toBe("buyer");

    await act(async () => {
      result.current.sendMessage("怎么申诉");
    });
    await waitFor(() => {
      expect(streamChat).toHaveBeenCalled();
    });
    expect(createConversation).toHaveBeenCalledWith("jwt-token", { viewerRole: "buyer" });
    expect(streamChat).toHaveBeenCalledWith(
      "jwt-token",
      { conversationId: "c-new", content: "怎么申诉", viewerRole: "buyer" },
      expect.anything(),
      expect.anything(),
    );
    expect(result.current.viewerRole).toBe("buyer");
  });

  it("should revert the role and show an error when the PATCH fails", async () => {
    vi.mocked(listConversations).mockResolvedValue({ items: [conversation("c1")], total: 1 });
    vi.mocked(updateConversationViewerRole).mockRejectedValue(new ApiError(500, "服务器开小差了"));

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);

    act(() => {
      result.current.setViewerRole("seller");
    });
    await waitFor(() => {
      expect(result.current.error).toBe("服务器开小差了");
      expect(result.current.viewerRole).toBe("unspecified");
    });
  });

  it("should reset the draft role to unspecified when starting a new session", async () => {
    vi.mocked(listConversations).mockResolvedValue({ items: [], total: 0 });

    const { result } = renderHook(() => useChat(), { wrapper });
    await waitReady(result);

    act(() => {
      result.current.setViewerRole("seller");
    });
    expect(result.current.viewerRole).toBe("seller");

    act(() => {
      result.current.startNewSession();
    });
    expect(result.current.viewerRole).toBe("unspecified");
  });
});
