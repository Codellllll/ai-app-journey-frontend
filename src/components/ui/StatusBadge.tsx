import { Badge } from "@/components/ui/badge";
import type { CapabilityStatus } from "@/lib/workbench";

const STATUS_LABEL: Record<CapabilityStatus, string> = {
  done: "已就绪",
  active: "开发中",
  planned: "待开始",
};

const STATUS_STYLE: Record<CapabilityStatus, string> = {
  done: "bg-success/10 text-success ring-success/25",
  active: "bg-warn/10 text-warn ring-warn/30",
  planned: "text-muted-foreground ring-border",
};

interface StatusBadgeProps {
  status: CapabilityStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <Badge variant="outline" className={STATUS_STYLE[status]}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}
