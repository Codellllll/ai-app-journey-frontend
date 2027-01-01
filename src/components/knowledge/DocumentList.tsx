import { RefreshCw, Trash2 } from "lucide-react";

import type { KnowledgeDocument } from "@/api/knowledge-types";
import { DocumentStatusBadge } from "@/components/knowledge/DocumentStatusBadge";
import { Button } from "@/components/ui/button";
import { formatBytes, formatDateTime } from "@/lib/format";

const EXTENSION_LABELS: Record<string, string> = {
  pdf: "PDF",
  doc: "DOC",
  docx: "DOCX",
  md: "MD",
  markdown: "MD",
  txt: "TXT",
};

function getExtensionLabel(extension: string): string {
  return EXTENSION_LABELS[extension] ?? extension.slice(0, 4).toUpperCase();
}

function formatChunkCount(doc: KnowledgeDocument): string {
  return doc.status === "processing" ? "切片 —" : `切片 ${doc.chunkCount}`;
}

interface DocumentListProps {
  readonly documents: readonly KnowledgeDocument[];
  readonly onReingest: (docId: string) => void;
  readonly onRequestDelete: (doc: KnowledgeDocument) => void;
}

export function DocumentList({ documents, onReingest, onRequestDelete }: DocumentListProps) {
  if (documents.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        还没有文档，先上传一份客服规则或交易条款文档。
      </p>
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-border">
      {documents.map((doc) => (
        <li
          key={doc.id}
          className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-muted font-mono text-[10px] font-medium text-muted-foreground"
            >
              {getExtensionLabel(doc.extension)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm text-foreground" title={doc.name}>
                {doc.name}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                {formatDateTime(doc.uploadedAt)} · {formatBytes(doc.sizeBytes)} ·{" "}
                {formatChunkCount(doc)}
              </p>
              {doc.error ? <p className="mt-1 text-xs text-destructive">{doc.error}</p> : null}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <DocumentStatusBadge status={doc.status} />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`重新入库 ${doc.name}`}
              disabled={doc.status === "processing"}
              onClick={() => onReingest(doc.id)}
            >
              <RefreshCw aria-hidden="true" />
              重新入库
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`删除文档 ${doc.name}`}
              className="text-destructive hover:text-destructive"
              onClick={() => onRequestDelete(doc)}
            >
              <Trash2 aria-hidden="true" />
              删除
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
