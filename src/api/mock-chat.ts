import {
  countTokens,
  createId,
  type ChatMessage,
  type ChatSession,
  type TokenUsage,
} from "./chat-types";

export const NEW_SESSION_TITLE = "新会话";

const MOCK_LATENCY_MS = 260;
const STREAM_CHUNK_SIZE = 3;
const STREAM_DELAY_MS = 26;
const TITLE_MAX_LENGTH = 16;

interface CannedReply {
  readonly keywords: readonly string[];
  readonly content: string;
}

const CANNED_REPLIES: readonly CannedReply[] = [
  {
    keywords: ["封", "冻结", "处罚", "封禁"],
    content:
      "账号被封一般分三类：外挂检测、异地登录风控、交易纠纷举报。\n\n1. 先确认原因：登录游戏官网 → 账号安全 → 处罚记录，记下处罚编号。\n2. 若属误封：在同一页面提交申诉，附常用设备型号与最近一笔充值订单号，审核通常 1–3 个工作日。\n3. 申诉被驳回：携带账号注册信息与实名信息转人工复核。\n\n以上为知识库检索结果，具体以官方最新公告为准。",
  },
  {
    keywords: ["找回", "被盗", "申诉", "被改"],
    content:
      "账号找回需要先证明归属：\n\n1. 准备材料：实名信息、最早的充值订单号、常用登录设备。\n2. 在官网「账号找回」提交工单，选择「账号被他人绑定」。\n3. 审核通过后会解绑对方手机与邮箱，24 小时内需重新设置密保。\n\n提醒：交易平台购买的账号若被原主找回，请同时向平台提交交易凭证申请介入。",
  },
  {
    keywords: ["交易", "订单", "退款", "买", "卖"],
    content:
      "账号交易纠纷的处理顺序：\n\n1. 交易平台内提交订单号与聊天记录，申请平台介入。\n2. 账号已被找回的，提供找回时间点与登录异常截图。\n3. 涉及资金损失的，保留支付凭证并联系平台客服升级处理。\n\n官方不支持账号买卖，因私下交易导致的封号与资金损失需自行承担，请务必谨慎。",
  },
];

const FALLBACK_REPLY =
  "目前知识库中没有检索到完全匹配的条目。\n\n你可以补充：账号区服、发生时间、涉及的订单号或处罚编号，我再帮你查对应规则。\n\n（当前为演示用模拟数据，接入后端后会改为真实检索结果。）";

function nowIso(): string {
  return new Date().toISOString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pickReply(prompt: string): string {
  const matched = CANNED_REPLIES.find((reply) =>
    reply.keywords.some((keyword) => prompt.includes(keyword)),
  );
  return matched?.content ?? FALLBACK_REPLY;
}

function buildUsage(prompt: string, content: string): TokenUsage {
  const promptTokens = countTokens(prompt);
  const completionTokens = countTokens(content);
  return { promptTokens, completionTokens, totalTokens: promptTokens + completionTokens };
}

function buildMessage(
  sessionId: string,
  role: ChatMessage["role"],
  content: string,
  usage?: TokenUsage,
): ChatMessage {
  return {
    id: createId("msg"),
    sessionId,
    role,
    content,
    createdAt: nowIso(),
    ...(usage ? { usage } : {}),
  };
}

function buildSeed(): { sessions: ChatSession[]; messages: Map<string, ChatMessage[]> } {
  const seedPairs: readonly { sessionId: string; title: string; prompt: string; reply: string }[] =
    [
      {
        sessionId: "demo-ban-appeal",
        title: "账号被封怎么申诉",
        prompt: "我的账号被封了，系统说是检测到外挂，怎么申诉？",
        reply: CANNED_REPLIES[0]?.content ?? FALLBACK_REPLY,
      },
      {
        sessionId: "demo-buyback",
        title: "交易后账号被找回",
        prompt: "在平台买的账号被原主找回了，还能追回吗？",
        reply: CANNED_REPLIES[2]?.content ?? FALLBACK_REPLY,
      },
    ];

  const messages = new Map<string, ChatMessage[]>();
  const sessions: ChatSession[] = [];
  const baseTime = Date.now() - seedPairs.length * 3600_000;

  seedPairs.forEach((pair, index) => {
    const createdAt = new Date(baseTime + index * 3600_000).toISOString();
    const userMessage = { ...buildMessage(pair.sessionId, "user", pair.prompt), createdAt };
    const assistantMessage = {
      ...buildMessage(pair.sessionId, "assistant", pair.reply, buildUsage(pair.prompt, pair.reply)),
      createdAt,
    };
    messages.set(pair.sessionId, [userMessage, assistantMessage]);
    sessions.push({
      id: pair.sessionId,
      title: pair.title,
      createdAt,
      updatedAt: createdAt,
      messageCount: 2,
      totalTokens: assistantMessage.usage?.totalTokens ?? 0,
    });
  });

  return { sessions, messages };
}

const store = buildSeed();

function updateSession(
  sessionId: string,
  patch: (session: ChatSession) => Partial<ChatSession>,
): void {
  store.sessions = store.sessions.map((session) =>
    session.id === sessionId ? { ...session, ...patch(session) } : session,
  );
}

export async function listSessions(): Promise<ChatSession[]> {
  await delay(MOCK_LATENCY_MS / 2);
  return store.sessions.map((session) => ({ ...session }));
}

export async function listMessages(sessionId: string): Promise<ChatMessage[]> {
  await delay(MOCK_LATENCY_MS / 2);
  const messages = store.messages.get(sessionId);
  if (!messages) {
    throw new Error("会话不存在或已被删除");
  }
  return messages.map((message) => ({ ...message }));
}

export async function createSession(): Promise<ChatSession> {
  await delay(MOCK_LATENCY_MS / 2);
  const timestamp = nowIso();
  const session: ChatSession = {
    id: createId("session"),
    title: NEW_SESSION_TITLE,
    createdAt: timestamp,
    updatedAt: timestamp,
    messageCount: 0,
    totalTokens: 0,
  };
  store.sessions = [session, ...store.sessions];
  store.messages.set(session.id, []);
  return { ...session };
}

export function appendUserMessage(sessionId: string, content: string): ChatMessage {
  const message = buildMessage(sessionId, "user", content);
  const bucket = store.messages.get(sessionId);
  if (!bucket) {
    throw new Error("会话不存在或已被删除");
  }
  store.messages.set(sessionId, [...bucket, message]);
  const nextTitle =
    content.length > TITLE_MAX_LENGTH ? `${content.slice(0, TITLE_MAX_LENGTH)}…` : content;
  updateSession(sessionId, (session) => ({
    title: session.title === NEW_SESSION_TITLE ? nextTitle : session.title,
    messageCount: session.messageCount + 1,
    totalTokens: session.totalTokens + countTokens(content),
    updatedAt: message.createdAt,
  }));
  return { ...message };
}

export interface StreamAssistantReplyOptions {
  readonly sessionId: string;
  readonly prompt: string;
  readonly signal?: AbortSignal;
  readonly onDelta: (delta: string) => void;
}

export async function streamAssistantReply({
  sessionId,
  prompt,
  signal,
  onDelta,
}: StreamAssistantReplyOptions): Promise<ChatMessage> {
  if (!store.messages.has(sessionId)) {
    throw new Error("会话不存在或已被删除");
  }
  await delay(MOCK_LATENCY_MS);

  const reply = pickReply(prompt);
  let content = "";
  for (let index = 0; index < reply.length; index += STREAM_CHUNK_SIZE) {
    if (signal?.aborted) {
      break;
    }
    const delta = reply.slice(index, index + STREAM_CHUNK_SIZE);
    content += delta;
    onDelta(delta);
    await delay(STREAM_DELAY_MS);
  }

  const usage = buildUsage(prompt, content);
  const message = buildMessage(sessionId, "assistant", content, usage);
  const bucket = store.messages.get(sessionId) ?? [];
  store.messages.set(sessionId, [...bucket, message]);
  updateSession(sessionId, (session) => ({
    messageCount: session.messageCount + 1,
    totalTokens: session.totalTokens + usage.totalTokens,
    updatedAt: message.createdAt,
  }));
  return { ...message };
}
