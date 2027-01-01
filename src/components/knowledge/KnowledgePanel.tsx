"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";

import type { KnowledgeDocument } from "@/api/knowledge-types";
import {
  deleteDocument,
  getKnowledgeSnapshot,
  getServerKnowledgeSnapshot,
  reingestDocument,
  subscribeKnowledge,
  uploadDocuments,
} from "@/api/mock-knowledge";
import { DeleteDocumentDialog } from "@/components/knowledge/DeleteDocumentDialog";
import { DocumentList } from "@/components/knowledge/DocumentList";
import { UploadDropzone } from "@/components/knowledge/UploadDropzone";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function KnowledgePanel() {
  const { documents } = useSyncExternalStore(
    subscribeKnowledge,
    getKnowledgeSnapshot,
    getServerKnowledgeSnapshot,
  );
  const [rejections, setRejections] = useState<readonly string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeDocument | null>(null);

  const handleFiles = useCallback((files: readonly File[]) => {
    if (files.length === 0) {
      return;
    }
    const result = uploadDocuments(files.map((file) => ({ name: file.name, size: file.size })));
    setRejections(result.rejected.map((item) => `${item.name}：${item.reason}`));
  }, []);

  const handleConfirmDelete = () => {
    if (deleteTarget) {
      deleteDocument(deleteTarget.id);
    }
    setDeleteTarget(null);
  };

  const readyCount = documents.filter((doc) => doc.status === "ready").length;
  const processingCount = documents.filter((doc) => doc.status === "processing").length;
  const totalChunks = documents.reduce((sum, doc) => sum + doc.chunkCount, 0);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-5 sm:px-8">
      <SiteHeader />
      <main className="flex flex-1 flex-col gap-6 pb-16">
        <header className="border-b border-border pt-4 pb-6">
          <p className="font-mono text-xs tracking-[0.2em] text-primary uppercase">RAG 知识库</p>
          <h1 className="mt-3 font-serif text-3xl text-foreground">文档知识库</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-pretty text-muted-foreground">
            上传客服规则、交易条款等文档，查看解析与切片状态；只有「已就绪」的文档才会进入检索范围。
          </p>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2 className="font-serif text-xl">上传文档</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <UploadDropzone onFiles={handleFiles} />
            {rejections.length > 0 ? (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">有 {rejections.length} 个文件未通过校验</p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="关闭校验提示"
                    onClick={() => setRejections([])}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </div>
                <ul className="mt-1 list-disc pl-5">
                  {rejections.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border [.border-b]:pb-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <CardTitle>
                <h2 className="font-serif text-xl">文档列表</h2>
              </CardTitle>
              <p className="text-xs text-muted-foreground tabular-nums">
                {documents.length} 个文档 · {readyCount} 已就绪
                {processingCount > 0 ? ` · ${processingCount} 处理中` : ""} · 共 {totalChunks}{" "}
                个切片
              </p>
            </div>
          </CardHeader>
          <CardContent className="pt-1">
            <DocumentList
              documents={documents}
              onReingest={reingestDocument}
              onRequestDelete={setDeleteTarget}
            />
          </CardContent>
        </Card>
      </main>
      <SiteFooter />
      <DeleteDocumentDialog
        target={deleteTarget}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
