"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { ChatPanel } from "@/components/chat/ChatPanel";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { useAuth } from "@/components/providers/AuthProvider";

export function ChatWorkspace() {
  const { user, isReady } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isReady && !user) {
      router.replace("/");
    }
  }, [isReady, user, router]);

  if (!isReady || !user) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 sm:px-6">
        <SiteHeader />
        <main className="flex flex-1 flex-col items-center justify-center gap-3 pb-20 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          <p className="text-sm">正在校验登录状态，未登录将返回首页…</p>
        </main>
      </div>
    );
  }

  return <ChatPanel />;
}
