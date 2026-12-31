import { describe, expect, it } from "vitest";

import { mockLogin, validateLoginInput, MIN_PASSWORD_LENGTH } from "./auth";

describe("auth", () => {
  it("should validate username and password length", () => {
    expect(validateLoginInput({ username: "a", password: "123456" })).toBe("用户名至少 2 个字符");
    expect(validateLoginInput({ username: "kefu", password: "123" })).toBe(
      `密码至少 ${MIN_PASSWORD_LENGTH} 位`,
    );
    expect(validateLoginInput({ username: "kefu", password: "123456" })).toBeNull();
  });

  it("should return a mock user with token on valid input", async () => {
    const user = await mockLogin({ username: " kefu ", password: "123456" });

    expect(user.username).toBe("kefu");
    expect(user.displayName).toBe("kefu");
    expect(user.token).toMatch(/^mock-token-/);
  });

  it("should reject invalid credentials from mockLogin", async () => {
    await expect(mockLogin({ username: "kefu", password: "123" })).rejects.toThrow("密码至少 6 位");
  });
});
