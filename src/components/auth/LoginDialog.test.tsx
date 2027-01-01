import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { loginRequest, meRequest, registerRequest } from "@/api/auth";
import { ApiError } from "@/api/http";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { AUTH_STORAGE_KEY } from "@/lib/auth";

import { LoginDialog } from "./LoginDialog";

vi.mock("@/api/auth", () => ({
  loginRequest: vi.fn(),
  registerRequest: vi.fn(),
  meRequest: vi.fn(),
}));

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn() }),
}));

const API_USER = { id: "u-1", username: "kefu", displayName: "客服小美", role: "agent" };
const SESSION = {
  accessToken: "jwt-token",
  tokenType: "bearer",
  expiresIn: 86400,
  user: API_USER,
};

function renderDialog(onOpenChange = vi.fn()) {
  render(
    <AuthProvider>
      <LoginDialog open onOpenChange={onOpenChange} />
    </AuthProvider>,
  );
  return { onOpenChange };
}

describe("LoginDialog（对接后端 auth 接口）", () => {
  beforeEach(() => {
    localStorage.clear();
    pushMock.mockClear();
    vi.clearAllMocks();
    vi.mocked(loginRequest).mockResolvedValue(SESSION);
    vi.mocked(meRequest).mockResolvedValue(API_USER);
    vi.mocked(registerRequest).mockResolvedValue(API_USER);
  });

  it("should show a validation error when the password is too short", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.type(screen.getByLabelText("用户名"), "kefu");
    await user.type(screen.getByLabelText("密码"), "123");
    await user.click(screen.getByRole("button", { name: "登录" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("密码至少 6 位");
    expect(loginRequest).not.toHaveBeenCalled();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("should log in through the backend, store the token and navigate to chat", async () => {
    const user = userEvent.setup();
    const { onOpenChange } = renderDialog();

    await user.type(screen.getByLabelText("用户名"), "kefu");
    await user.type(screen.getByLabelText("密码"), "123456");
    await user.click(screen.getByRole("button", { name: "登录" }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith("/chat"));
    expect(loginRequest).toHaveBeenCalledWith({ username: "kefu", password: "123456" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    const stored = localStorage.getItem(AUTH_STORAGE_KEY) ?? "";
    expect(stored).toContain("jwt-token");
    expect(stored).toContain("客服小美");
  });

  it("should show the backend 401 detail when the credentials are wrong", async () => {
    vi.mocked(loginRequest).mockRejectedValue(new ApiError(401, "用户名或密码错误"));
    const user = userEvent.setup();
    renderDialog();

    await user.type(screen.getByLabelText("用户名"), "kefu");
    await user.type(screen.getByLabelText("密码"), "wrong-pass");
    await user.click(screen.getByRole("button", { name: "登录" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("用户名或密码错误");
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("should register a new account and log in automatically", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole("button", { name: "没有账号？去注册" }));
    await user.type(screen.getByLabelText("用户名"), "kefu_01");
    await user.type(screen.getByLabelText("显示名（可选）"), "新同事");
    await user.type(screen.getByLabelText("密码"), "abcdef");
    await user.type(screen.getByLabelText("确认密码"), "abcdef");
    await user.click(screen.getByRole("button", { name: "注册并登录" }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith("/chat"));
    expect(registerRequest).toHaveBeenCalledWith({
      username: "kefu_01",
      password: "abcdef",
      displayName: "新同事",
    });
    expect(loginRequest).toHaveBeenCalledWith({ username: "kefu_01", password: "abcdef" });
  });

  it("should reject a mismatched password confirmation before calling the backend", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole("button", { name: "没有账号？去注册" }));
    await user.type(screen.getByLabelText("用户名"), "kefu_01");
    await user.type(screen.getByLabelText("密码"), "abcdef");
    await user.type(screen.getByLabelText("确认密码"), "abcdeg");
    await user.click(screen.getByRole("button", { name: "注册并登录" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("两次输入的密码不一致");
    expect(registerRequest).not.toHaveBeenCalled();
  });

  it("should show the 409 detail when the username is already taken", async () => {
    vi.mocked(registerRequest).mockRejectedValue(new ApiError(409, "用户名已被注册"));
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole("button", { name: "没有账号？去注册" }));
    await user.type(screen.getByLabelText("用户名"), "kefu");
    await user.type(screen.getByLabelText("密码"), "abcdef");
    await user.type(screen.getByLabelText("确认密码"), "abcdef");
    await user.click(screen.getByRole("button", { name: "注册并登录" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("用户名已被注册");
    expect(pushMock).not.toHaveBeenCalled();
  });
});
