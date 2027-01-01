"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, LogIn, LogOut, MessageSquareText } from "lucide-react";

import { LoginDialog } from "@/components/auth/LoginDialog";
import { useAuth } from "@/components/providers/AuthProvider";
import { roleLabel } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function AuthActions() {
  const { user, isReady, logout } = useAuth();
  const router = useRouter();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // 首帧还没读到登录态时占位，避免按钮闪烁与布局跳动
  if (!isReady) {
    return <span className="inline-block h-8 w-16" aria-hidden="true" />;
  }

  if (!user) {
    return (
      <>
        <Button type="button" size="sm" onClick={() => setIsDialogOpen(true)}>
          <LogIn aria-hidden="true" />
          登录
        </Button>
        <LoginDialog open={isDialogOpen} onOpenChange={setIsDialogOpen} />
      </>
    );
  }

  const handleLogout = () => {
    logout();
    router.push("/");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="sm" aria-label={`当前账号 ${user.displayName}`}>
          {user.displayName}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel className="text-muted-foreground">
          {roleLabel(user.role)} · {user.username}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/chat">
            <MessageSquareText aria-hidden="true" />
            客服问答
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/knowledge">
            <BookOpen aria-hidden="true" />
            RAG 知识库
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={handleLogout}>
          <LogOut aria-hidden="true" />
          退出登录
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
