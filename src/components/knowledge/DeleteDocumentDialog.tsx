"use client";

import type { KnowledgeDocument } from "@/api/knowledge-types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface DeleteDocumentDialogProps {
  readonly target: KnowledgeDocument | null;
  readonly onOpenChange: (open: boolean) => void;
  readonly onConfirm: () => void;
}

export function DeleteDocumentDialog({
  target,
  onOpenChange,
  onConfirm,
}: DeleteDocumentDialogProps) {
  return (
    <Dialog open={target !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-serif text-lg">删除文档</DialogTitle>
          <DialogDescription>
            删除「{target?.name}」后，它已生成的 {target?.chunkCount ?? 0}{" "}
            个切片会一并移除，客服将无法再检索到相关内容。此操作不可撤销。
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button type="button" variant="destructive" onClick={onConfirm}>
            删除
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
