"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { normalizeViewerRole, VIEWER_ROLE_OPTIONS, type ViewerRole } from "@/lib/viewer-role";

interface ViewerRoleSelectProps {
  readonly value: ViewerRole;
  readonly onChange: (role: ViewerRole) => void;
  readonly disabled?: boolean;
}

/**
 * 咨询视角切换（F-18）：未指定 / 买家 / 卖家，默认未指定。
 * 坐席选定后，后续问答请求会带上 viewerRole，回答只给该方流程。
 */
export function ViewerRoleSelect({ value, onChange, disabled = false }: ViewerRoleSelectProps) {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <span
        id="viewer-role-label"
        className="hidden text-xs whitespace-nowrap text-muted-foreground sm:inline"
      >
        视角
      </span>
      <Select
        value={value}
        onValueChange={(next) => onChange(normalizeViewerRole(next))}
        disabled={disabled}
      >
        <SelectTrigger size="sm" aria-labelledby="viewer-role-label" className="w-[84px] text-xs">
          <SelectValue placeholder="未指定" />
        </SelectTrigger>
        <SelectContent>
          {VIEWER_ROLE_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value} className="text-xs">
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
