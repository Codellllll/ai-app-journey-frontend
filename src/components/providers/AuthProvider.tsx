"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";

import {
  login as performLogin,
  register as performRegister,
  verifySession,
  type AuthUser,
  type LoginInput,
  type RegisterInput,
} from "@/lib/auth";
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
  readonly register: (input: RegisterInput) => Promise<AuthUser>;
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
  const verifiedTokenRef = useRef<string | null>(null);

  const login = useCallback(async (input: LoginInput) => {
    const nextUser = await performLogin(input);
    writeAuthUser(nextUser);
    return nextUser;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const nextUser = await performRegister(input);
    writeAuthUser(nextUser);
    return nextUser;
  }, []);

  const logout = useCallback(() => {
    writeAuthUser(null);
  }, []);

  // 本地登录态恢复后拿 token 向后端 /auth/me 校验：401/403 清登录态，网络异常保留本地会话
  useEffect(() => {
    if (!isReady || !user || verifiedTokenRef.current === user.token) {
      return;
    }
    verifiedTokenRef.current = user.token;
    let cancelled = false;
    void verifySession(user)
      .then((fresh) => {
        if (!cancelled) {
          writeAuthUser(fresh);
        }
      })
      .catch(() => {
        // 后端不可达时先保留本地登录态，等业务请求返回 401 再处理
      });
    return () => {
      cancelled = true;
    };
  }, [isReady, user]);

  const value = useMemo(
    () => ({ user, isReady, login, register, logout }),
    [user, isReady, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth 必须在 AuthProvider 内使用");
  }
  return context;
}
