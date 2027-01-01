import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createConversation,
  deleteConversation,
  getUsage,
  listConversations,
  listMessages,
  renameConversation,
  streamChat,
  toChatMessage,
  toChatSession,
  updateConversationViewerRole,
  type ApiConversation,
  type ApiMessage,
} from "./chat";
import { ApiError } from "./http";

interface CapturedCall {
  readonly url: string;
  readonly method: string | undefined;
  readonly headers: Record<string, string> | undefined;
  readonly body: string | undefined;
}

type FetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function stubFetch(respond: (call: CapturedCall) => Response | Promise<Response>) {
  const calls: CapturedCall[] = [];
  const impl: FetchFn = async (input, init) => {
    const call: CapturedCall = {
      url: String(input),
      method: init?.method,
      headers: init?.headers as Record<string, string> | undefined,
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return respond(call);
  };
  vi.stubGlobal("fetch", vi.fn(impl));
  return calls;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function sseResponse(chunks: readonly string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
  return new Response(stream, { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const CONVERSATION: ApiConversation = {
  id: "c-1",
  title: "新会话",
  messageCount: 0,
  totalTokens: 0,
  createdAt: "2027-01-01T00:00:00Z",
  updatedAt: "2027-01-01T00:00:00Z",
};

const MESSAGE: ApiMessage = {
  id: "m-1",
  conversationId: "c-1",
  role: "assistant",
  content: "内容",
  citations: [],
  usage: null,
  createdAt: "2027-01-01T00:00:01Z",
};

describe("conversations api", () => {
  it("should list conversations with limit/offset and bearer token", async () => {
    const calls = stubFetch(() => jsonResponse({ items: [CONVERSATION], total: 1 }));

    const page = await listConversations("jwt", { limit: 20, offset: 40 });

    expect(page.total).toBe(1);
    expect(calls[0]?.url).toMatch(/\/api\/v1\/conversations\?limit=20&offset=40$/);
    expect(calls[0]?.headers?.Authorization).toBe("Bearer jwt");
  });

  it("should pass viewerRole to POST and PATCH for the consultation view", async () => {
    const calls = stubFetch(() => jsonResponse(CONVERSATION));

    await createConversation("jwt", { viewerRole: "seller" });
    await updateConversationViewerRole("jwt", "c-1", "原会话", "buyer");

    expect(calls[0]?.body).toBe(JSON.stringify({ viewerRole: "seller" }));
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.url).toMatch(/\/api\/v1\/conversations\/c-1$/);
    expect(calls[1]?.body).toBe(JSON.stringify({ title: "原会话", viewerRole: "buyer" }));
  });

  it("should create with {} when no title and PATCH / DELETE the right ids", async () => {
    const calls = stubFetch((call) => {
      if (call.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return jsonResponse(CONVERSATION);
    });

    await createConversation("jwt");
    await createConversation("jwt", { title: "  给标题  " });
    await renameConversation("jwt", "c-1", "新标题");
    await deleteConversation("jwt", "c-1");

    expect(calls[0]?.url).toMatch(/\/api\/v1\/conversations$/);
    expect(calls[0]?.body).toBe("{}");
    expect(calls[1]?.body).toBe(JSON.stringify({ title: "给标题" }));
    expect(calls[2]?.method).toBe("PATCH");
    expect(calls[2]?.body).toBe(JSON.stringify({ title: "新标题" }));
    expect(calls[3]?.method).toBe("DELETE");
  });

  it("should forward the message cursor as before= query and encode the conversation id", async () => {
    const calls = stubFetch(() =>
      jsonResponse({ items: [MESSAGE], hasMore: true, nextBefore: "m-1" }),
    );

    const page = await listMessages("jwt", "c 1", { limit: 30, before: "m-9" });

    expect(page.hasMore).toBe(true);
    expect(page.nextBefore).toBe("m-1");
    expect(calls[0]?.url).toMatch(
      /\/api\/v1\/conversations\/c%201\/messages\?limit=30&before=m-9$/,
    );
  });

  it("should pass conversationId to /usage", async () => {
    const calls = stubFetch(() =>
      jsonResponse({
        summary: {
          callCount: 1,
          successCount: 1,
          errorCount: 0,
          promptTokens: 10,
          completionTokens: 20,
          totalTokens: 30,
          cost: 0.001,
        },
        items: [],
        total: 1,
      }),
    );

    const usage = await getUsage("jwt", { conversationId: "c-1", limit: 8 });

    expect(usage.summary.totalTokens).toBe(30);
    expect(calls[0]?.url).toMatch(/\/api\/v1\/usage\?conversationId=c-1&limit=8$/);
  });
});

describe("streamChat", () => {
  it("should dispatch SSE events in order to the handlers", async () => {
    const calls = stubFetch(() =>
      sseResponse([
        `event: user_message\ndata: ${JSON.stringify({ ...MESSAGE, id: "u-1", role: "user" })}\n\n`,
        'event: delta\ndata: {"delta":"你"}\n\nevent: delta\ndata: {"delta":"好"}\n\n',
        `event: done\ndata: ${JSON.stringify({ message: MESSAGE, conversation: CONVERSATION })}\n\n`,
      ]),
    );
    const seen: string[] = [];

    await streamChat(
      "jwt",
      { conversationId: "c-1", content: "你好", viewerRole: "seller" },
      {
        onUserMessage: (message) => seen.push(`user:${message.id}`),
        onDelta: (delta) => seen.push(`delta:${delta}`),
        onDone: (payload) => seen.push(`done:${payload.message?.id ?? "null"}`),
        onError: (payload) => seen.push(`error:${payload.code}`),
      },
    );

    expect(seen).toEqual(["user:u-1", "delta:你", "delta:好", "done:m-1"]);
    expect(calls[0]?.url).toMatch(/\/api\/v1\/chat\/stream$/);
    expect(calls[0]?.headers?.Accept).toBe("text/event-stream");
    expect(calls[0]?.body).toBe(
      JSON.stringify({ conversationId: "c-1", content: "你好", viewerRole: "seller" }),
    );
  });

  it("should reject with ApiError when the stream fails before opening", async () => {
    stubFetch(() =>
      jsonResponse({ title: "Not Found", status: 404, detail: "会话不存在：c-x" }, 404),
    );

    const caught = await streamChat("jwt", { conversationId: "c-x", content: "你好" }, {}).catch(
      (error: unknown) => error,
    );

    expect(caught).toBeInstanceOf(ApiError);
    if (caught instanceof ApiError) {
      expect(caught.status).toBe(404);
      expect(caught.message).toBe("会话不存在：c-x");
    }
  });

  it("should report an SSE error event to onError", async () => {
    stubFetch(() =>
      sseResponse(['event: error\ndata: {"code":"llm_timeout","message":"上游超时"}\n\n']),
    );
    const errors: string[] = [];

    await streamChat(
      "jwt",
      { conversationId: "c-1", content: "嗨" },
      {
        onError: (payload) => errors.push(`${payload.code}:${payload.message}`),
      },
    );

    expect(errors).toEqual(["llm_timeout:上游超时"]);
  });
});

describe("toChatMessage", () => {
  it("should map conversationId to sessionId and keep optional usage/citations", () => {
    const mapped = toChatMessage({
      ...MESSAGE,
      role: "user",
      usage: { promptTokens: 3, completionTokens: 4, totalTokens: 7 },
      citations: [
        {
          documentId: "d-1",
          documentName: "规则.pdf",
          page: 2,
          chunkId: "ch-1",
          chunkIndex: 0,
          snippet: "片段",
          score: 0.9,
        },
      ],
    });

    expect(mapped.sessionId).toBe("c-1");
    expect(mapped.role).toBe("user");
    expect(mapped.usage?.totalTokens).toBe(7);
    expect(mapped.citations).toHaveLength(1);
  });
});

describe("toChatSession", () => {
  it("should default viewerRole to unspecified when the backend does not return it", () => {
    expect(toChatSession(CONVERSATION).viewerRole).toBe("unspecified");
    expect(toChatSession({ ...CONVERSATION, viewerRole: "buyer" }).viewerRole).toBe("buyer");
    expect(toChatSession({ ...CONVERSATION, viewerRole: "unknown" }).viewerRole).toBe(
      "unspecified",
    );
  });
});
