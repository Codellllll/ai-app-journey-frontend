import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetMockKnowledge } from "@/api/mock-knowledge";
import { AuthProvider } from "@/components/providers/AuthProvider";

import { KnowledgePanel } from "./KnowledgePanel";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

function renderPanel() {
  return render(
    <AuthProvider>
      <KnowledgePanel />
    </AuthProvider>,
  );
}

describe("KnowledgePanel", () => {
  beforeEach(() => {
    resetMockKnowledge();
  });

  afterEach(() => {
    resetMockKnowledge();
  });

  it("should render seed documents with status and chunk count", () => {
    renderPanel();

    const readyDoc = screen.getByText("账号封禁与申诉规则-2026Q4.pdf");
    const readyRow = readyDoc.closest("li");
    expect(readyRow).not.toBeNull();
    if (readyRow) {
      expect(within(readyRow).getByText("已就绪")).toBeInTheDocument();
      expect(within(readyRow).getByText(/切片 342/)).toBeInTheDocument();
    }

    const failedRow = screen.getByText("客服高频问答.md").closest("li");
    if (failedRow) {
      expect(within(failedRow).getByText("失败")).toBeInTheDocument();
    }
  });

  it("should report unsupported files and accept valid ones as processing", async () => {
    // applyAccept: false 模拟拖拽上传绕过文件选择框的 accept 过滤
    const user = userEvent.setup({ applyAccept: false });
    renderPanel();
    const input = screen.getByLabelText("上传文档");

    await user.upload(input, new File(["MZ"], "安装包.exe", { type: "application/octet-stream" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("仅支持 PDF、Word");

    await user.upload(
      input,
      new File(["# 退款规则\n7 天内可退"], "退款规则.md", { type: "text/markdown" }),
    );
    const newRow = screen.getByText("退款规则.md").closest("li");
    expect(newRow).not.toBeNull();
    if (newRow) {
      expect(within(newRow).getByText("处理中")).toBeInTheDocument();
      expect(within(newRow).getByText(/切片 —/)).toBeInTheDocument();
      expect(within(newRow).getByRole("button", { name: "重新入库 退款规则.md" })).toBeDisabled();
    }
  });

  it("should delete a document only after confirming in the dialog", async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByRole("button", { name: "删除文档 客服高频问答.md" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("客服高频问答.md");

    await user.click(within(dialog).getByRole("button", { name: "取消" }));
    expect(screen.getByText("客服高频问答.md")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "删除文档 客服高频问答.md" }));
    const confirmDialog = await screen.findByRole("dialog");
    await user.click(within(confirmDialog).getByRole("button", { name: "删除" }));

    expect(screen.queryByText("客服高频问答.md")).not.toBeInTheDocument();
  });

  it("should reingest a failed document", async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByRole("button", { name: "重新入库 客服高频问答.md" }));
    const row = screen.getByText("客服高频问答.md").closest("li");
    if (row) {
      expect(within(row).getByText("处理中")).toBeInTheDocument();
    }
  });
});
