// Context budgeting + compaction trigger for long phone-control sessions.
// Screen trees and screenshots eat tokens fast, so compaction is a first-class
// setting on the agent profile, not an afterthought.

export interface Message {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
}

/** Rough estimate: ~4 chars/token for English, ~1.5 for CJK-heavy text. */
export function estimateTokens(text: string): number {
  let cjk = 0;
  for (const ch of text) if (ch >= "一" && ch <= "鿿") cjk++;
  const rest = text.length - cjk;
  return Math.ceil(cjk / 1.5 + rest / 4);
}

export function totalTokens(messages: Message[]): number {
  return messages.reduce((sum, m) => sum + estimateTokens(m.content) + 4, 0);
}

export function shouldCompact(
  messages: Message[],
  contextWindow: number,
  threshold = 0.8,
): boolean {
  return totalTokens(messages) >= contextWindow * threshold;
}

/**
 * Split history for compaction: system prompt and the most recent turns are
 * kept verbatim; the middle is handed to the summarizer. Tool results in the
 * kept tail are truncated, since old screen dumps are the biggest token sink.
 */
export function planCompaction(
  messages: Message[],
  keepLast = 8,
  maxToolChars = 2000,
): { keep: Message[]; summarize: Message[] } {
  const system = messages.filter((m) => m.role === "system");
  const rest = messages.filter((m) => m.role !== "system");
  const tail = rest.slice(-keepLast).map((m) =>
    m.role === "tool" && m.content.length > maxToolChars
      ? { ...m, content: m.content.slice(0, maxToolChars) + "\n…[truncated]" }
      : m,
  );
  return { keep: [...system, ...tail], summarize: rest.slice(0, -keepLast || undefined) };
}
