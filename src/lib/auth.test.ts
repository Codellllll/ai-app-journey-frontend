import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/auth", () => ({
  loginRequest: vi.fn(),
  registerRequest: vi.fn(),
  meRequest: vi.fn(),
}));

import { loginRequest, meRequest, registerRequest } from "@/api/auth";
import { ApiError } from "@/api/http";

import {
  DEMO_PASSWORD,
  DEMO_USERNAME,
  login,
  MIN_PASSWORD_LENGTH,
  register,
  roleLabel,
  validateLoginInput,
  validateRegisterInput,
  verifySession,
  type AuthUser,
} from "./auth";

const API_USER = { id: "u-1", username: "kefu", displayName: "客服小美", role: "agent" };
const SESSION = {
  accessToken: "jwt-token",
  tokenType: "bearer",
  expiresIn: 86400,
  user: API_USER,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("校验规则", () => {
  it("should validate username and password length", () => {
    expect(validateLoginInput({ username: "a", password: "123456" })).toBe("用户名至少 2 个字符");
    expect(validateLoginInput({ username: "kefu", password: "123" })).toBe(
      `密码至少 ${MIN_PASSWORD_LENGTH} 位`,
    );
    expect(validateLoginInput({ username: "kefu", password: "123456" })).toBeNull();
  });

  it("should follow backend register rules for username, password and display name", () => {
    expect(validateRegisterInput({ username: "k e", password: "123456" })).toBe(
      "用户名只能包含字母、数字、下划线、点和短横线",
    );
    expect(validateRegisterInput({ username: "kefu", password: "123" })).toBe("密码需 6–72 位");
    expect(
      validateRegisterInput({ username: "kefu", password: "123456", displayName: "名".repeat(33) }),
    ).toBe("显示名最多 32 个字符");
    expect(validateRegisterInput({ username: "kefu_01", password: "123456" })).toBeNull();
  });

  it("should keep the seeded demo account and translate backend roles", () => {
    expect(DEMO_PASSWORD.length).toBeGreaterThanOrEqual(MIN_PASSWORD_LENGTH);
    expect(DEMO_USERNAME).toBe("kefu");
    expect(roleLabel("agent")).toBe("客服坐席");
    expect(roleLabel("auditor")).toBe("auditor");
  });
});

describe("login", () => {
  it("should call the backend and turn the session into an AuthUser", async () => {
    vi.mocked(loginRequest).mockResolvedValue(SESSION);

    const user = await login({ username: " kefu ", password: "123456" });

    expect(loginRequest).toHaveBeenCalledWith({ username: "kefu", password: "123456" });
    expect(user).toEqual({ ...API_USER, token: "jwt-token" });
  });

  it("should reject invalid input before hitting the backend", async () => {
    await expect(login({ username: "kefu", password: "123" })).rejects.toThrow("密码至少 6 位");
    expect(loginRequest).not.toHaveBeenCalled();
  });

  it("should surface the backend 401 detail", async () => {
    vi.mocked(loginRequest).mockRejectedValue(new ApiError(401, "用户名或密码错误"));

    await expect(login({ username: "kefu", password: "wrong-pass" })).rejects.toThrow(
      "用户名或密码错误",
    );
  });
});

describe("register", () => {
  it("should register then log in with the same credentials", async () => {
    vi.mocked(registerRequest).mockResolvedValue(API_USER);
    vi.mocked(loginRequest).mockResolvedValue(SESSION);

    const user = await register({
      username: " kefu_01 ",
      password: "123456",
      displayName: " 新同事 ",
    });

    expect(registerRequest).toHaveBeenCalledWith({
      username: "kefu_01",
      password: "123456",
      displayName: "新同事",
    });
    expect(loginRequest).toHaveBeenCalledWith({ username: "kefu_01", password: "123456" });
    expect(user.token).toBe("jwt-token");
  });

  it("should surface the 409 detail when the username is taken", async () => {
    vi.mocked(registerRequest).mockRejectedValue(new ApiError(409, "用户名已被注册"));

    await expect(register({ username: "kefu", password: "123456" })).rejects.toThrow(
      "用户名已被注册",
    );
    expect(loginRequest).not.toHaveBeenCalled();
  });
});

describe("verifySession", () => {
  const stored: AuthUser = { ...API_USER, token: "jwt-token" };

  it("should refresh the profile from /auth/me and keep the token", async () => {
    vi.mocked(meRequest).mockResolvedValue({ ...API_USER, displayName: "客服小美（新）" });

    const fresh = await verifySession(stored);

    expect(meRequest).toHaveBeenCalledWith("jwt-token");
    expect(fresh).toEqual({ ...API_USER, displayName: "客服小美（新）", token: "jwt-token" });
  });

  it("should return null when the token is rejected with 401 or 403", async () => {
    vi.mocked(meRequest).mockRejectedValue(new ApiError(401, "未认证或登录已过期"));
    await expect(verifySession(stored)).resolves.toBeNull();

    vi.mocked(meRequest).mockRejectedValue(new ApiError(403, "Forbidden"));
    await expect(verifySession(stored)).resolves.toBeNull();
  });

  it("should rethrow other failures so the caller can keep the local session", async () => {
    vi.mocked(meRequest).mockRejectedValue(new ApiError(0, "无法连接后端服务"));

    await expect(verifySession(stored)).rejects.toThrow("无法连接后端服务");
  });
});
