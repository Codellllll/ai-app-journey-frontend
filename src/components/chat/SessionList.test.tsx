import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ChatSession } from "@/api/chat-types";

import { SessionList } from "./SessionList";

const T = "2027-01-01T00:00:00Z";

const SESSIONS: ChatSession[] = [
  {
    id: "c1",
    title: "账号被封怎么申诉",
    createdAt: T,
    updatedAt: T,
    messageCount: 2,
    totalTokens: 176,
    viewerRole: "unspecified",
  },
  {
    id: "c2",
    title: "新会话",
    createdAt: T,
    updatedAt: T,
    messageCount: 0,
    totalTokens: 0,
    viewerRole: "unspecified",
  },
];

function renderSidebar(overrides: Partial<Parameters<typeof SessionList>[0]> = {}) {
  return render(
    <SessionList
      variant="sidebar"
      sessions={SESSIONS}
      activeSessionId="c2"
      onSelect={vi.fn()}
      onCreate={vi.fn()}
      {...overrides}
    />,
  );
}

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, "animate");
});

describe("SessionList", () => {
  it("should render session title, stats and mark the active one", () => {
    renderSidebar();

    expect(screen.getByText("账号被封怎么申诉")).toBeInTheDocument();
    expect(screen.getByText("2 条消息 · 176 tokens")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /新会话/ })).toHaveAttribute("aria-current", "true");
  });

  it("should show the action menu only for sessions that already have messages", () => {
    renderSidebar();

    expect(screen.getByRole("button", { name: "会话操作：账号被封怎么申诉" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "会话操作：新会话" })).not.toBeInTheDocument();
  });

  it("should keep the action trigger inside the same row container as the session button", () => {
    renderSidebar();

    const trigger = screen.getByRole("button", { name: "会话操作：账号被封怎么申诉" });
    const sessionButton = screen.getByRole("button", { name: /^账号被封怎么申诉/ });
    expect(trigger.parentElement).toBe(sessionButton.parentElement);
  });

  it("should show an empty hint instead of a phantom new chat when there is no history", () => {
    renderSidebar({ sessions: [], activeSessionId: null });

    expect(screen.getByText("还没有历史会话")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /会话操作/ })).not.toBeInTheDocument();
  });

  it("should show the load-more button only when more sessions exist", () => {
    const { rerender } = renderSidebar({ hasMore: true, onLoadMore: vi.fn() });
    expect(screen.getByRole("button", { name: "加载更多会话" })).toBeInTheDocument();

    rerender(
      <SessionList
        variant="sidebar"
        sessions={SESSIONS}
        activeSessionId="c2"
        onSelect={vi.fn()}
        onCreate={vi.fn()}
        hasMore={false}
      />,
    );
    expect(screen.queryByRole("button", { name: "加载更多会话" })).not.toBeInTheDocument();
  });

  it("should trigger the title marquee from hovering the whole row, not just the title", async () => {
    // jsdom 没有 Web Animations API，补一个空实现让标题走正常轮播分支
    Object.defineProperty(Element.prototype, "animate", {
      configurable: true,
      writable: true,
      value: vi.fn(() => ({ cancel: vi.fn() })),
    });
    const user = userEvent.setup();
    renderSidebar();
    const sessionButton = screen.getByRole("button", { name: /^账号被封怎么申诉/ });
    const row = sessionButton.parentElement;
    if (!row) throw new Error("会话行容器不存在");
    const title = screen.getByText("账号被封怎么申诉");

    expect(title).not.toHaveClass("w-max");
    await user.hover(row);
    expect(title).toHaveClass("w-max");
    await user.unhover(row);
    expect(title).not.toHaveClass("w-max");
  });
});
