"use client";

import { useCallback, useEffect, useState } from "react";
import { TriangleAlert } from "lucide-react";

import { getUsage, type ApiUsage } from "@/api/chat";
import { ApiError } from "@/api/http";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/components/providers/AuthProvider";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const USAGE_ITEM_LIMIT = 8;

interface UsageDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly conversationId: string | null;
  readonly conversationTitle?: string;
}

interface UsageState {
  /** 这份结果对应的请求标识（会话 id + 重试次数），和当前请求不一致就视为加载中 */
  readonly key: string;
  readonly usage: ApiUsage | null;
  readonly error: string | null;
}

function formatCost(cost: number): string {
  return `¥${cost.toFixed(4)}`;
}

/** 会话用量：GET /api/v1/usage?conversationId=... —— 汇总 + 最近调用明细 */
export function UsageDialog({
  open,
  onOpenChange,
  conversationId,
  conversationTitle,
}: UsageDialogProps) {
  const { user } = useAuth();
  const token = user?.token ?? "";
  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = `${conversationId ?? ""}:${reloadKey}`;
  const [state, setState] = useState<UsageState>({ key: "", usage: null, error: null });

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    if (!open || !conversationId || !token) {
      return;
    }
    let cancelled = false;
    getUsage(token, { conversationId, limit: USAGE_ITEM_LIMIT })
      .then((usage) => {
        if (!cancelled) {
          setState({ key: requestKey, usage, error: null });
        }
      })
      .catch((caught: unknown) => {
        if (cancelled) {
          return;
        }
        const message =
          caught instanceof ApiError
            ? caught.message
            : caught instanceof Error
              ? caught.message
              : "用量加载失败";
        setState({ key: requestKey, usage: null, error: message });
      });
    return () => {
      cancelled = true;
    };
  }, [open, conversationId, token, requestKey]);

  const isFresh = state.key === requestKey;
  const loading = open && Boolean(conversationId) && !isFresh;
  const usage = isFresh ? state.usage : null;
  const error = isFresh ? state.error : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-sans text-lg">会话用量</DialogTitle>
          <DialogDescription>
            {conversationTitle ? `「${conversationTitle}」` : "当前会话"}的模型调用次数、token
            与成本。
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
            <Skeleton className="h-24" />
          </div>
        ) : null}

        {error ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/40 p-3">
            <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
              <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
            <button type="button" className="text-sm underline" onClick={reload}>
              重试
            </button>
          </div>
        ) : null}

        {usage ? <UsageBody usage={usage} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function UsageBody({ usage }: { readonly usage: ApiUsage }) {
  const { summary, items } = usage;
  const stats = [
    { label: "调用次数", value: `${summary.callCount}` },
    { label: "成功 / 失败", value: `${summary.successCount} / ${summary.errorCount}` },
    { label: "输入 / 输出 tokens", value: `${summary.promptTokens} / ${summary.completionTokens}` },
    { label: "总 tokens / 成本", value: `${summary.totalTokens} / ${formatCost(summary.cost)}` },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-lg border border-border p-2.5">
            <p className="text-xs text-muted-foreground">{stat.label}</p>
            <p className="mt-1 text-sm font-medium tabular-nums">{stat.value}</p>
          </div>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">
          这个会话还没有模型调用记录。
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate text-foreground">
                  {item.model} · {item.promptTokens} → {item.completionTokens} tokens ·{" "}
                  {item.latencyMs} ms
                </p>
                <p className="mt-0.5 text-muted-foreground tabular-nums">
                  {formatDateTime(item.createdAt)} · {formatCost(item.cost)}
                  {item.retryCount > 0 ? ` · 重试 ${item.retryCount} 次` : ""}
                </p>
              </div>
              <Badge
                variant={item.status === "success" ? "secondary" : "destructive"}
                className={cn("shrink-0", item.status === "success" && "text-muted-foreground")}
              >
                {item.status === "success" ? "成功" : "失败"}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
