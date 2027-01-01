import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ChatMessage } from "@/api/chat-types";

import { MessageList } from "./MessageList";

const HISTORY: ChatMessage[] = [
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
    content: "先确认封禁原因…",
    createdAt: "2026-12-31T00:00:01.000Z",
  },
];

interface ScrollMetrics {
  readonly scrollHeight: number;
  readonly clientHeight: number;
}

/** jsdom 不实现布局，用 WeakMap 给滚动容器注入尺寸 */
const scrollMetrics = new WeakMap<HTMLElement, ScrollMetrics>();

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
    configurable: true,
    get(this: HTMLElement) {
      return scrollMetrics.get(this)?.scrollHeight ?? 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get(this: HTMLElement) {
      return scrollMetrics.get(this)?.clientHeight ?? 0;
    },
  });
});

function getScroller(): HTMLElement {
  const scroller = document.querySelector<HTMLElement>('[aria-live="polite"]');
  if (!scroller) {
    throw new Error("找不到消息滚动容器");
  }
  return scroller;
}

function setScrollMetrics(scroller: HTMLElement, scrollHeight: number, clientHeight: number) {
  scrollMetrics.set(scroller, { scrollHeight, clientHeight });
}

function makeProps(streamingContent: string | null, messages: ChatMessage[] = HISTORY) {
  return {
    messages,
    streamingContent,
    isLoading: false,
    canAsk: true,
    onQuickAsk: vi.fn(),
  };
}

describe("MessageList 滚动跟随", () => {
  it("should keep following the bottom while streaming when the user has not scrolled", () => {
    const { rerender } = render(<MessageList {...makeProps("先确认封禁原因")} />);
    const scroller = getScroller();

    setScrollMetrics(scroller, 1400, 300);
    rerender(<MessageList {...makeProps("先确认封禁原因，再提交申诉")} />);
    expect(scroller.scrollTop).toBe(1400);

    setScrollMetrics(scroller, 1700, 300);
    rerender(<MessageList {...makeProps("先确认封禁原因，再提交申诉，审核约 1-3 天")} />);
    expect(scroller.scrollTop).toBe(1700);
  });

  it("should stop following once the user scrolls up during streaming", async () => {
    const { rerender } = render(<MessageList {...makeProps("先确认封禁原因")} />);
    const scroller = getScroller();
    setScrollMetrics(scroller, 1000, 300);

    // 用户向上滚动
    scroller.scrollTop = 200;
    fireEvent.scroll(scroller);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeInTheDocument();

    // 回答继续生成，滚动位置不应再被拉到底部
    setScrollMetrics(scroller, 1400, 300);
    rerender(<MessageList {...makeProps("先确认封禁原因，再提交申诉")} />);
    expect(scroller.scrollTop).toBe(200);

    // 点「回到底部」后恢复跟随
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "回到底部" }));
    expect(scroller.scrollTop).toBe(1400);
    expect(screen.queryByRole("button", { name: "回到底部" })).not.toBeInTheDocument();

    setScrollMetrics(scroller, 1600, 300);
    rerender(<MessageList {...makeProps("先确认封禁原因，再提交申诉，审核约 1-3 天")} />);
    expect(scroller.scrollTop).toBe(1600);
  });

  it("should resume following after the user scrolls back to the bottom", () => {
    const { rerender } = render(<MessageList {...makeProps("先确认封禁原因")} />);
    const scroller = getScroller();
    setScrollMetrics(scroller, 1000, 300);

    scroller.scrollTop = 200;
    fireEvent.scroll(scroller);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeInTheDocument();

    // 用户自己滚回底部（1000 - 700 - 300 = 0 距离）
    scroller.scrollTop = 700;
    fireEvent.scroll(scroller);
    expect(screen.queryByRole("button", { name: "回到底部" })).not.toBeInTheDocument();

    setScrollMetrics(scroller, 1500, 300);
    rerender(<MessageList {...makeProps("先确认封禁原因，再提交申诉")} />);
    expect(scroller.scrollTop).toBe(1500);
  });

  it("should jump to bottom when the user sends a new message from a scrolled position", () => {
    const { rerender } = render(<MessageList {...makeProps(null)} />);
    const scroller = getScroller();
    setScrollMetrics(scroller, 1000, 300);

    scroller.scrollTop = 200;
    fireEvent.scroll(scroller);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeInTheDocument();

    const nextMessages: ChatMessage[] = [
      ...HISTORY,
      {
        id: "m3",
        sessionId: "s1",
        role: "user",
        content: "那申诉被驳回怎么办？",
        createdAt: "2026-12-31T00:00:05.000Z",
      },
    ];
    setScrollMetrics(scroller, 1800, 300);
    rerender(<MessageList {...makeProps(null, nextMessages)} />);

    expect(scroller.scrollTop).toBe(1800);
  });

  it("should jump to bottom when the send also starts streaming in the same batch", () => {
    const { rerender } = render(<MessageList {...makeProps(null)} />);
    const scroller = getScroller();
    setScrollMetrics(scroller, 1000, 300);

    scroller.scrollTop = 200;
    fireEvent.scroll(scroller);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeInTheDocument();

    const nextMessages: ChatMessage[] = [
      ...HISTORY,
      {
        id: "m4",
        sessionId: "s1",
        role: "user",
        content: "申诉驳回后怎么处理？",
        createdAt: "2026-12-31T00:00:09.000Z",
      },
    ];
    // 真实场景：useChat 里 setMessages 与 setStreamingContent("") 同一批更新
    setScrollMetrics(scroller, 2000, 300);
    rerender(<MessageList {...makeProps("", nextMessages)} />);

    expect(scroller.scrollTop).toBe(2000);
  });
});
