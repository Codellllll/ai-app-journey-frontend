export type CapabilityStatus = "done" | "active" | "planned";

export interface Capability {
  readonly id: string;
  readonly phase: string;
  readonly title: string;
  readonly detail: string;
  readonly status: CapabilityStatus;
}

export interface ChecklistTask {
  readonly id: string;
  readonly label: string;
  /** 初始化时是否已完成；用户可在页面上改动 */
  readonly done: boolean;
}

/** 客服工作台接入清单（按前后端联调顺序排列） */
export const CHECKLIST_TASKS: readonly ChecklistTask[] = [
  { id: "scaffold", label: "前端工程与设计 token 就位", done: true },
  { id: "sessions", label: "会话列表与历史消息", done: false },
  { id: "streaming", label: "流式回答渲染（SSE 增量输出，可中断）", done: false },
  { id: "documents", label: "文档上传与入库状态查看", done: false },
  { id: "citations", label: "引用出处点击并高亮原文片段", done: false },
  { id: "integration", label: "与 FastAPI 后端接口联调", done: false },
];

/** 能力路线，对应后端 P0 → P2 阶段 */
export const CAPABILITIES: readonly Capability[] = [
  {
    id: "foundation",
    phase: "基建",
    title: "工作台脚手架",
    detail: "Next.js 16、严格 TypeScript、Tailwind 设计 token、lint 与单测一条命令跑通。",
    status: "done",
  },
  {
    id: "chat",
    phase: "P0",
    title: "客服问答（流式）",
    detail: "带鉴权的会话、流式回答渲染、历史消息与 token 统计展示。",
    status: "active",
  },
  {
    id: "knowledge",
    phase: "P1",
    title: "文档知识库",
    detail: "上传游戏账号交易与找回规则文档，查看切片与入库状态。",
    status: "planned",
  },
  {
    id: "citations",
    phase: "P1",
    title: "出处引用",
    detail: "回答附带来源片段，点击后定位到原文并高亮，避免客服答非所问。",
    status: "planned",
  },
  {
    id: "agent",
    phase: "P2",
    title: "工具调用 Agent",
    detail: "对接封禁查询、订单查询等工具，渲染调用步骤与结果。",
    status: "planned",
  },
];

export const REPO_LINKS = {
  frontend: "https://github.com/Codellllll/ai-app-journey-frontend",
  backend: "https://github.com/Codellllll/ai-app-journey-backend",
} as const;
