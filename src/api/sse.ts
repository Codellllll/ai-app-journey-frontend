export interface SseEvent {
  readonly event: string;
  readonly data: string;
}

const FRAME_BOUNDARY = /\r?\n\r?\n/;

function parseFrame(frame: string): SseEvent | null {
  let eventName = "message";
  const dataLines: string[] = [];
  for (const line of frame.split(/\r?\n/)) {
    if (line === "" || line.startsWith(":")) {
      continue;
    }
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) {
      value = value.slice(1);
    }
    if (field === "event") {
      eventName = value || "message";
    } else if (field === "data") {
      dataLines.push(value);
    }
  }
  if (dataLines.length === 0) {
    return null;
  }
  return { event: eventName, data: dataLines.join("\n") };
}

/**
 * 增量解析 text/event-stream 字节流：按空行切帧，产出 { event, data }。
 * 一个帧可能被拆在两次 read 里，这里用 buffer 拼接后再切，兼容 \n 与 \r\n。
 */
export async function* readSseEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<SseEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  const drain = function* (final: boolean): Generator<SseEvent> {
    let match = FRAME_BOUNDARY.exec(buffer);
    while (match) {
      const frame = buffer.slice(0, match.index);
      buffer = buffer.slice(match.index + match[0].length);
      const parsed = parseFrame(frame);
      if (parsed) {
        yield parsed;
      }
      match = FRAME_BOUNDARY.exec(buffer);
    }
    if (final && buffer.trim() !== "") {
      const parsed = parseFrame(buffer);
      buffer = "";
      if (parsed) {
        yield parsed;
      }
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      yield* drain(false);
    }
    buffer += decoder.decode();
    yield* drain(true);
  } finally {
    reader.releaseLock();
  }
}
