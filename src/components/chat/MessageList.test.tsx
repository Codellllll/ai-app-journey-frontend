import { fireEvent, render, screen } from "@testing-library/react";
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
    isAwaitingReply: false,
    hasOlder: false,
    isLoadingOlder: false,
    onLoadOlder: vi.fn(),
    ...overrides,
  };
}

function getScroller(container: HTMLElement): HTMLElement {
  const scroller = container.querySelector<HTMLElement>(".scroll-fade-y");
  if (!scroller) {
    throw new Error("找不到消息滚动容器");
  }
  return scroller;
}

describe("MessageList（AI Elements 会话）", () => {
  it("should render history messages in a log region with token usage", () => {
    render(<MessageList {...makeProps()} />);

    expect(screen.getByRole("log")).toBeInTheDocument();
    expect(screen.getByText("账号被封怎么申诉？")).toBeInTheDocument();
    expect(screen.getByText(/先确认封禁原因/)).toBeInTheDocument();
    expect(screen.getByText(/输入 8 · 输出 12 · 合计 20 tokens/)).toBeInTheDocument();
  });

  it("should show a thinking indicator while waiting for the first token", () => {
    render(<MessageList {...makeProps({ isAwaitingReply: true })} />);

    expect(screen.getByRole("status")).toHaveTextContent("正在思考…");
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

  it("should request older messages when the list is scrolled to the top", () => {
    const onLoadOlder = vi.fn();
    const { container } = render(<MessageList {...makeProps({ hasOlder: true, onLoadOlder })} />);
    expect(screen.getByText("上滑加载更早的消息")).toBeInTheDocument();

    const scroller = getScroller(container);
    // 切会话后 use-stick-to-bottom 先把视口滚到底部（> 阈值）才算「已就位」，这里先模拟这一步
    scroller.scrollTop = 300;
    fireEvent.scroll(scroller);
    expect(onLoadOlder).not.toHaveBeenCalled();

    scroller.scrollTop = 10;
    fireEvent.scroll(scroller);

    expect(onLoadOlder).toHaveBeenCalledTimes(1);
  });

  it("should ignore scroll events during the initial scroll to bottom", () => {
    const onLoadOlder = vi.fn();
    const { container } = render(<MessageList {...makeProps({ hasOlder: true, onLoadOlder })} />);
    const scroller = getScroller(container);

    scroller.scrollTop = 0;
    fireEvent.scroll(scroller);

    expect(onLoadOlder).not.toHaveBeenCalled();
  });

  it("should not request older messages when there is nothing older or a request is in flight", () => {
    const onLoadOlder = vi.fn();
    const { container, rerender } = render(
      <MessageList {...makeProps({ hasOlder: false, onLoadOlder })} />,
    );
    const scroller = getScroller(container);
    scroller.scrollTop = 300;
    fireEvent.scroll(scroller);
    scroller.scrollTop = 0;
    fireEvent.scroll(scroller);
    expect(onLoadOlder).not.toHaveBeenCalled();

    rerender(<MessageList {...makeProps({ hasOlder: true, isLoadingOlder: true, onLoadOlder })} />);
    fireEvent.scroll(scroller);
    expect(onLoadOlder).not.toHaveBeenCalled();
    expect(screen.getByText("正在加载更早的消息…")).toBeInTheDocument();
  });

  it("should keep the viewport anchored on the same message after older messages are prepended", () => {
    const { container, rerender } = render(
      <MessageList {...makeProps({ messages: MESSAGES.slice(1), hasOlder: true })} />,
    );
    const scroller = getScroller(container);
    let height = 1000;
    Object.defineProperty(scroller, "scrollHeight", {
      configurable: true,
      get: () => height,
    });
    scroller.scrollTop = 300;
    fireEvent.scroll(scroller);
    scroller.scrollTop = 20;
    fireEvent.scroll(scroller);

    height = 1600;
    rerender(<MessageList {...makeProps({ messages: MESSAGES, hasOlder: false })} />);

    // 新增高度 600 被补偿回 scrollTop：20 + (1600 - 1000)
    expect(scroller.scrollTop).toBe(620);
  });

  it("should not touch scrollTop when messages are appended at the bottom", () => {
    const { container, rerender } = render(<MessageList {...makeProps()} />);
    const scroller = getScroller(container);
    Object.defineProperty(scroller, "scrollHeight", {
      configurable: true,
      get: () => 1200,
    });
    scroller.scrollTop = 300;
    fireEvent.scroll(scroller);

    rerender(
      <MessageList
        {...makeProps({
          messages: [
            ...MESSAGES,
            {
              id: "m3",
              sessionId: "s1",
              role: "assistant",
              content: "新回复",
              createdAt: "2026-12-31T00:00:02.000Z",
            },
          ],
        })}
      />,
    );

    expect(scroller.scrollTop).toBe(300);
  });
});
