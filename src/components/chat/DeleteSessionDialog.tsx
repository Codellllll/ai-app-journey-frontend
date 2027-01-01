"use client";

import { useState } from "react";
import { Loader2, TriangleAlert } from "lucide-react";

import type { ChatSession } from "@/api/chat-types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface DeleteSessionDialogProps {
  readonly session: ChatSession | null;
  readonly onOpenChange: (open: boolean) => void;
  readonly onDelete: (sessionId: string) => Promise<void>;
}

export function DeleteSessionDialog({ session, onOpenChange, onDelete }: DeleteSessionDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setError(null);
    }
    onOpenChange(open);
  };

  const handleConfirm = async () => {
    if (!session) {
      return;
    }
    setError(null);
    setIsDeleting(true);
    try {
      await onDelete(session.id);
      onOpenChange(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "删除失败，请重试");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog open={session !== null} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-sans text-lg">
            <TriangleAlert className="size-4 text-destructive" aria-hidden="true" />
            删除会话
          </DialogTitle>
          <DialogDescription>
            将删除「{session?.title}」及其全部 {session?.messageCount ?? 0} 条消息，删除后不可恢复。
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <DialogFooter className="mt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => handleOpenChange(false)}
            disabled={isDeleting}
          >
            取消
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void handleConfirm()}
            disabled={isDeleting}
          >
            {isDeleting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {isDeleting ? "删除中…" : "确认删除"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
