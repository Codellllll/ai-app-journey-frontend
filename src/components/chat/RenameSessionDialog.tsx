"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";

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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** 与后端 ConversationUpdateRequest 一致：标题 1–64 字符（去首尾空白后校验） */
const TITLE_MAX_LENGTH = 64;

interface RenameSessionDialogProps {
  readonly session: ChatSession | null;
  readonly onOpenChange: (open: boolean) => void;
  readonly onRename: (sessionId: string, title: string) => Promise<void>;
}

export function RenameSessionDialog({ session, onOpenChange, onRename }: RenameSessionDialogProps) {
  return (
    <Dialog open={session !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-sans text-lg">重命名会话</DialogTitle>
          <DialogDescription>标题最多 {TITLE_MAX_LENGTH} 个字符。</DialogDescription>
        </DialogHeader>
        {session ? (
          <RenameForm
            key={session.id}
            session={session}
            onOpenChange={onOpenChange}
            onRename={onRename}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

interface RenameFormProps {
  readonly session: ChatSession;
  readonly onOpenChange: (open: boolean) => void;
  readonly onRename: (sessionId: string, title: string) => Promise<void>;
}

function RenameForm({ session, onOpenChange, onRename }: RenameFormProps) {
  const [title, setTitle] = useState(session.title);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (trimmed.length === 0) {
      setError("会话标题不能为空");
      return;
    }
    if (trimmed.length > TITLE_MAX_LENGTH) {
      setError(`会话标题最多 ${TITLE_MAX_LENGTH} 个字符`);
      return;
    }
    if (trimmed === session.title) {
      onOpenChange(false);
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      await onRename(session.id, trimmed);
      onOpenChange(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "重命名失败，请重试");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="rename-session-title">会话标题</Label>
        <Input
          id="rename-session-title"
          value={title}
          maxLength={TITLE_MAX_LENGTH}
          onChange={(event) => setTitle(event.target.value)}
          disabled={isSubmitting}
          aria-invalid={error ? true : undefined}
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <DialogFooter className="mt-2">
        <Button
          type="button"
          variant="ghost"
          onClick={() => onOpenChange(false)}
          disabled={isSubmitting}
        >
          取消
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          {isSubmitting ? "保存中…" : "保存"}
        </Button>
      </DialogFooter>
    </form>
  );
}
