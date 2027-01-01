import { Badge } from "@/components/ui/badge";
import type { CapabilityStatus } from "@/lib/workbench";

const STATUS_LABEL: Record<CapabilityStatus, string> = {
  done: "已就绪",
  active: "开发中",
  planned: "待开始",
};

const STATUS_VARIANT: Record<CapabilityStatus, "secondary" | "default" | "outline"> = {
  done: "secondary",
  active: "default",
  planned: "outline",
};

interface StatusBadgeProps {
  status: CapabilityStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  return <Badge variant={STATUS_VARIANT[status]}>{STATUS_LABEL[status]}</Badge>;
}
