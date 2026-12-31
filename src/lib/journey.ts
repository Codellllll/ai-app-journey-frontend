export type MilestoneStatus = "done" | "active" | "planned";

export interface Milestone {
  readonly id: string;
  readonly week: string;
  readonly title: string;
  readonly detail: string;
  readonly status: MilestoneStatus;
}

export interface WeekTask {
  readonly id: string;
  readonly label: string;
  /** 初始化时是否已完成；用户可在页面上改动 */
  readonly done: boolean;
}

/** 第 1 周脚手架清单（与 AGENTS.md 的初始化步骤对应） */
export const WEEK_TASKS: readonly WeekTask[] = [
  { id: "scaffold", label: "初始化 Next.js 16 + TypeScript + Tailwind 脚手架", done: true },
  { id: "lint", label: "接入 ESLint / Prettier / Vitest 与 pnpm check", done: true },
  { id: "tokens", label: "建立设计 token 与基础布局", done: true },
  { id: "env", label: "补齐 .env.example 与接口地址约定", done: false },
  { id: "docs", label: "整理 AGENTS.md 项目约定与目录结构", done: false },
  { id: "commit", label: "提交首个 feat 提交并推送远端", done: false },
];

/** 12 周能力路线，对应 README 的项目路线 */
export const MILESTONES: readonly Milestone[] = [
  {
    id: "foundation",
    week: "第 1 周",
    title: "脚手架与工程规范",
    detail: "Next.js 16 App Router、严格 TypeScript、设计 token、lint 与单测一条命令跑通。",
    status: "done",
  },
  {
    id: "chat",
    week: "第 2–4 周",
    title: "流式聊天界面",
    detail: "SSE 流式渲染、会话列表与历史消息，处理中断与重连。",
    status: "active",
  },
  {
    id: "documents",
    week: "第 5–7 周",
    title: "文档管理",
    detail: "上传文档、查看切片与入库状态，失败可重试。",
    status: "planned",
  },
  {
    id: "citations",
    week: "第 8–10 周",
    title: "出处引用",
    detail: "回答里的引用可点击，高亮原文片段并定位来源文档。",
    status: "planned",
  },
  {
    id: "agents",
    week: "第 11–12 周",
    title: "工具调用与联调",
    detail: "对接后端 Function Calling 能力，补全评测报告页面。",
    status: "planned",
  },
];

export const REPO_LINKS = {
  frontend: "https://github.com/Codellllll/ai-app-journey-frontend",
  backend: "https://github.com/Codellllll/ai-app-journey-backend",
} as const;
