import { AUTH_STORAGE_KEY, type AuthUser } from "./auth";

export interface AuthState {
  readonly user: AuthUser | null;
  /** 首帧（含 SSR 与水合）为 false，读到 localStorage 后才为 true，避免误判未登录 */
  readonly isReady: boolean;
}

const SERVER_STATE: AuthState = { user: null, isReady: false };

let cachedRaw: string | null | undefined;
let cachedState: AuthState = SERVER_STATE;
const listeners = new Set<() => void>();

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(AUTH_STORAGE_KEY);
  } catch {
    return null;
  }
}

function parseUser(raw: string | null): AuthUser | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "token" in parsed &&
      "username" in parsed
    ) {
      return parsed as AuthUser;
    }
    return null;
  } catch {
    return null;
  }
}

/** useSyncExternalStore 客户端快照：按 raw 字符串缓存，保证引用稳定 */
export function getAuthSnapshot(): AuthState {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedState = { user: parseUser(raw), isReady: true };
  }
  return cachedState;
}

export function getServerAuthSnapshot(): AuthState {
  return SERVER_STATE;
}

export function subscribeAuth(onChange: () => void): () => void {
  listeners.add(onChange);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === AUTH_STORAGE_KEY) {
      onChange();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", handleStorage);
  };
}

/** 写入或清除登录态，并通知所有订阅者（跨标签页由 storage 事件同步） */
export function writeAuthUser(user: AuthUser | null): void {
  try {
    if (user) {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
    } else {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  } catch {
    // 隐私模式下写不进 localStorage 时只在本次会话生效
  }
  cachedRaw = undefined;
  for (const listener of listeners) {
    listener();
  }
}
