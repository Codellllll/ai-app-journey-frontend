import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, apiRequest, getApiBaseUrl, NETWORK_ERROR_MESSAGE } from "./http";

type FetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function stubFetch(impl: FetchFn) {
  const mock = vi.fn(impl);
  vi.stubGlobal("fetch", mock);
  return mock;
}

function firstCall(
  mock: ReturnType<typeof stubFetch>,
): [RequestInfo | URL, RequestInit | undefined] {
  const call = mock.mock.calls[0];
  if (!call) {
    throw new Error("fetch 没有被调用");
  }
  return [call[0], call[1]];
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("getApiBaseUrl", () => {
  it("should fall back to local FastAPI and strip trailing slashes", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    expect(getApiBaseUrl()).toBe("http://localhost:8000");

    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://api.example.com/");
    expect(getApiBaseUrl()).toBe("https://api.example.com");
  });
});

describe("apiRequest", () => {
  it("should POST JSON to /api/v1 and return parsed body", async () => {
    const fetchMock = stubFetch(async () => jsonResponse(200, { accessToken: "jwt" }));

    const data = await apiRequest<{ accessToken: string }>("/auth/login", {
      method: "POST",
      body: { username: "kefu", password: "123456" },
    });

    expect(data).toEqual({ accessToken: "jwt" });
    const [url, init] = firstCall(fetchMock);
    expect(String(url)).toBe(`${getApiBaseUrl()}/api/v1/auth/login`);
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({
      Accept: "application/json",
      "Content-Type": "application/json",
    });
    expect(init?.body).toBe(JSON.stringify({ username: "kefu", password: "123456" }));
  });

  it("should send bearer token and no body for GET", async () => {
    const fetchMock = stubFetch(async () => jsonResponse(200, { id: "u-1" }));

    await apiRequest("/auth/me", { token: "jwt-token" });

    const [, init] = firstCall(fetchMock);
    expect(init?.method).toBe("GET");
    expect(init?.headers).toMatchObject({ Authorization: "Bearer jwt-token" });
    expect(init?.body).toBeUndefined();
  });

  it("should turn 401 Problem Details into ApiError carrying the backend detail", async () => {
    stubFetch(async () =>
      jsonResponse(401, {
        type: "about:blank",
        title: "Unauthorized",
        status: 401,
        detail: "用户名或密码错误",
        instance: "/api/v1/auth/login",
      }),
    );

    const caught = await apiRequest("/auth/login", { method: "POST", body: {} }).catch(
      (error: unknown) => error,
    );

    expect(caught).toBeInstanceOf(ApiError);
    if (caught instanceof ApiError) {
      expect(caught.status).toBe(401);
      expect(caught.detail).toBe("用户名或密码错误");
      expect(caught.message).toBe("用户名或密码错误");
    }
  });

  it("should expose 422 field errors by field name", async () => {
    stubFetch(async () =>
      jsonResponse(422, {
        title: "Validation Failed",
        status: 422,
        detail: "Request validation failed",
        errors: [{ loc: ["body", "username"], msg: "String should match pattern" }],
      }),
    );

    const caught = await apiRequest("/auth/register", { method: "POST", body: {} }).catch(
      (error: unknown) => error,
    );

    expect(caught).toBeInstanceOf(ApiError);
    if (caught instanceof ApiError) {
      expect(caught.fieldErrors).toEqual({ username: "String should match pattern" });
    }
  });

  it("should fall back to status text when the error body is not JSON", async () => {
    stubFetch(async () => new Response("<html>Bad Gateway</html>", { status: 502 }));

    const caught = await apiRequest("/auth/me", { token: "t" }).catch((error: unknown) => error);

    expect(caught).toBeInstanceOf(ApiError);
    if (caught instanceof ApiError) {
      expect(caught.status).toBe(502);
      expect(caught.detail).toBe("请求失败（HTTP 502）");
    }
  });

  it("should map network failures to a readable offline message", async () => {
    stubFetch(async () => {
      throw new TypeError("Failed to fetch");
    });

    const caught = await apiRequest("/auth/login", { method: "POST", body: {} }).catch(
      (error: unknown) => error,
    );

    expect(caught).toBeInstanceOf(ApiError);
    if (caught instanceof ApiError) {
      expect(caught.status).toBe(0);
      expect(caught.message).toBe(NETWORK_ERROR_MESSAGE);
    }
  });

  it("should rethrow the original error when the request was aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    stubFetch(async () => {
      throw new DOMException("The operation was aborted.", "AbortError");
    });

    const caught = await apiRequest("/auth/me", { token: "t", signal: controller.signal }).catch(
      (error: unknown) => error,
    );

    expect(caught).not.toBeInstanceOf(ApiError);
    expect(caught).toMatchObject({ name: "AbortError" });
  });
});
