import { afterEach, describe, expect, it, vi } from "vitest";

import { loginRequest, meRequest, registerRequest } from "./auth";

type FetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

interface CapturedCall {
  readonly url: string;
  readonly method: string | undefined;
  readonly headers: Record<string, string> | undefined;
  readonly body: string | undefined;
}

function stubJsonResponse(body: unknown, status = 200) {
  const calls: CapturedCall[] = [];
  const impl: FetchFn = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method,
      headers: init?.headers as Record<string, string> | undefined,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  vi.stubGlobal("fetch", vi.fn(impl));
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const API_USER = { id: "u-1", username: "kefu", displayName: "客服小美", role: "agent" };

describe("auth api", () => {
  it("should POST credentials to /api/v1/auth/login and return the session", async () => {
    const session = {
      accessToken: "jwt-token",
      tokenType: "bearer",
      expiresIn: 86400,
      user: API_USER,
    };
    const calls = stubJsonResponse(session);

    const result = await loginRequest({ username: "kefu", password: "123456" });

    expect(result).toEqual(session);
    expect(calls[0]?.url).toMatch(/\/api\/v1\/auth\/login$/);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ username: "kefu", password: "123456" }));
  });

  it("should register with displayName only when it is non-empty", async () => {
    const calls = stubJsonResponse(API_USER, 201);

    await registerRequest({ username: "kefu", password: "123456", displayName: "  客服小美  " });
    await registerRequest({ username: "kefu", password: "123456", displayName: "   " });

    expect(calls[0]?.url).toMatch(/\/api\/v1\/auth\/register$/);
    expect(calls[0]?.body).toBe(
      JSON.stringify({ username: "kefu", password: "123456", displayName: "客服小美" }),
    );
    expect(calls[1]?.body).toBe(JSON.stringify({ username: "kefu", password: "123456" }));
  });

  it("should GET /api/v1/auth/me with the bearer token", async () => {
    const calls = stubJsonResponse(API_USER);

    const user = await meRequest("jwt-token");

    expect(user).toEqual(API_USER);
    expect(calls[0]?.url).toMatch(/\/api\/v1\/auth\/me$/);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers?.Authorization).toBe("Bearer jwt-token");
  });
});
