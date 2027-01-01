import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as ChatApi from "@/api/chat";

import { useChatStream, type ChatStreamCallbacks } from "./use-chat-stream";

vi.mock("@/api/chat", async (importOriginal) => {
  const actual = await importOriginal<typeof ChatApi>();
  return { ...actual, streamChat: vi.fn() };
});

import { streamChat } from "@/api/chat";

const T0 = "2027-01-01T00:00:00Z";

function makeCallbacks(overrides: Partial<ChatStreamCallbacks> = {}): ChatStreamCallbacks {
  return {
    onUserMessage: vi.fn(),
    onAssistantMessage: vi.fn(),
    onAbortPartial: vi.fn(),
    onDone: vi.fn(),
    onStreamError: vi.fn(),
    onRequestError: vi.fn(),
    onAborted: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useChatStream 打字机", () => {
  it("should reveal deltas progressively instead of dumping the whole chunk", async () => {
    let release: (() => void) | undefined;
    vi.mocked(streamChat).mockImplementation(async (_token, _body, handlers) => {
      handlers.onDelta?.("一二三四五六七八九十");
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    });

    const { result } = renderHook(() => useChatStream("jwt-token"));
    const callbacks = makeCallbacks();
    let pending: Promise<void> | undefined;
    await act(async () => {
      pending = result.current.send("c1", "你好", "unspecified", callbacks);
    });

    // 还没到第一个 tick：处于「等待首个字」的加载态
    expect(result.current.streamingContent).toBeNull();
    expect(result.current.isStreaming).toBe(true);

    await act(async () => {
      vi.advanceTimersByTime(28);
    });
    expect(result.current.streamingContent).toBe("一二");

    await act(async () => {
      vi.advanceTimersByTime(28);
    });
    expect(result.current.streamingContent).toBe("一二三四");

    await act(async () => {
      vi.advanceTimersByTime(28 * 10);
    });
    expect(result.current.streamingContent).toBe("一二三四五六七八九十");

    await act(async () => {
      release?.();
      await pending;
    });
  });

  it("should defer done finalization until the queue is fully typed out", async () => {
    const full = "一二三四五六七八";
    vi.mocked(streamChat).mockImplementation(async (_token, _body, handlers) => {
      handlers.onDelta?.(full);
      handlers.onDone?.({
        message: {
          id: "a1",
          conversationId: "c1",
          role: "assistant",
          content: full,
          citations: [],
          usage: null,
          createdAt: T0,
        },
        conversation: null,
      });
    });

    const { result } = renderHook(() => useChatStream("jwt-token"));
    const callbacks = makeCallbacks();
    await act(async () => {
      await result.current.send("c1", "你好", "unspecified", callbacks);
    });

    // SSE 已结束，但打字机还没吐完：收尾被推迟，不直接替换成整段
    expect(callbacks.onAssistantMessage).not.toHaveBeenCalled();
    expect(result.current.isStreaming).toBe(true);

    await act(async () => {
      vi.advanceTimersByTime(28);
    });
    expect(result.current.streamingContent).toBe("一二");
    expect(callbacks.onAssistantMessage).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(28 * 10);
    });
    expect(callbacks.onAssistantMessage).toHaveBeenCalledWith(
      expect.objectContaining({ id: "a1", content: full }),
    );
    expect(callbacks.onDone).toHaveBeenCalledWith(null, "c1");
    expect(result.current.streamingContent).toBeNull();
    expect(result.current.isStreaming).toBe(false);
  });

  it("should stop immediately on abort and keep the received partial text", async () => {
    vi.mocked(streamChat).mockImplementation(
      (_token, _body, handlers, signal) =>
        new Promise<void>((_resolve, reject) => {
          handlers.onDelta?.("半截回答文本");
          signal?.addEventListener("abort", () => {
            reject(new DOMException("The operation was aborted.", "AbortError"));
          });
        }),
    );

    const { result } = renderHook(() => useChatStream("jwt-token"));
    const callbacks = makeCallbacks();
    let pending: Promise<void> | undefined;
    await act(async () => {
      pending = result.current.send("c1", "你好", "unspecified", callbacks);
    });

    await act(async () => {
      vi.advanceTimersByTime(28);
    });
    expect(result.current.streamingContent).toBe("半截");

    act(() => {
      result.current.stop();
    });
    await act(async () => {
      await pending;
    });

    expect(callbacks.onAbortPartial).toHaveBeenCalledWith(
      expect.objectContaining({ content: "半截回答文本" }),
    );
    expect(result.current.streamingContent).toBeNull();
    expect(result.current.isStreaming).toBe(false);
  });

  it("should drop the typed buffer and report an SSE error event", async () => {
    vi.mocked(streamChat).mockImplementation(async (_token, _body, handlers) => {
      handlers.onDelta?.("半截");
      handlers.onError?.({ code: "llm_error", message: "上游超时" });
    });

    const { result } = renderHook(() => useChatStream("jwt-token"));
    const callbacks = makeCallbacks();
    await act(async () => {
      await result.current.send("c1", "你好", "unspecified", callbacks);
    });

    expect(callbacks.onStreamError).toHaveBeenCalledWith("上游超时", "c1");
    expect(result.current.streamingContent).toBeNull();
    expect(result.current.isStreaming).toBe(false);
  });
});
