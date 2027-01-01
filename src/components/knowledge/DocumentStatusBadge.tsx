import { CheckCircle2, Loader2, TriangleAlert, type LucideIcon } from "lucide-react";
import type { VariantProps } from "class-variance-authority";

import type { DocumentStatus } from "@/api/knowledge-types";
import { Badge } from "@/components/ui/badge";

type BadgeVariant = NonNullable<VariantProps<typeof Badge>["variant"]>;

interface StatusMeta {
  readonly label: string;
  readonly variant: BadgeVariant;
  readonly className?: string;
  readonly Icon: LucideIcon;
}

const STATUS_META: Record<DocumentStatus, StatusMeta> = {
  processing: {
    label: "处理中",
    variant: "outline",
    className: "text-muted-foreground",
    Icon: Loader2,
  },
  ready: {
    label: "已就绪",
    variant: "secondary",
    Icon: CheckCircle2,
  },
  failed: {
    label: "失败",
    variant: "destructive",
    Icon: TriangleAlert,
  },
};

interface DocumentStatusBadgeProps {
  readonly status: DocumentStatus;
}

export function DocumentStatusBadge({ status }: DocumentStatusBadgeProps) {
  const { label, variant, className, Icon } = STATUS_META[status];
  return (
    <Badge variant={variant} className={className}>
      <Icon aria-hidden="true" className={status === "processing" ? "animate-spin" : undefined} />
      {label}
    </Badge>
  );
}
