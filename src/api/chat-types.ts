import type { ApiCitation } from "./chat";
import type { ViewerRole } from "@/lib/viewer-role";

export type ChatRole = "user" | "assistant";

export interface TokenUsage {
  readonly promptTokens: number;
  readonly completionTokens: number;
  readonly totalTokens: number;
}

export interface ChatMessage {
  readonly id: string;
  /** 所属会话 id（后端字段名是 conversationId，界面沿用了 sessionId） */
  readonly sessionId: string;
  readonly role: ChatRole;
  readonly content: string;
  readonly createdAt: string;
  readonly usage?: TokenUsage;
  readonly citations?: readonly ApiCitation[];
}

export interface ChatSession {
  readonly id: string;
  readonly title: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly messageCount: number;
  readonly totalTokens: number;
  /** 会话级咨询视角：unspecified / buyer / seller（F-18） */
  readonly viewerRole: ViewerRole;
}

/** 后端首条消息自动改标题前，空白会话的默认标题（models/conversation.py 的 NEW_CONVERSATION_TITLE） */
export const NEW_SESSION_TITLE = "新会话";

const CJK_PATTERN = /[\u3400-\u9fff\uf900-\ufaff\u3000-\u303f\uff00-\uffef]/;
const LATIN_CHARS_PER_TOKEN = 4;

export function createId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

/** 估算 token 数：中日韩字符按 1 个算，其余按 4 字符 1 个算（仅前端展示用） */
export function countTokens(text: string): number {
  let tokens = 0;
  let latinRun = 0;
  for (const char of text) {
    if (CJK_PATTERN.test(char)) {
      tokens += 1 + Math.ceil(latinRun / LATIN_CHARS_PER_TOKEN);
      latinRun = 0;
      continue;
    }
    if (/\s/.test(char)) {
      tokens += Math.ceil(latinRun / LATIN_CHARS_PER_TOKEN);
      latinRun = 0;
      continue;
    }
    latinRun += 1;
  }
  return tokens + Math.ceil(latinRun / LATIN_CHARS_PER_TOKEN);
}
