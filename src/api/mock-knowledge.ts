import { createId } from "./chat-types";
import type { KnowledgeDocument } from "./knowledge-types";

export const ALLOWED_EXTENSIONS = ["pdf", "doc", "docx", "md", "markdown", "txt"] as const;
export const FILE_ACCEPT_ATTRIBUTE = ".pdf,.doc,.docx,.md,.markdown,.txt";
export const MAX_FILE_SIZE_MB = 20;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const ALLOWED_EXTENSION_SET = new Set<string>(ALLOWED_EXTENSIONS);
const PROCESS_BASE_DELAY_MS = 1600;
const PROCESS_DELAY_STEP_MS = 400;
const CHUNK_BYTES = 1800;
const FAIL_NAME_PATTERN = /fail|损坏/i;

export interface KnowledgeSnapshot {
  readonly documents: readonly KnowledgeDocument[];
}

export interface UploadFileInput {
  readonly name: string;
  readonly size: number;
}

export interface UploadRejection {
  readonly name: string;
  readonly reason: string;
}

export interface UploadResult {
  readonly accepted: readonly KnowledgeDocument[];
  readonly rejected: readonly UploadRejection[];
}

const EMPTY_SNAPSHOT: KnowledgeSnapshot = { documents: [] };

let documents: KnowledgeDocument[] = [];
let snapshot: KnowledgeSnapshot = EMPTY_SNAPSHOT;
let initialized = false;
let delaySeq = 0;
const listeners = new Set<() => void>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

export function getExtension(name: string): string {
  const dotIndex = name.lastIndexOf(".");
  return dotIndex === -1 ? "" : name.slice(dotIndex + 1).toLowerCase();
}

export function validateKnowledgeFile(file: UploadFileInput): string | null {
  if (!ALLOWED_EXTENSION_SET.has(getExtension(file.name))) {
    return "仅支持 PDF、Word（doc / docx）、Markdown、TXT 文件";
  }
  if (file.size <= 0) {
    return "文件内容为空";
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `文件超过 ${MAX_FILE_SIZE_MB} MB 限制`;
  }
  return null;
}

function buildSeedDocuments(): KnowledgeDocument[] {
  const now = Date.now();
  const hour = 3600_000;
  const minute = 60_000;
  return [
    {
      id: "doc-ban-rules",
      name: "账号封禁与申诉规则-2026Q4.pdf",
      extension: "pdf",
      sizeBytes: 2_480_000,
      status: "ready",
      chunkCount: 342,
      uploadedAt: new Date(now - 26 * hour).toISOString(),
    },
    {
      id: "doc-trade-guide",
      name: "账号交易纠纷处理指引.docx",
      extension: "docx",
      sizeBytes: 860_000,
      status: "ready",
      chunkCount: 96,
      uploadedAt: new Date(now - 5 * hour).toISOString(),
    },
    {
      id: "doc-faq",
      name: "客服高频问答.md",
      extension: "md",
      sizeBytes: 48_000,
      status: "failed",
      chunkCount: 0,
      uploadedAt: new Date(now - 50 * minute).toISOString(),
      error: "解析失败：文档编码无法识别",
    },
  ];
}

function emit(): void {
  snapshot = { documents: [...documents] };
  for (const listener of listeners) {
    listener();
  }
}

function ensureInitialized(): void {
  if (initialized) {
    return;
  }
  initialized = true;
  documents = buildSeedDocuments();
  snapshot = { documents: [...documents] };
}

function resolveProcessingResult(doc: KnowledgeDocument): KnowledgeDocument {
  if (FAIL_NAME_PATTERN.test(doc.name) || doc.sizeBytes <= 0) {
    return { ...doc, status: "failed", chunkCount: 0, error: "解析失败：文档内容无法读取" };
  }
  return {
    ...doc,
    status: "ready",
    chunkCount: Math.max(1, Math.round(doc.sizeBytes / CHUNK_BYTES)),
    error: undefined,
  };
}

function scheduleProcessing(doc: KnowledgeDocument): void {
  delaySeq += 1;
  const delay = PROCESS_BASE_DELAY_MS + (delaySeq % 3) * PROCESS_DELAY_STEP_MS;
  const timer = setTimeout(() => {
    timers.delete(doc.id);
    documents = documents.map((item) =>
      item.id === doc.id ? resolveProcessingResult(item) : item,
    );
    emit();
  }, delay);
  timers.set(doc.id, timer);
}

function clearTimer(docId: string): void {
  const timer = timers.get(docId);
  if (timer) {
    clearTimeout(timer);
    timers.delete(docId);
  }
}

export function subscribeKnowledge(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

export function getKnowledgeSnapshot(): KnowledgeSnapshot {
  ensureInitialized();
  return snapshot;
}

export function getServerKnowledgeSnapshot(): KnowledgeSnapshot {
  return EMPTY_SNAPSHOT;
}

/** 模拟上传：校验后立即以「处理中」入库，定时器模拟后端解析完成后变「已就绪」或「失败」 */
export function uploadDocuments(files: readonly UploadFileInput[]): UploadResult {
  ensureInitialized();
  const accepted: KnowledgeDocument[] = [];
  const rejected: UploadRejection[] = [];

  for (const file of files) {
    const reason = validateKnowledgeFile(file);
    if (reason) {
      rejected.push({ name: file.name, reason });
      continue;
    }
    accepted.push({
      id: createId("doc"),
      name: file.name,
      extension: getExtension(file.name),
      sizeBytes: file.size,
      status: "processing",
      chunkCount: 0,
      uploadedAt: new Date().toISOString(),
    });
  }

  if (accepted.length === 0) {
    return { accepted, rejected };
  }

  documents = [...accepted, ...documents];
  for (const doc of accepted) {
    scheduleProcessing(doc);
  }
  emit();
  return { accepted, rejected };
}

export function deleteDocument(docId: string): void {
  ensureInitialized();
  clearTimer(docId);
  const nextDocuments = documents.filter((doc) => doc.id !== docId);
  if (nextDocuments.length === documents.length) {
    return;
  }
  documents = nextDocuments;
  emit();
}

/** 重新入库：重置为处理中并重新走一遍模拟解析 */
export function reingestDocument(docId: string): void {
  ensureInitialized();
  const target = documents.find((doc) => doc.id === docId);
  if (!target) {
    return;
  }
  clearTimer(docId);
  const nextDocument: KnowledgeDocument = {
    ...target,
    status: "processing",
    chunkCount: 0,
    error: undefined,
    uploadedAt: new Date().toISOString(),
  };
  documents = documents.map((doc) => (doc.id === docId ? nextDocument : doc));
  scheduleProcessing(nextDocument);
  emit();
}

/** 仅测试使用：清空内存数据与定时器，下次读取会重新灌入演示文档 */
export function resetMockKnowledge(): void {
  for (const timer of timers.values()) {
    clearTimeout(timer);
  }
  timers.clear();
  documents = [];
  snapshot = EMPTY_SNAPSHOT;
  initialized = false;
  delaySeq = 0;
}
