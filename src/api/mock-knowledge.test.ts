import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  deleteDocument,
  getKnowledgeSnapshot,
  MAX_FILE_SIZE_BYTES,
  reingestDocument,
  resetMockKnowledge,
  subscribeKnowledge,
  uploadDocuments,
  validateKnowledgeFile,
} from "./mock-knowledge";

describe("mock knowledge store", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetMockKnowledge();
  });

  afterEach(() => {
    resetMockKnowledge();
    vi.useRealTimers();
  });

  it("should validate extension, empty file and size limit", () => {
    expect(validateKnowledgeFile({ name: "setup.exe", size: 100 })).toContain("仅支持");
    expect(validateKnowledgeFile({ name: "规则.md", size: 0 })).toBe("文件内容为空");
    expect(validateKnowledgeFile({ name: "规则.pdf", size: MAX_FILE_SIZE_BYTES + 1 })).toContain(
      "20 MB",
    );
    expect(validateKnowledgeFile({ name: "规则.PDF", size: 1024 })).toBeNull();
    expect(validateKnowledgeFile({ name: "readme.markdown", size: 1024 })).toBeNull();
    expect(validateKnowledgeFile({ name: "readme", size: 1024 })).toContain("仅支持");
  });

  it("should seed demo documents on first read", () => {
    const { documents } = getKnowledgeSnapshot();

    expect(documents.length).toBeGreaterThanOrEqual(3);
    expect(documents.some((doc) => doc.status === "ready" && doc.chunkCount > 0)).toBe(true);
    expect(documents.some((doc) => doc.status === "failed" && doc.error)).toBe(true);
  });

  it("should upload valid files as processing then turn ready with chunk count", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeKnowledge(listener);

    const result = uploadDocuments([{ name: "退款规则.md", size: 3600 }]);
    expect(result.accepted).toHaveLength(1);
    expect(result.rejected).toHaveLength(0);
    expect(getKnowledgeSnapshot().documents[0]?.status).toBe("processing");
    expect(getKnowledgeSnapshot().documents[0]?.chunkCount).toBe(0);

    vi.advanceTimersByTime(5000);

    const uploaded = getKnowledgeSnapshot().documents.find((doc) => doc.name === "退款规则.md");
    expect(uploaded?.status).toBe("ready");
    expect(uploaded?.chunkCount).toBe(2);
    expect(listener).toHaveBeenCalled();
    unsubscribe();
  });

  it("should reject unsupported files without touching the list", () => {
    const before = getKnowledgeSnapshot().documents.length;

    const result = uploadDocuments([{ name: "安装包.exe", size: 1024 }]);

    expect(result.accepted).toHaveLength(0);
    expect(result.rejected[0]?.reason).toContain("仅支持");
    expect(getKnowledgeSnapshot().documents).toHaveLength(before);
  });

  it("should mark files whose name looks broken as failed", () => {
    uploadDocuments([{ name: "fail-sample.pdf", size: 2048 }]);
    vi.advanceTimersByTime(5000);

    const doc = getKnowledgeSnapshot().documents.find((item) => item.name === "fail-sample.pdf");
    expect(doc?.status).toBe("failed");
    expect(doc?.chunkCount).toBe(0);
    expect(doc?.error).toContain("解析失败");
  });

  it("should delete a document and cancel its pending processing", () => {
    const result = uploadDocuments([{ name: "临时.txt", size: 1024 }]);
    const uploaded = result.accepted[0];
    if (!uploaded) {
      throw new Error("上传未生成文档");
    }

    deleteDocument(uploaded.id);
    expect(getKnowledgeSnapshot().documents.some((doc) => doc.id === uploaded.id)).toBe(false);

    vi.advanceTimersByTime(5000);
    expect(getKnowledgeSnapshot().documents.some((doc) => doc.name === "临时.txt")).toBe(false);
  });

  it("should put a failed document back to processing when reingested", () => {
    uploadDocuments([{ name: "损坏的文档.docx", size: 4096 }]);
    vi.advanceTimersByTime(5000);
    const failed = getKnowledgeSnapshot().documents.find((doc) => doc.name === "损坏的文档.docx");
    if (!failed) {
      throw new Error("未找到上传的文档");
    }
    expect(failed.status).toBe("failed");

    reingestDocument(failed.id);
    const processing = getKnowledgeSnapshot().documents.find((doc) => doc.id === failed.id);
    expect(processing?.status).toBe("processing");
    expect(processing?.chunkCount).toBe(0);
    expect(processing?.error).toBeUndefined();

    vi.advanceTimersByTime(5000);
    expect(getKnowledgeSnapshot().documents.find((doc) => doc.id === failed.id)?.status).toBe(
      "failed",
    );
  });
});
