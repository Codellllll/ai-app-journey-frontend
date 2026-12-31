# ai-app-journey-frontend

游戏账号客服 RAG 的前端工作台。

## 项目路线

- 聊天界面：流式渲染（SSE）、会话列表与历史消息
- 文档管理：上传文档、查看入库状态
- 引用展示：点击来源高亮原文片段
- 与 `ai-app-journey-backend` 通过 API 对接

## 技术栈

- Next.js 16（App Router）+ React 19 + TypeScript（strict）
- Tailwind CSS v4（设计 token 在 `src/app/globals.css`，语义色与 shadcn 一致）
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
  app/                 路由与页面（layout.tsx / page.tsx / globals.css）
  components/
    layout/            页头页脚等骨架
    workbench/         本项目的业务组件（接入清单、能力路线）
    ui/                shadcn/ui 生成的基础组件（button / badge / card / input / label / separator / skeleton）
  lib/                 常量、类型与纯函数（workbench.ts 为工作台内容数据）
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
