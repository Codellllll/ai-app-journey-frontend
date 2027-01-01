import type { ChatMessage, ChatSession } from "@/api/chat-types";

/** 追加消息（按 id 去重，流式 done 与历史分页可能带回同一条） */
export function appendUniqueMessage(messages: ChatMessage[], message: ChatMessage): ChatMessage[] {
  return messages.some((item) => item.id === message.id) ? messages : [...messages, message];
}

/**
 * 把「更早的一页」拼到当前消息前面：按 id 去重，保持旧→新顺序。
 * 只做纯数据拼接；滚动位置由 MessageList 在 useLayoutEffect 里补偿。
 */
export function mergeOlderMessages(
  older: readonly ChatMessage[],
  current: ChatMessage[],
): ChatMessage[] {
  const seen = new Set(current.map((item) => item.id));
  const fresh = older.filter((item) => !seen.has(item.id));
  return fresh.length === 0 ? current : [...fresh, ...current];
}

/** 会话新增/更新后按 updatedAt 倒序重排（后端列表也是这个顺序） */
export function upsertSession(sessions: ChatSession[], next: ChatSession): ChatSession[] {
  const merged = sessions.some((item) => item.id === next.id)
    ? sessions.map((item) => (item.id === next.id ? next : item))
    : [next, ...sessions];
  return [...merged].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** 会话列表分页追加：按 id 去重（offset 期间若有会话更新可能重复返回） */
export function appendUniqueSessions(
  sessions: ChatSession[],
  incoming: readonly ChatSession[],
): ChatSession[] {
  const seen = new Set(sessions.map((item) => item.id));
  const fresh = incoming.filter((item) => !seen.has(item.id));
  return fresh.length === 0 ? sessions : [...sessions, ...fresh];
}
