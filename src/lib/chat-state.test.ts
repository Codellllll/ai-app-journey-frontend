import { describe, expect, it } from "vitest";

import type { ChatMessage, ChatSession } from "@/api/chat-types";

import {
  appendUniqueMessage,
  appendUniqueSessions,
  mergeOlderMessages,
  upsertSession,
} from "./chat-state";

function message(id: string, content = id): ChatMessage {
  return { id, sessionId: "c-1", role: "user", content, createdAt: "2027-01-01T00:00:00Z" };
}

function session(id: string, updatedAt: string): ChatSession {
  return {
    id,
    title: id,
    createdAt: updatedAt,
    updatedAt,
    messageCount: 0,
    totalTokens: 0,
    viewerRole: "unspecified",
  };
}

describe("chat-state", () => {
  it("should append a message only once by id", () => {
    const list = [message("m1")];
    expect(appendUniqueMessage(list, message("m2")).map((m) => m.id)).toEqual(["m1", "m2"]);
    expect(appendUniqueMessage(list, message("m1"))).toBe(list);
  });

  it("should prepend older messages in order and drop ids already present", () => {
    const current = [message("m3"), message("m4")];
    const merged = mergeOlderMessages([message("m1"), message("m2"), message("m3")], current);

    expect(merged.map((m) => m.id)).toEqual(["m1", "m2", "m3", "m4"]);
    expect(mergeOlderMessages([message("m3")], current)).toBe(current);
  });

  it("should upsert sessions and keep them sorted by updatedAt desc", () => {
    const list = [session("b", "2027-01-02T00:00:00Z"), session("a", "2027-01-01T00:00:00Z")];
    const updated = upsertSession(list, session("a", "2027-01-03T00:00:00Z"));

    expect(updated.map((s) => s.id)).toEqual(["a", "b"]);
    expect(upsertSession(list, session("c", "2026-12-31T00:00:00Z")).map((s) => s.id)).toEqual([
      "b",
      "a",
      "c",
    ]);
  });

  it("should append sessions from the next offset page without duplicates", () => {
    const list = [session("a", "2027-01-02T00:00:00Z")];
    const next = appendUniqueSessions(list, [
      session("a", "2027-01-02T00:00:00Z"),
      session("b", "2027-01-01T00:00:00Z"),
    ]);

    expect(next.map((s) => s.id)).toEqual(["a", "b"]);
  });
});
