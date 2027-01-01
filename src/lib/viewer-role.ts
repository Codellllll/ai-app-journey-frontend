export type ViewerRole = "unspecified" | "buyer" | "seller";

/** 默认未指定：不猜咨询方身份，未指定时由后端按双视角处理（F-18） */
export const DEFAULT_VIEWER_ROLE: ViewerRole = "unspecified";

export const VIEWER_ROLE_LABELS: Readonly<Record<ViewerRole, string>> = {
  unspecified: "未指定",
  buyer: "买家",
  seller: "卖家",
};

export const VIEWER_ROLE_OPTIONS: readonly {
  readonly value: ViewerRole;
  readonly label: string;
}[] = [
  { value: "unspecified", label: VIEWER_ROLE_LABELS.unspecified },
  { value: "buyer", label: VIEWER_ROLE_LABELS.buyer },
  { value: "seller", label: VIEWER_ROLE_LABELS.seller },
];

export function normalizeViewerRole(value: string | null | undefined): ViewerRole {
  return value === "buyer" || value === "seller" ? value : DEFAULT_VIEWER_ROLE;
}
