# ai-app-journey-frontend

前端转 AI 应用开发 12 周学习计划的前端仓库。

## 项目路线

- 聊天界面：流式渲染（SSE）、会话列表与历史消息
- 文档管理：上传文档、查看入库状态
- 引用展示：点击来源高亮原文片段
- 与 `ai-app-journey-backend` 通过 API 对接

## 技术栈

- Next.js 16（App Router）+ React 19 + TypeScript（strict）
- Tailwind CSS v4（设计 token 在 `src/app/globals.css`）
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
    journey/           本项目的业务组件（清单、路线图）
    ui/                通用基础组件
  lib/                 常量、类型与纯函数（journey.ts 为项目内容数据）
  test/                Vitest 启动文件
```

约定与代码规则见 [AGENTS.md](./AGENTS.md)。

## 约定

- 后端地址、接口 Key 等放 `.env.local`，**不要提交**（`.gitignore` 已忽略，模板见 `.env.example`）
- 每完成一周提交一次，commit 信息用 feat/fix/docs 开头
