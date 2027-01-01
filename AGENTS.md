<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# 大前端项目 Agent 指令（ai-app-journey-frontend）

## 项目概览

- 形态：Web（PC / H5 响应式），无小程序与原生端
- 技术栈：Next.js 16（App Router）+ React 19 + TypeScript strict + Tailwind CSS v4
- UI：shadcn/ui（`components.json`，radix + lucide），图标 `lucide-react`，变体 `class-variance-authority`，类名合并 `cn`，动画 `tw-animate-css`，排版 `@tailwindcss/typography`（`prose`）
- 主题：`src/lib/theme.ts` 提供 `themeInitScript`（layout `<head>` 内联脚本首屏设 `<html class="dark">`，默认跟随系统）+ `getCurrentTheme` / `applyTheme`；切换按钮 `components/layout/ThemeToggle.tsx`，`localStorage.theme` 存手动选择。不要换回 `next-themes`（其客户端 `<script>` 在 React 19 下会报 "Encountered a script tag while rendering React component"）
- 包管理：pnpm；Node ≥ 22.12（当前运行时 22）
- 设计系统：设计 token 在 `src/app/globals.css`（`:root` 语义色 + `.dark` 暗色 + `@theme inline` 映射），命名与 shadcn 一致；方向为「纸墨青」暖纸底 + 墨色 + 单一青绿主色
- 后端：`ai-app-journey-backend`（FastAPI），地址放 `.env.local` 的 `NEXT_PUBLIC_API_BASE_URL`
- 路由：`/` 工作台首页；`/chat` 客服问答（需登录，未登录自动回首页）
- 登录与问答已对接后端真实接口：`api/http.ts`（fetch 封装 + Problem Details → ApiError）、`api/auth.ts`（login/register/me）、`api/chat.ts`（会话 CRUD、消息游标分页、`/chat/stream` SSE、usage）、`api/sse.ts`（SSE 帧解析）；知识库 `/knowledge` 仍是 `api/mock-knowledge.ts` 模拟

## 必读命令

- dev: `pnpm dev`　lint: `pnpm lint`　typecheck: `pnpm typecheck`
- test: `pnpm test`　format: `pnpm format`　build: `pnpm build`
- check: `pnpm check`（format:check + lint + typecheck + test 一条过）
- 提交前必须：`pnpm check` 通过；改了 UI 还要浏览器桌面 + 移动视口各看一次

## 目录约定

```
src/app/           路由、layout、页面、globals.css；页面只做拼装（`/` 首页、`/chat` 问答页）
src/components/    layout/ 骨架 · workbench/ 首页业务组件 · auth/ 登录与账号区 · chat/ 问答页组件 · ui/ shadcn 组件
  chat/            ChatWorkspace（登录守卫）→ ChatPanel → MessageList / MessageItem / Composer / SessionList
  providers/       AuthProvider：用 useSyncExternalStore 读 localStorage，不要在 useEffect 里 setState 写登录态（会被 react-hooks/set-state-in-effect 拦）
src/api/           接口层：http.ts · sse.ts · auth.ts · chat.ts · chat-types.ts（真实接口与类型）；knowledge-types.ts + mock-knowledge.ts（知识库仍为模拟）；组件不直接 fetch
src/hooks/         use-chat.ts 总控 + use-chat-sessions.ts（会话列表 offset 分页 / CRUD）/ use-chat-messages.ts（消息游标分页 + 顶部加载）/ use-chat-stream.ts（SSE 流式与中断）
src/lib/           常量、类型、纯函数（workbench.ts 首页内容、auth.ts/auth-store.ts 登录态、theme.ts 主题）
```

- 不允许跨层引用：组件不直接写请求，api 层不引组件，lib 不引组件
- 客户端组件才加 `"use client"`，并尽量下移到叶子节点

## 代码风格

- 格式化交 Prettier，语义交 ESLint；规则不重复写在文档里
- TypeScript：禁止 `any`（用 `unknown` 收窄）、禁止 `as` 绕过、禁止 `@ts-ignore`；纯类型用 `import type`
- 默认 `const`、一律 `===`；早返回，嵌套 ≤ 3 层；单函数 ≤ 50 行；单文件 ≤ 300 行；组件 ≤ 200 行
- 命名：组件 PascalCase 多词且文件名与导出同名；变量/函数 camelCase；常量 UPPER_SNAKE；类型 PascalCase 无 `I` 前缀；布尔 `is/has/can/should`；hook `useXxx`；事件处理 `handleXxx`
- 导入顺序：node → 第三方 → `@/` → 相对 → 样式，组间空行
- 文案集中在 `src/lib/workbench.ts` 等内容模块，组件里不散落长文案
- 不留 `console.log`、注释掉的死代码、未用 import；`eslint-disable` 必须带 `-- 原因`

## 设计与样式规则

- 颜色 / 圆角 / 动效只用语义类：`bg-background`、`text-foreground`、`bg-card`、`text-card-foreground`、`text-muted-foreground`、`bg-muted`、`border-border`、`bg-primary`、`text-primary-foreground`、`bg-secondary`、`text-secondary-foreground`、`bg-accent`（hover 底色）、`text-destructive`、`text-warn`，圆角用 `rounded-lg` 等派生档位，动效用 `ease-standard`
- 不写死 hex / rgb / px 魔法数；不用 `!important`（全局 reduced-motion 降级除外，已注明）
- 图标用 `lucide-react`，不用 emoji 当图标

## 组件约定（shadcn/ui）

- 新增基础组件走 `pnpm dlx shadcn@latest add <name>`，落在 `src/components/ui/`，**不要手改生成文件的结构**，需要变体时在业务组件里用 `className` + `cn()`
- 已有：`button` / `badge` / `card` / `input` / `label` / `separator` / `skeleton`；业务专属在 `workbench/`、`layout/`
- 组件树从 `@/components/ui/...` 引，不要引 `radix-ui` 原语到业务组件（除新增 shadcn 组件外）
- 主题相关样式统一走 token，不写 `dark:` 硬编码颜色（需要时用同语义 token，主题切换后自动变）
- 自定义业务组件优先组合 Card / Badge / Button 等已有原语，不重复造按钮与卡片
- 断点 640 / 768 / 1024 / 1280，移动优先；动效 ≤ 200ms，`prefers-reduced-motion` 已全局降级
- 交互状态齐全：hover / focus-visible / disabled / loading / empty / error / skeleton
- 禁止默认 AI 味：不要紫色渐变、三栏卡片堆砌、Inter 默认字体

## 问答页交互约定

- **新对话 = 草稿态**（`activeSessionId === null`）：**没有对话历史时，侧栏不出现「新会话」条目**，空态只显示「还没有历史会话」提示；点「新建会话」同样只是清空当前视图进入草稿态，**不 POST 空会话**
- 草稿态下输入框与快捷提问可用；用户**发出第一条消息时**才 `POST /api/v1/conversations` 落库，会话随之出现在侧栏（置顶），`done` 事件回填标题与统计（后端首条消息自动改标题）
- 删除最后一个会话后回到草稿态，不补建空会话
- 侧栏会话行：标题与「…」操作按钮在同一个 `rounded-lg` 行容器内（触发器绝对定位右上角），`…` 在悬停 / 聚焦 / 菜单打开或当前会话时显示；空白会话（`messageCount === 0`）不显示操作菜单
- 消息列表 `key` 用 `viewKey`（切会话 / 进草稿时递增），草稿首条消息落库时不重挂载

## 性能与可访问性

- 语义化标签、`button` 不拿 `div` 模拟、表单有 label、图片带 alt 与宽高
- 颜色对比度 ≥ 4.5:1（新增 token 必须验算）
- 列表 `key` 用稳定业务 id；客户端组件保持小颗粒；数据请求后续用 Server Component / Suspense
- 目标 WCAG 2.2 AA

## 工作流程

1. 需求不明确先给 2–3 个方案或理解让用户选，不要猜
2. 改动前先读相关文件与 token；改完跑 `pnpm check`
3. UI 改动浏览器自检（桌面 + 移动），对照设计稿检查间距 / 对齐 / 换行 / 溢出
4. 小步可回退，不整文件重写；完成后报告改了什么、验证结果、遗留项
5. 接口相关先读后端 `docs/02-api-contract.md`，没有就先按契约草稿 mock

## 禁止

- 禁止改依赖版本除非必要且说明原因
- 禁止修改 `globals.css` 里的 token 值（需先确认）
- 禁止在组件里直接 `fetch` 或写死后端地址
- 禁止提交 `.env*`（`.env.example` 除外）
