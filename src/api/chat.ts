import { apiFetch, apiRequest } from "./http";
import { readSseEvents } from "./sse";
import type { ChatMessage, ChatRole, ChatSession, TokenUsage } from "./chat-types";
import type { ViewerRole } from "@/lib/viewer-role";
import { normalizeViewerRole } from "@/lib/viewer-role";

/** GET /api/v1/conversations 的单项与后端 ConversationRead 一致（camelCase） */
export interface ApiConversation {
  readonly id: string;
  readonly title: string;
  readonly messageCount: number;
  readonly totalTokens: number;
  readonly createdAt: string;
  readonly updatedAt: string;
  /** 咨询视角（F-18）：后端老版本不返回时缺省，前端按 unspecified 处理 */
  readonly viewerRole?: string | null;
}

export interface ApiConversationList {
  readonly items: ApiConversation[];
  readonly total: number;
}

export interface ApiCitation {
  readonly documentId: string;
  readonly documentName: string;
  readonly page: number | null;
  readonly chunkId: string;
  readonly chunkIndex: number;
  readonly snippet: string;
  readonly score: number;
}

/** 与后端 MessageRead 一致：usage 三列齐全才有值，否则 null */
export interface ApiMessage {
  readonly id: string;
  readonly conversationId: string;
  readonly role: string;
  readonly content: string;
  readonly citations: ApiCitation[];
  readonly usage: TokenUsage | null;
  readonly createdAt: string;
}

export interface ApiMessageList {
  readonly items: ApiMessage[];
  readonly hasMore: boolean;
  readonly nextBefore: string | null;
}

export interface ApiUsageSummary {
  readonly callCount: number;
  readonly successCount: number;
  readonly errorCount: number;
  readonly promptTokens: number;
  readonly completionTokens: number;
  readonly totalTokens: number;
  readonly cost: number;
}

export interface ApiLlmCall {
  readonly id: string;
  readonly conversationId: string | null;
  readonly messageId: string | null;
  readonly model: string;
  readonly promptTokens: number;
  readonly completionTokens: number;
  readonly totalTokens: number;
  readonly latencyMs: number;
  readonly cost: number;
  readonly status: string;
  readonly error: string | null;
  readonly retryCount: number;
  readonly createdAt: string;
}

export interface ApiUsage {
  readonly summary: ApiUsageSummary;
  readonly items: ApiLlmCall[];
  readonly total: number;
}

export interface ChatStreamDone {
  readonly message: ApiMessage | null;
  readonly conversation: ApiConversation | null;
}

export interface ChatStreamError {
  readonly code: string;
  readonly message: string;
}

export interface ChatStreamHandlers {
  readonly onUserMessage?: (message: ApiMessage) => void;
  readonly onDelta?: (delta: string) => void;
  readonly onDone?: (payload: ChatStreamDone) => void;
  readonly onError?: (payload: ChatStreamError) => void;
}

function buildQuery(params: Record<string, string | number | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

function parseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** GET /api/v1/conversations?limit&offset —— offset 分页，按 updatedAt 倒序 */
export async function listConversations(
  token: string,
  params: { limit?: number; offset?: number } = {},
): Promise<ApiConversationList> {
  return apiRequest<ApiConversationList>(
    `/conversations${buildQuery({ limit: params.limit, offset: params.offset })}`,
    { token },
  );
}

/** POST /api/v1/conversations —— 不传标题则用后端默认「新会话」；可带会话级视角 viewerRole */
export async function createConversation(
  token: string,
  options: { title?: string; viewerRole?: ViewerRole } = {},
): Promise<ApiConversation> {
  const trimmed = options.title?.trim();
  return apiRequest<ApiConversation>("/conversations", {
    method: "POST",
    token,
    body: {
      ...(trimmed ? { title: trimmed } : {}),
      ...(options.viewerRole ? { viewerRole: options.viewerRole } : {}),
    },
  });
}

export async function getConversation(
  token: string,
  conversationId: string,
): Promise<ApiConversation> {
  return apiRequest<ApiConversation>(`/conversations/${encodeURIComponent(conversationId)}`, {
    token,
  });
}

/** PATCH /api/v1/conversations/{id} —— 标题 1–64 字符（后端会 strip + 校验） */
export async function renameConversation(
  token: string,
  conversationId: string,
  title: string,
): Promise<ApiConversation> {
  return apiRequest<ApiConversation>(`/conversations/${encodeURIComponent(conversationId)}`, {
    method: "PATCH",
    token,
    body: { title },
  });
}

/**
 * PATCH /api/v1/conversations/{id} —— 切换会话级咨询视角（F-18 买家 / 卖家 / 未指定）。
 * 后端 PATCH 目前要求 title，所以带上原标题一起提交。
 */
export async function updateConversationViewerRole(
  token: string,
  conversationId: string,
  title: string,
  viewerRole: ViewerRole,
): Promise<ApiConversation> {
  return apiRequest<ApiConversation>(`/conversations/${encodeURIComponent(conversationId)}`, {
    method: "PATCH",
    token,
    body: { title, viewerRole },
  });
}

/** DELETE /api/v1/conversations/{id} —— 204，会话连同消息一起删 */
export async function deleteConversation(token: string, conversationId: string): Promise<void> {
  await apiRequest<void>(`/conversations/${encodeURIComponent(conversationId)}`, {
    method: "DELETE",
    token,
  });
}

/**
 * GET /api/v1/conversations/{id}/messages?limit&before —— 游标分页：
 * 不带 before 取最新 limit 条；带 before(= 上一页第一条的 id) 取更早的 limit 条；
 * 返回的 items 按时间升序（旧→新），hasMore=false 表示到头，nextBefore 是下一页的游标。
 */
export async function listMessages(
  token: string,
  conversationId: string,
  params: { limit?: number; before?: string | null; signal?: AbortSignal } = {},
): Promise<ApiMessageList> {
  return apiRequest<ApiMessageList>(
    `/conversations/${encodeURIComponent(conversationId)}/messages${buildQuery({
      limit: params.limit,
      before: params.before,
    })}`,
    { token, signal: params.signal },
  );
}

/** GET /api/v1/usage?conversationId&limit&offset —— 调用明细 + 汇总（tokens / 耗时 / 成本） */
export async function getUsage(
  token: string,
  params: { conversationId?: string | null; limit?: number; offset?: number } = {},
): Promise<ApiUsage> {
  return apiRequest<ApiUsage>(
    `/usage${buildQuery({
      conversationId: params.conversationId,
      limit: params.limit,
      offset: params.offset,
    })}`,
    { token },
  );
}

/**
 * POST /api/v1/chat/stream —— SSE 事件：user_message / delta* / done | error。
 * 流开始前的 4xx（会话不存在、401、422）是普通 JSON，会以 ApiError 抛出；
 * 客户端 abort 时 fetch 读取会抛 AbortError，服务端会把已生成部分落库。
 */
export async function streamChat(
  token: string,
  body: { conversationId: string; content: string; viewerRole?: ViewerRole },
  handlers: ChatStreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  const response = await apiFetch("/chat/stream", {
    method: "POST",
    body,
    token,
    signal,
    accept: "text/event-stream",
  });
  if (!response.body) {
    throw new Error("当前浏览器不支持流式响应");
  }
  for await (const frame of readSseEvents(response.body)) {
    if (frame.event === "delta") {
      const payload = parseJson<{ delta: string }>(frame.data);
      if (payload?.delta) {
        handlers.onDelta?.(payload.delta);
      }
      continue;
    }
    if (frame.event === "user_message") {
      const message = parseJson<ApiMessage>(frame.data);
      if (message) {
        handlers.onUserMessage?.(message);
      }
      continue;
    }
    if (frame.event === "done") {
      const payload = parseJson<ChatStreamDone>(frame.data);
      if (payload) {
        handlers.onDone?.(payload);
      }
      continue;
    }
    if (frame.event === "error") {
      const payload = parseJson<ChatStreamError>(frame.data);
      if (payload) {
        handlers.onError?.(payload);
      }
    }
  }
}

const toRole = (role: string): ChatRole => (role === "assistant" ? "assistant" : "user");

/** 后端 MessageRead → 界面用的 ChatMessage（sessionId 沿用旧字段名，对应 conversationId） */
export function toChatMessage(message: ApiMessage): ChatMessage {
  return {
    id: message.id,
    sessionId: message.conversationId,
    role: toRole(message.role),
    content: message.content,
    createdAt: message.createdAt,
    ...(message.usage ? { usage: message.usage } : {}),
    ...(message.citations.length > 0 ? { citations: message.citations } : {}),
  };
}

export function toChatSession(conversation: ApiConversation): ChatSession {
  return {
    id: conversation.id,
    title: conversation.title,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
    messageCount: conversation.messageCount,
    totalTokens: conversation.totalTokens,
    viewerRole: normalizeViewerRole(conversation.viewerRole),
  };
}
