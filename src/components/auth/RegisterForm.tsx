"use client";

import { useState, type FormEvent } from "react";
import { Loader2, UserPlus } from "lucide-react";

import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DISPLAY_NAME_MAX_LENGTH, validateRegisterInput } from "@/lib/auth";

const PASSWORD_MISMATCH_MESSAGE = "两次输入的密码不一致";

interface RegisterFormProps {
  readonly onSuccess: () => void;
  readonly onCancel: () => void;
}

export function RegisterForm({ onSuccess, onCancel }: RegisterFormProps) {
  const { register } = useAuth();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validateRegisterInput({ username, password, displayName });
    if (validationError) {
      setError(validationError);
      return;
    }
    if (password !== confirmPassword) {
      setError(PASSWORD_MISMATCH_MESSAGE);
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await register({ username, password, displayName });
      onSuccess();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "注册失败，请重试");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="register-username">用户名</Label>
        <Input
          id="register-username"
          name="username"
          autoComplete="username"
          placeholder="2–32 位字母、数字、_ . -"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          disabled={isSubmitting}
          aria-invalid={error ? true : undefined}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="register-display-name">显示名（可选）</Label>
        <Input
          id="register-display-name"
          name="displayName"
          autoComplete="nickname"
          maxLength={DISPLAY_NAME_MAX_LENGTH}
          placeholder="留空则与用户名相同"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          disabled={isSubmitting}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="register-password">密码</Label>
        <Input
          id="register-password"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="至少 6 位"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={isSubmitting}
          aria-invalid={error ? true : undefined}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="register-confirm-password">确认密码</Label>
        <Input
          id="register-confirm-password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          placeholder="再输入一次密码"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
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
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          取消
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <UserPlus aria-hidden="true" />
          )}
          {isSubmitting ? "注册中…" : "注册并登录"}
        </Button>
      </DialogFooter>
    </form>
  );
}
