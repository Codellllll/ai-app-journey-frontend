import { apiRequest } from "./http";

/** 后端 /api/v1/auth/* 的返回体（字段为 camelCase，与后端 CamelModel 一致） */
export interface ApiAuthUser {
  readonly id: string;
  readonly username: string;
  readonly displayName: string;
  readonly role: string;
}

export interface LoginCredentials {
  readonly username: string;
  readonly password: string;
}

export interface RegisterPayload extends LoginCredentials {
  readonly displayName?: string;
}

export interface LoginResponse {
  readonly accessToken: string;
  readonly tokenType: string;
  readonly expiresIn: number;
  readonly user: ApiAuthUser;
}

/** POST /api/v1/auth/login → 200 返回 JWT 与用户信息；401 时 detail 为「用户名或密码错误」 */
export async function loginRequest(credentials: LoginCredentials): Promise<LoginResponse> {
  return apiRequest<LoginResponse>("/auth/login", { method: "POST", body: credentials });
}

/** POST /api/v1/auth/register → 201 返回新用户；409 为「用户名已被注册」，422 带字段级 errors */
export async function registerRequest(payload: RegisterPayload): Promise<ApiAuthUser> {
  const body: Record<string, string> = {
    username: payload.username,
    password: payload.password,
  };
  const displayName = payload.displayName?.trim();
  if (displayName) {
    body.displayName = displayName;
  }
  return apiRequest<ApiAuthUser>("/auth/register", { method: "POST", body });
}

/** GET /api/v1/auth/me → 200 返回当前用户；token 缺失/失效统一 401「未认证或登录已过期」 */
export async function meRequest(token: string): Promise<ApiAuthUser> {
  return apiRequest<ApiAuthUser>("/auth/me", { token });
}
