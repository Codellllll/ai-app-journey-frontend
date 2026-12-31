export type ChatRole = "user" | "assistant";

export interface TokenUsage {
  readonly promptTokens: number;
  readonly completionTokens: number;
  readonly totalTokens: number;
}

export interface ChatMessage {
  readonly id: string;
  readonly sessionId: string;
  readonly role: ChatRole;
  readonly content: string;
  readonly createdAt: string;
  readonly usage?: TokenUsage;
}

export interface ChatSession {
  readonly id: string;
  readonly title: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly messageCount: number;
  readonly totalTokens: number;
}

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
