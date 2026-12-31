import type { CapabilityStatus } from "@/lib/workbench";

const STATUS_LABEL: Record<CapabilityStatus, string> = {
  done: "已就绪",
  active: "开发中",
  planned: "待开始",
};

const STATUS_STYLE: Record<CapabilityStatus, string> = {
  done: "border-accent/25 bg-accent-soft text-accent-ink",
  active: "border-warn/35 bg-warn/10 text-warn",
  planned: "border-line bg-surface text-ink-muted",
};

interface StatusBadgeProps {
  status: CapabilityStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-control border px-2 py-0.5 text-xs leading-5 font-medium ${STATUS_STYLE[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
