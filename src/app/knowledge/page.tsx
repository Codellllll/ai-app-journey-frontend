import type { Metadata } from "next";

import { KnowledgeWorkspace } from "@/components/knowledge/KnowledgeWorkspace";

export const metadata: Metadata = {
  title: "RAG 知识库 · 游戏账号客服 RAG",
  description: "上传客服规则与交易条款文档，查看解析状态、切片数与重新入库（当前为模拟数据）。",
};

export default function KnowledgePage() {
  return <KnowledgeWorkspace />;
}
