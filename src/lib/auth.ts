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

export const AUTH_STORAGE_KEY = "ai-app-journey.auth";
export const MIN_PASSWORD_LENGTH = 6;
export const DEMO_PASSWORD = "123456";
const MOCK_LOGIN_LATENCY_MS = 400;

export function validateLoginInput(input: LoginInput): string | null {
  if (input.username.trim().length < 2) {
    return "用户名至少 2 个字符";
  }
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    return `密码至少 ${MIN_PASSWORD_LENGTH} 位`;
  }
  return null;
}

/** 模拟登录：不请求后端，任意用户名 + 6 位以上密码即可通过 */
export async function mockLogin(input: LoginInput): Promise<AuthUser> {
  const error = validateLoginInput(input);
  if (error) {
    throw new Error(error);
  }
  await new Promise((resolve) => setTimeout(resolve, MOCK_LOGIN_LATENCY_MS));
  const username = input.username.trim();
  return {
    id: `mock-${username}`,
    username,
    displayName: username,
    role: "客服坐席",
    token: `mock-token-${btoa(unescape(encodeURIComponent(username)))}`,
  };
}
