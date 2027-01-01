"use client";

import { useEffect, useRef } from "react";
import { cn } from "cn";

interface MarqueeTextProps {
  readonly text: string;
  readonly className?: string;
  /** 触发态（由外层容器悬停控制）：为 true 且文本溢出时开始往返滚动，变 false 复位 */
  readonly isActive: boolean;
}

/** 轮播速度（px/秒） */
const MARQUEE_SPEED_PX_PER_SECOND = 48;
/** 起点、终点、回到起点后各停顿多久（ms） */
const MARQUEE_PAUSE_MS = 800;

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

interface MarqueeTrack {
  readonly keyframes: Keyframe[];
  /** 一轮总时长（ms） */
  readonly durationMs: number;
}

/** 起点停一下 → 缓动滚到末尾停一下 → 缓动滚回起点停一下，循环往复 */
function buildMarqueeTrack(distance: number): MarqueeTrack {
  const travelMs = (distance / MARQUEE_SPEED_PX_PER_SECOND) * 1000;
  const durationMs = travelMs * 2 + MARQUEE_PAUSE_MS * 3;
  const end = `translateX(-${distance}px)`;
  const pauseEnd = MARQUEE_PAUSE_MS / durationMs;
  const travelEnd = (MARQUEE_PAUSE_MS + travelMs) / durationMs;
  const farPauseEnd = (MARQUEE_PAUSE_MS * 2 + travelMs) / durationMs;
  const backEnd = (MARQUEE_PAUSE_MS * 2 + travelMs * 2) / durationMs;
  return {
    durationMs,
    keyframes: [
      { transform: "translateX(0)", offset: 0 },
      { transform: "translateX(0)", offset: pauseEnd, easing: "ease-in-out" },
      { transform: end, offset: travelEnd },
      { transform: end, offset: farPauseEnd, easing: "ease-in-out" },
      { transform: "translateX(0)", offset: backEnd },
      { transform: "translateX(0)", offset: 1 },
    ],
  };
}

/**
 * 单行截断文本：处于触发态且放不下时自动往返滚动，离开触发态复位。
 * 不溢出时不滚动；用户开启「减少动态效果」时也不滚动，悬停以原生 title 兜底。
 */
export function MarqueeText({ text, className, isActive }: MarqueeTextProps) {
  const viewportRef = useRef<HTMLSpanElement>(null);
  const contentRef = useRef<HTMLSpanElement>(null);
  const isReducedMotion = isActive && prefersReducedMotion();
  const isScrolling = isActive && !isReducedMotion;

  useEffect(() => {
    if (!isScrolling) return;
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;

    // 内层被截断时 scrollWidth 仍是完整文本宽度，溢出量 = 文本宽 - 可视宽
    const distance = content.scrollWidth - viewport.clientWidth;
    if (distance <= 0) return;
    if (typeof content.animate !== "function") return;

    const track = buildMarqueeTrack(distance);
    const animation = content.animate(track.keyframes, {
      duration: track.durationMs,
      iterations: Infinity,
    });
    return () => animation.cancel();
  }, [isScrolling, text]);

  return (
    <span
      ref={viewportRef}
      title={isReducedMotion ? text : undefined}
      className={cn("block overflow-hidden whitespace-nowrap", className)}
    >
      <span ref={contentRef} className={cn("block truncate", isScrolling && "w-max")}>
        {text}
      </span>
    </span>
  );
}
