"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { LoginForm } from "@/components/auth/LoginForm";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DEMO_PASSWORD, DEMO_USERNAME } from "@/lib/auth";

type AuthMode = "login" | "register";

interface LoginDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 登录成功后的落点，默认进入客服问答 */
  redirectTo?: string;
}

export function LoginDialog({ open, onOpenChange, redirectTo = "/chat" }: LoginDialogProps) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const isLogin = mode === "login";

  const handleSuccess = () => {
    onOpenChange(false);
    setMode("login");
    router.push(redirectTo);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-sans text-lg">
            {isLogin ? "登录客服工作台" : "注册新账号"}
          </DialogTitle>
          <DialogDescription>
            {isLogin
              ? `使用后端账号登录（演示账号 ${DEMO_USERNAME} / ${DEMO_PASSWORD}，由后端 seed 脚本创建）。`
              : "用户名 2–32 位（字母、数字、_ . -），密码 6–72 位；注册成功后会自动登录。"}
          </DialogDescription>
        </DialogHeader>
        {isLogin ? (
          <LoginForm onSuccess={handleSuccess} onCancel={() => onOpenChange(false)} />
        ) : (
          <RegisterForm onSuccess={handleSuccess} onCancel={() => onOpenChange(false)} />
        )}
        <Button
          type="button"
          variant="link"
          size="sm"
          className="self-center"
          onClick={() => setMode(isLogin ? "register" : "login")}
        >
          {isLogin ? "没有账号？去注册" : "已有账号？去登录"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
