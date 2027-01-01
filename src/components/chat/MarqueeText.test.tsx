import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MarqueeText } from "./MarqueeText";

const LONG_TEXT = "这是一个很长很长的会话标题，侧栏一行根本放不下，需要悬停滚动才能看完整";

const VIEWPORT_WIDTH = 200;
const TEXT_WIDTH = 500;

const animateMock =
  vi.fn<(keyframes: Keyframe[], options: KeyframeAnimationOptions) => { cancel: () => void }>();
const cancelMock = vi.fn();

function getViewport(container: HTMLElement): HTMLElement {
  const viewport = container.firstElementChild;
  if (!(viewport instanceof HTMLElement)) throw new Error("MarqueeText 没有渲染出 viewport");
  return viewport;
}

function getContent(viewport: HTMLElement): HTMLElement {
  const content = viewport.firstElementChild;
  if (!(content instanceof HTMLElement)) throw new Error("MarqueeText 没有渲染出 content");
  return content;
}

/** jsdom 没有布局，手动给元素指定尺寸 */
function setSize(element: Element, sizes: { clientWidth?: number; scrollWidth?: number }) {
  for (const [key, value] of Object.entries(sizes)) {
    Object.defineProperty(element, key, { configurable: true, value });
  }
}

beforeEach(() => {
  animateMock.mockReset();
  cancelMock.mockReset();
  animateMock.mockReturnValue({ cancel: cancelMock });
  // 模拟浏览器 Web Animations API
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    writable: true,
    value: animateMock,
  });
});

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, "animate");
  vi.unstubAllGlobals();
});

function renderMarquee(isActive = false, textWidth = TEXT_WIDTH) {
  const utils = render(<MarqueeText text={LONG_TEXT} className="text-sm" isActive={isActive} />);
  const viewport = getViewport(utils.container);
  const content = getContent(viewport);
  setSize(viewport, { clientWidth: VIEWPORT_WIDTH });
  setSize(content, { scrollWidth: textWidth });
  const setActive = (active: boolean) =>
    utils.rerender(<MarqueeText text={LONG_TEXT} className="text-sm" isActive={active} />);
  return { ...utils, viewport, content, setActive };
}

describe("MarqueeText", () => {
  it("should render the full title as single-line truncated text", () => {
    const { viewport, content } = renderMarquee();

    expect(screen.getByText(LONG_TEXT)).toBeInTheDocument();
    expect(viewport).toHaveClass("overflow-hidden", "whitespace-nowrap");
    expect(content).toHaveClass("truncate");
    expect(content).not.toHaveClass("w-max");
    expect(animateMock).not.toHaveBeenCalled();
  });

  it("should scroll the overflowing title while active and reset when inactive", () => {
    const { content, setActive } = renderMarquee();

    setActive(true);

    expect(animateMock).toHaveBeenCalledTimes(1);
    const call = animateMock.mock.calls[0];
    if (!call) throw new Error("animate 没有被调用");
    const [keyframes, options] = call;
    expect(keyframes.some((frame) => frame.transform === "translateX(-300px)")).toBe(true);
    expect(keyframes[keyframes.length - 1]).toMatchObject({ transform: "translateX(0)" });
    expect(options.iterations).toBe(Infinity);
    expect(options.duration).toBeGreaterThan(0);
    expect(content).toHaveClass("w-max");

    setActive(false);

    expect(cancelMock).toHaveBeenCalledTimes(1);
    expect(content).not.toHaveClass("w-max");
  });

  it("should not scroll when the title already fits", () => {
    const { setActive } = renderMarquee(false, VIEWPORT_WIDTH - 10);

    setActive(true);

    expect(animateMock).not.toHaveBeenCalled();
  });

  it("should cancel the running animation on unmount", () => {
    const { setActive, unmount } = renderMarquee();

    setActive(true);
    unmount();

    expect(cancelMock).toHaveBeenCalledTimes(1);
  });

  it("should fall back to the native title when reduced motion is preferred", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") }));
    const { viewport, content, setActive } = renderMarquee();

    setActive(true);

    expect(animateMock).not.toHaveBeenCalled();
    expect(content).not.toHaveClass("w-max");
    expect(viewport).toHaveAttribute("title", LONG_TEXT);
  });
});
