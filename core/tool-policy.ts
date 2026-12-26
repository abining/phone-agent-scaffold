// Tool grouping + approval gate for phone-control MCP servers (e.g. ARC, 98 tools).
// Sending all tools to the model is expensive and error-prone; the scaffold's
// differentiator is selecting a small relevant subset and gating dangerous calls.
// This logic is platform-independent and ports 1:1 to Kotlin.

export type Risk = "read" | "act" | "danger";
export type Mode = "observe" | "assist" | "autonomous";
export type Decision = "allow" | "approve" | "deny";

export interface ToolSpec {
  name: string;
  group: string;
  risk: Risk;
  description?: string;
}

const DANGER_PATTERNS = [
  /send|reply|post|publish/, // messages leaving the phone
  /call|dial/, // phone calls
  /shell|exec|command/, // arbitrary execution
  /delete|remove|uninstall|clear|wipe/,
  /pay|purchase|transfer|checkout/,
  /install|grant|permission/,
];
const READ_PATTERNS = [
  /^(get|list|read|search|find|check|describe|screenshot|capture|dump)/,
  /status|info|tree|hierarchy/,
];

export function classifyRisk(toolName: string): Risk {
  const n = toolName.toLowerCase();
  if (DANGER_PATTERNS.some((p) => p.test(n))) return "danger";
  if (READ_PATTERNS.some((p) => p.test(n))) return "read";
  return "act"; // tap / swipe / type / open app ...
}

const GROUP_PATTERNS: [string, RegExp][] = [
  ["perception", /screenshot|screen|tree|hierarchy|describe|ocr/],
  ["input", /tap|click|swipe|scroll|type|input|key|gesture|drag/],
  ["apps", /app|launch|open|close|package|activity/],
  ["files", /file|download|upload|photo|image|media/],
  ["comms", /sms|message|call|contact|notification|mail/],
  ["system", /shell|setting|permission|clipboard|battery|wifi|location/],
];

export function classifyGroup(toolName: string): string {
  const n = toolName.toLowerCase();
  for (const [group, p] of GROUP_PATTERNS) if (p.test(n)) return group;
  return "misc";
}

export function annotate(toolNames: string[]): ToolSpec[] {
  return toolNames.map((name) => ({
    name,
    group: classifyGroup(name),
    risk: classifyRisk(name),
  }));
}

/**
 * Pick the tool subset exposed to the model for one task.
 * Perception tools are always included (the agent must see the screen);
 * other groups only when the task asks for them. Danger tools are excluded
 * unless explicitly requested, so the model cannot even propose them.
 */
export function selectTools(
  tools: ToolSpec[],
  opts: { groups?: string[]; includeDanger?: boolean; maxTools?: number } = {},
): ToolSpec[] {
  const wanted = new Set(["perception", ...(opts.groups ?? [])]);
  const picked = tools.filter(
    (t) =>
      wanted.has(t.group) && (opts.includeDanger || t.risk !== "danger"),
  );
  const order: Record<Risk, number> = { read: 0, act: 1, danger: 2 };
  picked.sort((a, b) => order[a.risk] - order[b.risk] || a.name.localeCompare(b.name));
  return opts.maxTools ? picked.slice(0, opts.maxTools) : picked;
}

/** Approval gate: the last line of defence before a tool call executes. */
export function decide(tool: ToolSpec, mode: Mode): Decision {
  if (tool.risk === "read") return "allow";
  if (mode === "observe") return "deny";
  if (tool.risk === "danger") return "approve"; // even in autonomous mode
  return mode === "autonomous" ? "allow" : "approve";
}
