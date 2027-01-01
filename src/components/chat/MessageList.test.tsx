import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";

import type { ChatMessage } from "@/api/chat-types";

import { MessageList } from "./MessageList";

beforeAll(() => {
  // use-stick-to-bottom 依赖 ResizeObserver / scrollTo，jsdom 未实现
  if (typeof globalThis.ResizeObserver === "undefined") {
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      value: class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    });
  }
  Object.defineProperty(Element.prototype, "scrollTo", {
    configurable: true,
    value: () => {},
  });
});

const MESSAGES: ChatMessage[] = [
  {
    id: "m1",
    sessionId: "s1",
    role: "user",
    content: "账号被封怎么申诉？",
    createdAt: "2026-12-31T00:00:00.000Z",
  },
  {
    id: "m2",
    sessionId: "s1",
    role: "assistant",
    content: "先确认封禁原因，再提交申诉。",
    createdAt: "2026-12-31T00:00:01.000Z",
    usage: { promptTokens: 8, completionTokens: 12, totalTokens: 20 },
  },
];

function makeProps(overrides: Partial<Parameters<typeof MessageList>[0]> = {}) {
  return {
    messages: MESSAGES,
    streamingContent: null,
    isLoading: false,
    canAsk: true,
    onQuickAsk: vi.fn(),
    ...overrides,
  };
}

describe("MessageList（AI Elements 会话）", () => {
  it("should render history messages in a log region with token usage", () => {
    render(<MessageList {...makeProps()} />);

    expect(screen.getByRole("log")).toBeInTheDocument();
    expect(screen.getByText("账号被封怎么申诉？")).toBeInTheDocument();
    expect(screen.getByText(/先确认封禁原因/)).toBeInTheDocument();
    expect(screen.getByText(/输入 8 · 输出 12 · 合计 20 tokens/)).toBeInTheDocument();
  });

  it("should show the streaming answer while it is being generated", () => {
    render(<MessageList {...makeProps({ streamingContent: "正在流式输出的回答片段" })} />);

    expect(screen.getByText(/正在流式输出的回答片段/)).toBeInTheDocument();
  });

  it("should show quick prompts for an empty session and trigger onQuickAsk", async () => {
    const onQuickAsk = vi.fn();
    const user = userEvent.setup();
    render(<MessageList {...makeProps({ messages: [], onQuickAsk })} />);

    expect(screen.getByText("还没有消息")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "账号被封怎么申诉？" }));

    expect(onQuickAsk).toHaveBeenCalledWith("账号被封怎么申诉？");
  });

  it("should disable quick prompts while the session is not ready", () => {
    render(<MessageList {...makeProps({ messages: [], canAsk: false })} />);

    expect(screen.getByRole("button", { name: "账号被封怎么申诉？" })).toBeDisabled();
  });
});
