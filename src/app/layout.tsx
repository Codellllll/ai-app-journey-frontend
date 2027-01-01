import type { Metadata } from "next";

import { AuthProvider } from "@/components/providers/AuthProvider";
import { themeInitScript } from "@/lib/theme";

import "streamdown/styles.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "游戏账号客服 RAG 工作台",
  description: "游戏账号客服知识库问答前端：流式回答、出处引用与文档入库管理。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
