// cc-switch-style provider profiles: switching a relay/provider only changes
// connection fields, never the agent's own config (prompt, skills, tools).

export type Protocol = "openai-chat" | "openai-responses" | "anthropic" | "gemini";

export interface ProviderProfile {
  id: string;
  name: string;
  protocol: Protocol;
  baseUrl: string;
  /** Reference into encrypted storage (Android Keystore), never the raw key. */
  apiKeyRef: string;
  models: string[];
  defaultModel: string;
  contextWindow: number;
  supportsVision: boolean;
  supportsTools: boolean;
  extraHeaders?: Record<string, string>;
}

export interface AgentProfile {
  id: string;
  name: string;
  systemPrompt: string;
  skills: string[];
  toolGroups: string[];
  mode: "observe" | "assist" | "autonomous";
  compactionThreshold: number; // 0..1 of context window
  workspaceId: string;
}

export function validateProvider(p: ProviderProfile): string[] {
  const errors: string[] = [];
  if (!p.name.trim()) errors.push("name is required");
  try {
    const url = new URL(p.baseUrl);
    if (url.protocol !== "https:" && url.hostname !== "localhost")
      errors.push("baseUrl must be https (or localhost)");
  } catch {
    errors.push("baseUrl is not a valid URL");
  }
  if (!p.apiKeyRef) errors.push("apiKeyRef is required (store the key encrypted)");
  if (p.models.length === 0) errors.push("at least one model is required");
  if (p.defaultModel && !p.models.includes(p.defaultModel))
    errors.push("defaultModel must be one of models");
  if (p.contextWindow <= 0) errors.push("contextWindow must be positive");
  return errors;
}

/** Switch provider: returns the new connection; agent profile is untouched. */
export function switchProvider(
  agent: AgentProfile,
  next: ProviderProfile,
): { agent: AgentProfile; provider: ProviderProfile } {
  const errors = validateProvider(next);
  if (errors.length) throw new Error(`invalid provider: ${errors.join("; ")}`);
  if (!next.supportsTools)
    throw new Error("provider/model does not support tool calling; agent loop needs it");
  return { agent, provider: next };
}

/** Shape of a /models response (OpenAI-compatible) -> model id list. */
export function parseModelsResponse(json: unknown): string[] {
  const data = (json as { data?: { id?: unknown }[] })?.data;
  if (!Array.isArray(data)) return [];
  return data
    .map((m) => m?.id)
    .filter((id): id is string => typeof id === "string" && id.length > 0)
    .sort();
}
