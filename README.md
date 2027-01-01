# ai-app-journey-frontend

游戏账号客服 RAG 的前端工作台。

## 项目路线

- 登录 / 注册：右上角登录弹窗，**已对接后端 auth 接口**（`POST /api/v1/auth/login`、`POST /api/v1/auth/register`、`GET /api/v1/auth/me`，地址取 `NEXT_PUBLIC_API_BASE_URL`，默认 `http://localhost:8000`）。演示账号 `kefu / 123456` 由后端 `python -m app.scripts.seed` 创建；刷新后用本地 JWT 调 `/auth/me` 校验，401/403 自动清登录态；注册成功会自动登录。登录后跳转 `/chat`
- 客服问答：带登录校验的会话列表、历史消息、流式回答渲染（可中断）、消息与会话的 token 统计（**当前为 `src/api/mock-chat.ts` 模拟数据与模拟流**）
- RAG 知识库 `/knowledge`（**当前为模拟数据**，需登录）：上传 PDF / Word / Markdown / TXT、文档列表（文件名 / 上传时间 / 状态 / 切片数）、删除（带确认）、重新入库；状态流转与切片数由 `src/api/mock-knowledge.ts` 模拟（文件名含 fail 或「损坏」会模拟失败，便于看失败态）
- 引用展示：点击来源高亮原文片段（待接后端）
- 与 `ai-app-journey-backend` 通过 API 对接：接口类型在 `src/api/chat-types.ts`，接后端时替换 `mock-chat.ts` 实现即可

## 技术栈

- Next.js 16（App Router）+ React 19 + TypeScript（strict）
- Tailwind CSS v4（设计 token 在 `src/app/globals.css`，直接采用 shadcn/ui 官方 Neutral 主题：oklch 语义色 + 0.625rem 圆角，浅/深色成对定义）
- shadcn/ui（`components.json`，radix 原语 + `class-variance-authority` + `cn`）：`src/components/ui/` 已有 button / badge / card / input / label / separator / skeleton
- 图标 `lucide-react`；主题自研轻量实现（`src/lib/theme.ts` + layout 内联脚本：`<html class="dark">`，默认跟随系统，可手动切换）；动画 `tw-animate-css`；排版 `@tailwindcss/typography`
- ESLint 10（flat config）+ Prettier + `prettier-plugin-tailwindcss`
- Vitest + Testing Library（jsdom）
- 包管理 pnpm；Node ≥ 22.12

## 快速开始

```bash
pnpm install
cp .env.example .env.local   # 后端地址默认 http://localhost:8000
pnpm dev                     # http://localhost:3000
```

常用命令：

| 命令                        | 作用                                               |
| --------------------------- | -------------------------------------------------- |
| `pnpm dev`                  | 开发服务器                                         |
| `pnpm build` / `pnpm start` | 生产构建 / 启动                                    |
| `pnpm lint`                 | ESLint                                             |
| `pnpm typecheck`            | `tsc --noEmit`                                     |
| `pnpm test`                 | Vitest 单跑一遍                                    |
| `pnpm format`               | Prettier 写入                                      |
| `pnpm check`                | format:check + lint + typecheck + test，提交前必过 |

## 目录结构

```
src/
  app/                 路由与页面（layout.tsx、page.tsx 首页、chat/page.tsx 问答页、globals.css）
  components/
    auth/              登录弹窗（LoginDialog 壳 + LoginForm / RegisterForm）、页头账号区
    chat/              问答页组件（ChatWorkspace 登录守卫 / ChatPanel / MessageList / MessageItem / Composer / SessionList）
    knowledge/         知识库页组件（KnowledgeWorkspace / KnowledgePanel / UploadDropzone / DocumentList / DocumentStatusBadge / DeleteDocumentDialog）
    layout/            页头页脚等骨架
    workbench/         本项目的业务组件（接入清单、能力路线）
    ui/                shadcn/ui 组件（button / badge / card / dialog / input / label / scroll-area / separator / skeleton / textarea / dropdown-menu）
  api/                 接口层：http.ts（fetch 封装 + Problem Details → ApiError）、auth.ts（真实 auth 接口）；chat-types.ts + mock-chat.ts（问答模拟）、knowledge-types.ts + mock-knowledge.ts（知识库模拟）
  hooks/               自定义 hook：use-chat.ts（会话、历史消息、流式生成、中断）
  lib/                 常量、类型与纯函数（workbench.ts 内容数据、auth.ts 校验/登录/注册/verifySession、auth-store.ts 登录态存储、theme.ts 主题）
  test/                Vitest 启动文件
```

## 新增 UI 组件

```bash
pnpm dlx shadcn@latest add dialog select scroll-area   # 生成的组件落在 src/components/ui/
```

生成后按项目 Prettier 规则格式化即可（`pnpm format`）。主题色不要再写死 hex，统一改 `src/app/globals.css` 里的语义 token。

约定与代码规则见 [AGENTS.md](./AGENTS.md)。

## 约定

- 后端地址、接口 Key 等放 `.env.local`，**不要提交**（`.gitignore` 已忽略，模板见 `.env.example`）
- 每完成一周提交一次，commit 信息用 feat/fix/docs 开头
