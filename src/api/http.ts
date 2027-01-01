const DEFAULT_API_BASE_URL = "http://localhost:8000";
const API_PREFIX = "/api/v1";

export const NETWORK_ERROR_MESSAGE = "无法连接后端服务，请确认后端已启动后重试";

interface ProblemDetails {
  readonly title?: string;
  readonly detail?: string;
  readonly errors?: readonly {
    readonly loc?: readonly (string | number)[];
    readonly msg?: string;
  }[];
}

/** 后端统一错误响应（RFC 9457 Problem Details）在前端的映射 */
export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;
  readonly fieldErrors: Readonly<Record<string, string>>;

  constructor(status: number, detail: string, fieldErrors: Record<string, string> = {}) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.fieldErrors = fieldErrors;
  }
}

/** 后端地址来自 .env.local 的 NEXT_PUBLIC_API_BASE_URL，缺省指向本机 FastAPI（8000） */
export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  const base = configured && configured.length > 0 ? configured : DEFAULT_API_BASE_URL;
  return base.replace(/\/+$/, "");
}

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ApiRequestOptions {
  readonly method?: HttpMethod;
  readonly body?: unknown;
  /** 已登录用户的 JWT，会以 Authorization: Bearer 头发送 */
  readonly token?: string;
  readonly signal?: AbortSignal;
}

async function toApiError(response: Response): Promise<ApiError> {
  let problem: ProblemDetails = {};
  try {
    problem = (await response.json()) as ProblemDetails;
  } catch {
    // 非 JSON 错误体（网关 502 等）用状态码兜底
  }
  const fieldErrors: Record<string, string> = {};
  for (const item of problem.errors ?? []) {
    const field = item.loc?.at(-1);
    if (typeof field === "string" && item.msg) {
      fieldErrors[field] = item.msg;
    }
  }
  return new ApiError(
    response.status,
    problem.detail ?? `请求失败（HTTP ${response.status}）`,
    fieldErrors,
  );
}

/**
 * 统一的后端请求入口：自动拼 /api/v1 前缀、序列化 JSON、带 Bearer token，
 * 把 Problem Details 转成 ApiError，网络失败转成可读文案。
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = "GET", body, token, signal } = options;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${API_PREFIX}${path}`, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(signal ? { signal } : {}),
    });
  } catch (caught) {
    if (signal?.aborted) {
      throw caught;
    }
    throw new ApiError(0, NETWORK_ERROR_MESSAGE);
  }

  if (!response.ok) {
    throw await toApiError(response);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}
