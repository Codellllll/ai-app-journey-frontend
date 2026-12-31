"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";

import { mockLogin, type AuthUser, type LoginInput } from "@/lib/auth";
import {
  getAuthSnapshot,
  getServerAuthSnapshot,
  subscribeAuth,
  writeAuthUser,
} from "@/lib/auth-store";

interface AuthContextValue {
  readonly user: AuthUser | null;
  /** 是否为已完成的登录态读取（首帧为 false，避免误跳转到登录页） */
  readonly isReady: boolean;
  readonly login: (input: LoginInput) => Promise<AuthUser>;
  readonly logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const { user, isReady } = useSyncExternalStore(
    subscribeAuth,
    getAuthSnapshot,
    getServerAuthSnapshot,
  );

  const login = useCallback(async (input: LoginInput) => {
    const nextUser = await mockLogin(input);
    writeAuthUser(nextUser);
    return nextUser;
  }, []);

  const logout = useCallback(() => {
    writeAuthUser(null);
  }, []);

  const value = useMemo(() => ({ user, isReady, login, logout }), [user, isReady, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth 必须在 AuthProvider 内使用");
  }
  return context;
}
