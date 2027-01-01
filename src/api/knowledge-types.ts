export type DocumentStatus = "processing" | "ready" | "failed";

export interface KnowledgeDocument {
  readonly id: string;
  readonly name: string;
  /** 小写扩展名，如 pdf / docx / md / txt */
  readonly extension: string;
  readonly sizeBytes: number;
  readonly status: DocumentStatus;
  /** 入库完成后的切片数；处理中与失败时为 0 */
  readonly chunkCount: number;
  readonly uploadedAt: string;
  readonly error?: string;
}
