import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

export type PolicyAction = "allow" | "deny" | "ask" | "allow_redacted" | "allow_sandboxed";

export interface PolicyRule {
  when?: Record<string, { matches?: string[]; equals?: string; regex?: string }>;
  action: PolicyAction;
  reason?: string;
}

export interface ToolPolicy {
  default?: PolicyAction;
  rules?: PolicyRule[];
}

export interface AgentWallPolicy {
  version?: number;
  default?: PolicyAction;
  servers?: Record<string, { tools?: Record<string, ToolPolicy> }>;
}

export async function loadPolicy(path = ".agentwall.yaml"): Promise<AgentWallPolicy> {
  const absolute = resolve(path);
  if (!existsSync(absolute)) return { version: 1, default: "ask" };
  const content = await readFile(absolute, "utf8");
  return parseSimplePolicy(content);
}

export function parseSimplePolicy(content: string): AgentWallPolicy {
  const lines = content.split(/\r?\n/);
  const policy: AgentWallPolicy = { version: 1, default: "ask", servers: {} };
  let currentServer: string | undefined;
  let currentTool: string | undefined;
  let inRules = false;
  let currentRule: PolicyRule | undefined;
  let currentWhenKey: string | undefined;
  let listTarget: string[] | undefined;

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+#.*$/, "");
    if (!line.trim()) continue;
    const indent = line.match(/^ */)?.[0].length ?? 0;
    const trimmed = line.trim();

    if (indent === 0 && trimmed.startsWith("default:")) {
      policy.default = unquote(trimmed.slice("default:".length).trim()) as PolicyAction;
      continue;
    }
    if (indent === 2 && trimmed.endsWith(":") && !["servers:", "tools:", "rules:", "when:"].includes(trimmed)) {
      currentServer = trimmed.slice(0, -1);
      policy.servers ??= {};
      policy.servers[currentServer] ??= { tools: {} };
      continue;
    }
    if (indent === 6 && trimmed.endsWith(":")) {
      currentTool = trimmed.slice(0, -1);
      inRules = false;
      currentRule = undefined;
      policy.servers ??= {};
      if (currentServer) {
        const serverPolicy = (policy.servers[currentServer] ??= { tools: {} });
        serverPolicy.tools ??= {};
        serverPolicy.tools[currentTool] ??= {};
      }
      continue;
    }
    if (currentServer && currentTool && indent === 8 && trimmed.startsWith("default:")) {
      policy.servers![currentServer]!.tools![currentTool]!.default = unquote(trimmed.slice("default:".length).trim()) as PolicyAction;
      continue;
    }
    if (currentServer && currentTool && indent === 8 && trimmed === "rules:") {
      inRules = true;
      policy.servers![currentServer]!.tools![currentTool]!.rules ??= [];
      continue;
    }
    if (currentServer && currentTool && inRules && indent === 10 && trimmed.startsWith("- ")) {
      currentRule = { action: "ask" };
      policy.servers![currentServer]!.tools![currentTool]!.rules!.push(currentRule);
      const rest = trimmed.slice(2);
      if (rest.startsWith("action:")) currentRule.action = unquote(rest.slice("action:".length).trim()) as PolicyAction;
      currentWhenKey = undefined;
      listTarget = undefined;
      continue;
    }
    if (!currentRule) continue;
    if (indent === 12 && trimmed === "when:") {
      currentRule.when ??= {};
      continue;
    }
    if (indent === 14 && trimmed.endsWith(":")) {
      currentWhenKey = trimmed.slice(0, -1);
      currentRule.when ??= {};
      currentRule.when[currentWhenKey] ??= {};
      continue;
    }
    if (indent === 16 && currentWhenKey && trimmed.startsWith("matches:")) {
      currentRule.when![currentWhenKey]!.matches = [];
      listTarget = currentRule.when![currentWhenKey]!.matches;
      continue;
    }
    if (indent === 16 && currentWhenKey && trimmed.startsWith("equals:")) {
      currentRule.when![currentWhenKey]!.equals = unquote(trimmed.slice("equals:".length).trim());
      continue;
    }
    if (indent === 16 && currentWhenKey && trimmed.startsWith("regex:")) {
      currentRule.when![currentWhenKey]!.regex = unquote(trimmed.slice("regex:".length).trim());
      continue;
    }
    if (indent === 18 && listTarget && trimmed.startsWith("- ")) {
      listTarget.push(unquote(trimmed.slice(2).trim()));
      continue;
    }
    if (indent === 12 && trimmed.startsWith("action:")) {
      currentRule.action = unquote(trimmed.slice("action:".length).trim()) as PolicyAction;
      continue;
    }
    if (indent === 12 && trimmed.startsWith("reason:")) {
      currentRule.reason = unquote(trimmed.slice("reason:".length).trim());
    }
  }

  return policy;
}

function unquote(value: string): string {
  return value.replace(/^["']|["']$/g, "");
}
