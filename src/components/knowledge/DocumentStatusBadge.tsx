import { CheckCircle2, Loader2, TriangleAlert, type LucideIcon } from "lucide-react";

import type { DocumentStatus } from "@/api/knowledge-types";
import { Badge } from "@/components/ui/badge";

interface StatusMeta {
  readonly label: string;
  readonly className: string;
  readonly Icon: LucideIcon;
}

const STATUS_META: Record<DocumentStatus, StatusMeta> = {
  processing: {
    label: "处理中",
    className: "bg-muted text-muted-foreground ring-border",
    Icon: Loader2,
  },
  ready: {
    label: "已就绪",
    className: "bg-success/10 text-success ring-success/25",
    Icon: CheckCircle2,
  },
  failed: {
    label: "失败",
    className: "bg-destructive/10 text-destructive ring-destructive/30",
    Icon: TriangleAlert,
  },
};

interface DocumentStatusBadgeProps {
  readonly status: DocumentStatus;
}

export function DocumentStatusBadge({ status }: DocumentStatusBadgeProps) {
  const { label, className, Icon } = STATUS_META[status];
  return (
    <Badge variant="outline" className={className}>
      <Icon aria-hidden="true" className={status === "processing" ? "animate-spin" : undefined} />
      {label}
    </Badge>
  );
}
