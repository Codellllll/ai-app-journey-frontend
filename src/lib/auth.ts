import { loginRequest, meRequest, registerRequest, type ApiAuthUser } from "@/api/auth";
import { ApiError } from "@/api/http";

export interface AuthUser {
  readonly id: string;
  readonly username: string;
  readonly displayName: string;
  readonly role: string;
  readonly token: string;
}

export interface LoginInput {
  readonly username: string;
  readonly password: string;
}

export interface RegisterInput extends LoginInput {
  readonly displayName?: string;
}

export const AUTH_STORAGE_KEY = "ai-app-journey.auth";
export const MIN_USERNAME_LENGTH = 2;
export const USERNAME_MAX_LENGTH = 32;
export const USERNAME_PATTERN = /^[A-Za-z0-9_.-]+$/;
export const MIN_PASSWORD_LENGTH = 6;
export const MAX_PASSWORD_LENGTH = 72;
export const DISPLAY_NAME_MAX_LENGTH = 32;

/** 后端 seed 脚本创建的演示账号 */
export const DEMO_USERNAME = "kefu";
export const DEMO_PASSWORD = "123456";

const ROLE_LABELS: Readonly<Record<string, string>> = {
  agent: "客服坐席",
  admin: "管理员",
};

/** 后端角色代码 → 界面展示名（未知角色原样显示） */
export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}

/** 与后端 LoginRequest 一致：用户名非空、密码 6 位以上（登录前先做客户端校验） */
export function validateLoginInput(input: LoginInput): string | null {
  if (input.username.trim().length < MIN_USERNAME_LENGTH) {
    return `用户名至少 ${MIN_USERNAME_LENGTH} 个字符`;
  }
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    return `密码至少 ${MIN_PASSWORD_LENGTH} 位`;
  }
  return null;
}

/** 与后端 RegisterRequest 一致：用户名 2–32 位且仅字母数字 _ . -，密码 6–72 位，显示名 ≤ 32 */
export function validateRegisterInput(input: RegisterInput): string | null {
  const username = input.username.trim();
  if (username.length < MIN_USERNAME_LENGTH || username.length > USERNAME_MAX_LENGTH) {
    return `用户名需 ${MIN_USERNAME_LENGTH}–${USERNAME_MAX_LENGTH} 个字符`;
  }
  if (!USERNAME_PATTERN.test(username)) {
    return "用户名只能包含字母、数字、下划线、点和短横线";
  }
  if (input.password.length < MIN_PASSWORD_LENGTH || input.password.length > MAX_PASSWORD_LENGTH) {
    return `密码需 ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} 位`;
  }
  if ((input.displayName?.trim().length ?? 0) > DISPLAY_NAME_MAX_LENGTH) {
    return `显示名最多 ${DISPLAY_NAME_MAX_LENGTH} 个字符`;
  }
  return null;
}

function toAuthUser(user: ApiAuthUser, token: string): AuthUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    token,
  };
}

/** 登录：POST /api/v1/auth/login，失败时把后端 detail（如「用户名或密码错误」）作为 Error.message 抛出 */
export async function login(input: LoginInput): Promise<AuthUser> {
  const error = validateLoginInput(input);
  if (error) {
    throw new Error(error);
  }
  const response = await loginRequest({
    username: input.username.trim(),
    password: input.password,
  });
  return toAuthUser(response.user, response.accessToken);
}

/** 注册并自动登录：先 POST /auth/register，再用同一组账号密码 POST /auth/login */
export async function register(input: RegisterInput): Promise<AuthUser> {
  const error = validateRegisterInput(input);
  if (error) {
    throw new Error(error);
  }
  const username = input.username.trim();
  const displayName = input.displayName?.trim();
  await registerRequest({
    username,
    password: input.password,
    ...(displayName ? { displayName } : {}),
  });
  return login({ username, password: input.password });
}

/**
 * 恢复登录态时用本地 token 调 GET /api/v1/auth/me：
 * 返回最新用户资料；401/403（token 过期或失效）返回 null 让调用方清登录态；
 * 其它错误（如后端未启动）继续抛出，由调用方决定是否保留本地会话。
 */
export async function verifySession(user: AuthUser): Promise<AuthUser | null> {
  try {
    const me = await meRequest(user.token);
    return toAuthUser(me, user.token);
  } catch (caught) {
    if (caught instanceof ApiError && (caught.status === 401 || caught.status === 403)) {
      return null;
    }
    throw caught;
  }
}
