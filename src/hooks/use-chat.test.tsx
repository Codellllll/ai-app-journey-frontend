import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useChat } from "./use-chat";

type ChatResult = { readonly current: ReturnType<typeof useChat> };

async function waitIdle(result: ChatResult) {
  await waitFor(() => {
    expect(result.current.isLoading).toBe(false);
  });
}

function blankSessions(result: ChatResult) {
  return result.current.sessions.filter((session) => session.messageCount === 0);
}

describe("useChat 新建会话", () => {
  it("should reuse the blank session instead of adding another one", async () => {
    const { result } = renderHook(() => useChat());
    await waitIdle(result);
    const initialCount = result.current.sessions.length;

    await act(async () => {
      result.current.startNewSession();
    });
    await waitFor(() => {
      expect(result.current.sessions.length).toBe(initialCount + 1);
    });
    const blankId = result.current.activeSessionId;

    await act(async () => {
      result.current.startNewSession();
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.sessions.length).toBe(initialCount + 1);
    expect(result.current.activeSessionId).toBe(blankId);
  });

  it("should keep a single blank session when new-session is clicked twice in a row", async () => {
    const { result } = renderHook(() => useChat());
    await waitIdle(result);
    const historySession = result.current.sessions.find((session) => session.messageCount > 0);
    expect(historySession).toBeDefined();
    if (!historySession) {
      return;
    }
    await act(async () => {
      result.current.selectSession(historySession.id);
    });
    await waitIdle(result);

    await act(async () => {
      result.current.startNewSession();
      result.current.startNewSession();
    });
    await waitFor(() => {
      expect(result.current.activeSession?.messageCount).toBe(0);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
    });

    expect(blankSessions(result)).toHaveLength(1);
  });
});
