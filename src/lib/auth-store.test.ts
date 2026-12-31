import { beforeEach, describe, expect, it, vi } from "vitest";

import { AUTH_STORAGE_KEY, type AuthUser } from "./auth";
import { getAuthSnapshot, getServerAuthSnapshot, subscribeAuth, writeAuthUser } from "./auth-store";

const DEMO_USER: AuthUser = {
  id: "mock-kefu",
  username: "kefu",
  displayName: "kefu",
  role: "客服坐席",
  token: "mock-token-a2VmdQ==",
};

describe("auth store", () => {
  beforeEach(() => {
    writeAuthUser(null);
  });

  it("should expose a not-ready server snapshot", () => {
    expect(getServerAuthSnapshot()).toEqual({ user: null, isReady: false });
  });

  it("should write, read and clear the stored user", () => {
    expect(getAuthSnapshot().user).toBeNull();

    writeAuthUser(DEMO_USER);
    expect(getAuthSnapshot().user?.token).toBe(DEMO_USER.token);
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toContain("kefu");

    writeAuthUser(null);
    expect(getAuthSnapshot().user).toBeNull();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });

  it("should notify subscribers on write and stop after unsubscribe", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAuth(listener);

    writeAuthUser(DEMO_USER);
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    writeAuthUser(null);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("should ignore corrupted stored payload", () => {
    localStorage.setItem(AUTH_STORAGE_KEY, "{not-json");
    expect(getAuthSnapshot().user).toBeNull();
  });
});
