import { describe, expect, it } from "vitest";

import { countTokens } from "./chat-types";
import {
  appendUserMessage,
  createSession,
  listMessages,
  listSessions,
  streamAssistantReply,
} from "./mock-chat";

describe("countTokens", () => {
  it("should count CJK characters one by one and latin runs by four", () => {
    expect(countTokens("你好")).toBe(2);
    expect(countTokens("hello world")).toBe(4);
    expect(countTokens("")).toBe(0);
  });
});

describe("mock chat API", () => {
  it("should stream deltas in order and record token usage on the session", async () => {
    const session = await createSession();
    appendUserMessage(session.id, "账号被封怎么申诉？");

    const deltas: string[] = [];
    const reply = await streamAssistantReply({
      sessionId: session.id,
      prompt: "账号被封怎么申诉？",
      onDelta: (delta) => deltas.push(delta),
    });

    expect(deltas.length).toBeGreaterThan(1);
    expect(deltas.join("")).toBe(reply.content);
    expect(reply.role).toBe("assistant");
    expect(reply.usage?.totalTokens).toBe(
      (reply.usage?.promptTokens ?? 0) + (reply.usage?.completionTokens ?? 0),
    );

    const history = await listMessages(session.id);
    expect(history.map((message) => message.role)).toEqual(["user", "assistant"]);

    const sessions = await listSessions();
    const updated = sessions.find((item) => item.id === session.id);
    expect(updated?.title).toBe("账号被封怎么申诉？");
    expect(updated?.totalTokens).toBeGreaterThan(0);
  });

  it("should stop streaming and keep partial content when aborted", async () => {
    const session = await createSession();
    const controller = new AbortController();
    const deltas: string[] = [];

    const reply = await streamAssistantReply({
      sessionId: session.id,
      prompt: "账号被封怎么申诉？",
      signal: controller.signal,
      onDelta: (delta) => {
        deltas.push(delta);
        controller.abort();
      },
    });

    expect(deltas).toHaveLength(1);
    expect(reply.content).toBe(deltas[0]);
    expect(reply.usage?.completionTokens).toBeGreaterThan(0);
  });

  it("should reject when the session does not exist", async () => {
    await expect(listMessages("session-missing")).rejects.toThrow("会话不存在或已被删除");
    expect(() => appendUserMessage("session-missing", "你好")).toThrow("会话不存在或已被删除");
  });
});
