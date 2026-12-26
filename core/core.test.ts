import { test } from "node:test";
import assert from "node:assert/strict";
import { annotate, selectTools, decide, classifyRisk } from "./tool-policy.ts";
import { validateProvider, switchProvider, parseModelsResponse } from "./provider.ts";
import { estimateTokens, shouldCompact, planCompaction } from "./context.ts";

// A slice of ARC-style tool names (phone-control MCP, ~98 tools in full).
const ARC_SAMPLE = [
  "get_screenshot", "get_ui_tree", "tap", "swipe", "type_text",
  "open_app", "list_apps", "send_sms", "make_call", "run_shell_command",
  "delete_file", "read_file", "get_notifications", "set_clipboard",
];

test("risk classification: reads, acts, dangers", () => {
  assert.equal(classifyRisk("get_screenshot"), "read");
  assert.equal(classifyRisk("tap"), "act");
  assert.equal(classifyRisk("send_sms"), "danger");
  assert.equal(classifyRisk("run_shell_command"), "danger");
  assert.equal(classifyRisk("delete_file"), "danger");
});

test("selectTools keeps perception, drops danger by default", () => {
  const tools = annotate(ARC_SAMPLE);
  const picked = selectTools(tools, { groups: ["input", "apps"] });
  const names = picked.map((t) => t.name);
  assert.ok(names.includes("get_screenshot"));
  assert.ok(names.includes("tap"));
  assert.ok(!names.includes("send_sms")); // comms not requested + danger
  assert.ok(!names.includes("run_shell_command"));
});

test("selectTools can include danger only when asked", () => {
  const tools = annotate(ARC_SAMPLE);
  const picked = selectTools(tools, { groups: ["comms"], includeDanger: true });
  assert.ok(picked.some((t) => t.name === "send_sms"));
});

test("approval gate by mode", () => {
  const [read, act, danger] = annotate(["get_screenshot", "tap", "send_sms"]);
  assert.equal(decide(read, "observe"), "allow");
  assert.equal(decide(act, "observe"), "deny");
  assert.equal(decide(act, "assist"), "approve");
  assert.equal(decide(act, "autonomous"), "allow");
  assert.equal(decide(danger, "autonomous"), "approve"); // never auto
  assert.equal(decide(danger, "observe"), "deny");
});

const provider = {
  id: "relay-1", name: "My Relay", protocol: "openai-chat" as const,
  baseUrl: "https://relay.example.com/v1", apiKeyRef: "keystore:relay-1",
  models: ["gpt-x", "gpt-y"], defaultModel: "gpt-x",
  contextWindow: 128000, supportsVision: true, supportsTools: true,
};
const agent = {
  id: "a1", name: "Phone Agent", systemPrompt: "You control a phone.",
  skills: ["wechat"], toolGroups: ["input"], mode: "assist" as const,
  compactionThreshold: 0.8, workspaceId: "ws1",
};

test("provider validation catches http and missing model", () => {
  assert.deepEqual(validateProvider(provider), []);
  assert.ok(validateProvider({ ...provider, baseUrl: "http://x.com" }).length > 0);
  assert.ok(validateProvider({ ...provider, defaultModel: "nope" }).length > 0);
});

test("switching provider leaves agent config untouched", () => {
  const next = { ...provider, id: "relay-2", name: "Other" };
  const out = switchProvider(agent, next);
  assert.equal(out.agent, agent);
  assert.equal(out.provider.id, "relay-2");
  assert.throws(() => switchProvider(agent, { ...provider, supportsTools: false }));
});

test("parse /models response", () => {
  assert.deepEqual(
    parseModelsResponse({ data: [{ id: "b" }, { id: "a" }, {}] }),
    ["a", "b"],
  );
  assert.deepEqual(parseModelsResponse(null), []);
});

test("token estimate and compaction trigger", () => {
  assert.ok(estimateTokens("你好世界") >= 2);
  const msgs = [
    { role: "system" as const, content: "sys" },
    ...Array.from({ length: 20 }, (_, i) => ({
      role: "tool" as const, content: "x".repeat(4000) + i,
    })),
  ];
  assert.equal(shouldCompact(msgs, 10000, 0.8), true);
  assert.equal(shouldCompact(msgs.slice(0, 2), 10000, 0.8), false);
  const plan = planCompaction(msgs, 4, 100);
  assert.equal(plan.keep[0].role, "system");
  assert.equal(plan.summarize.length, 16);
  assert.ok(plan.keep.at(-1)!.content.length <= 120); // tool tail truncated
});
