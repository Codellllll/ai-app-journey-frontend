import type { Metadata } from "next";

import { ChatWorkspace } from "@/components/chat/ChatWorkspace";

export const metadata: Metadata = {
  title: "客服问答 · 游戏账号客服 RAG",
  description: "带鉴权的会话、流式回答渲染、历史消息与 token 统计（当前为模拟数据）。",
};

export default function ChatPage() {
  return <ChatWorkspace />;
}
