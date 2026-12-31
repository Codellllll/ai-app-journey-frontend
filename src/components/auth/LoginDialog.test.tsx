import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from "@/components/providers/AuthProvider";

import { LoginDialog } from "./LoginDialog";

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn() }),
}));

function renderDialog(onOpenChange = vi.fn()) {
  render(
    <AuthProvider>
      <LoginDialog open onOpenChange={onOpenChange} />
    </AuthProvider>,
  );
  return { onOpenChange };
}

describe("LoginDialog", () => {
  beforeEach(() => {
    localStorage.clear();
    pushMock.mockClear();
  });

  it("should show a validation error when the password is too short", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.type(screen.getByLabelText("用户名"), "kefu");
    await user.type(screen.getByLabelText("密码"), "123");
    await user.click(screen.getByRole("button", { name: "登录" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("密码至少 6 位");
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("should log in and navigate to the chat page", async () => {
    const user = userEvent.setup();
    const { onOpenChange } = renderDialog();

    await user.type(screen.getByLabelText("用户名"), "kefu");
    await user.type(screen.getByLabelText("密码"), "123456");
    await user.click(screen.getByRole("button", { name: "登录" }));

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith("/chat"));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(localStorage.getItem("ai-app-journey.auth")).toContain("kefu");
  });
});
