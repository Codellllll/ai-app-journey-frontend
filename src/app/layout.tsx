import type { Metadata } from "next";

import { ThemeProvider } from "@/components/layout/ThemeProvider";

import "./globals.css";

export const metadata: Metadata = {
  title: "游戏账号客服 RAG 工作台",
  description: "游戏账号客服知识库问答前端：流式回答、出处引用与文档入库管理。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className="h-full antialiased" suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
