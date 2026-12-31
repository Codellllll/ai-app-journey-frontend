import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "AI App Journey · 12 周 AI 应用开发前端",
  description: "流式聊天、文档管理与出处引用的前端工作台，对接 FastAPI RAG 后端。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
