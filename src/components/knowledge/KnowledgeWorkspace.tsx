"use client";

import { useState } from "react";
import { Lock } from "lucide-react";

import { LoginDialog } from "@/components/auth/LoginDialog";
import { KnowledgePanel } from "@/components/knowledge/KnowledgePanel";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/button";

export function KnowledgeWorkspace() {
  const { user, isReady } = useAuth();
  const [isLoginOpen, setIsLoginOpen] = useState(false);

  if (isReady && user) {
    return <KnowledgePanel />;
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-5 sm:px-8">
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center justify-center gap-4 pb-24 text-center">
        <span className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
          <Lock aria-hidden="true" className="size-4" />
        </span>
        <h1 className="font-serif text-2xl text-foreground">登录后管理知识库</h1>
        <p className="max-w-sm text-sm leading-6 text-muted-foreground">
          {isReady
            ? "知识库包含客服规则文档，登录后才能上传、重新入库与删除。"
            : "正在校验登录状态…"}
        </p>
        <Button type="button" onClick={() => setIsLoginOpen(true)} disabled={!isReady}>
          登录
        </Button>
      </main>
      <SiteFooter />
      <LoginDialog open={isLoginOpen} onOpenChange={setIsLoginOpen} redirectTo="/knowledge" />
    </div>
  );
}
