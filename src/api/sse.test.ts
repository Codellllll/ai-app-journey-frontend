import { describe, expect, it } from "vitest";

import { readSseEvents, type SseEvent } from "./sse";

function streamOf(chunks: readonly string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
}

async function collect(chunks: readonly string[]): Promise<SseEvent[]> {
  const events: SseEvent[] = [];
  for await (const event of readSseEvents(streamOf(chunks))) {
    events.push(event);
  }
  return events;
}

describe("readSseEvents", () => {
  it("should parse frames that are split across chunks", async () => {
    const events = await collect([
      'event: user_message\ndata: {"id":"1"}\n\n',
      'event: delta\ndata: {"delta":"你"}\n\nevent: del',
      'ta\ndata: {"delta":"好"}\n\n',
      'event: done\ndata: {"message":null}\n\n',
    ]);

    expect(events).toEqual([
      { event: "user_message", data: '{"id":"1"}' },
      { event: "delta", data: '{"delta":"你"}' },
      { event: "delta", data: '{"delta":"好"}' },
      { event: "done", data: '{"message":null}' },
    ]);
  });

  it("should handle CRLF, comment lines and a missing event name", async () => {
    const events = await collect([": keep-alive\r\n\r\ndata: plain\r\n\r\n"]);

    expect(events).toEqual([{ event: "message", data: "plain" }]);
  });

  it("should join multi-line data fields and skip frames without data", async () => {
    const events = await collect(["event: ping\n\nevent: note\ndata: line1\ndata: line2\n\n"]);

    expect(events).toEqual([{ event: "note", data: "line1\nline2" }]);
  });

  it("should flush a trailing frame that has no final blank line", async () => {
    const events = await collect(['event: delta\ndata: {"delta":"x"}']);

    expect(events).toEqual([{ event: "delta", data: '{"delta":"x"}' }]);
  });
});
