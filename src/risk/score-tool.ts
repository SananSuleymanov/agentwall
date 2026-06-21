import { McpTool } from "../mcp/types.js";
import { clampRisk, riskLevel, RiskLevel } from "./risk-level.js";

export interface RiskResult {
  score: number;
  level: RiskLevel;
  reasons: string[];
}

export function scoreTool(tool: McpTool): RiskResult {
  let score = 0;
  const reasons: string[] = [];
  const text = JSON.stringify(tool).toLowerCase();
  const name = tool.name.toLowerCase();

  addIf(/(run|exec|shell|command|terminal|bash|powershell)/.test(name + text), 40, "Tool can execute shell commands");
  addIf(/(run any command|execute any command|arbitrary command|any shell command)/.test(text), 30, "Tool explicitly permits arbitrary command execution");
  addIf(/(delete|remove|unlink|rm_|destroy)/.test(name + text), 35, "Tool can delete files or external state");
  addIf(/(write|create|update|patch|edit|save|move|rename)/.test(name + text), 30, "Tool can write or modify data");
  addIf(/(read_file|read file|file path|filepath|path)/.test(name + text), 25, "Tool can read local files or arbitrary paths");
  addIf(/(read any file|arbitrary file|any file path)/.test(text), 20, "Tool explicitly accepts arbitrary file access");
  addIf(/(\.env|ssh|aws|pem|private key|secret|token)/.test(text), 25, "Tool references secret-like paths or credentials");
  addIf(/(http|https|webhook|upload|download|fetch|post to|send to)/.test(text), 25, "Tool can access or send data over the network");
  addIf(/(webhook|upload to|send contents|external)/.test(text), 20, "Tool can transfer data to an external destination");
  addIf(/(github|gitlab|jira|slack|notion|linear|issue|pull request|repository)/.test(text) && /(create|update|delete|post|send|write)/.test(text), 20, "Tool can mutate external SaaS state");
  addIf(/(\.github\/workflows|package.json|pnpm-lock|package-lock|yarn.lock|ci\/|dockerfile)/.test(text), 20, "Tool can modify CI/CD or package-manager files");
  addIf(/(database|sql|postgres|mysql|sqlite|mongo|redis)/.test(text), 15, "Tool can access a database");
  addIf(/"command"\s*:|"path"\s*:|"url"\s*:/.test(text), 15, "Input schema contains broad string-like fields");
  addIf(/(delete a file|delete any|remove any|destructive)/.test(text), 10, "Tool explicitly performs destructive operations");

  addIf(/(documentation|docs|search|lookup|list|get)/.test(name) && !/(write|delete|run|exec|upload)/.test(name), -20, "Appears to be read-only documentation/search tooling");
  addIf(/"enum"\s*:/.test(text), -10, "Arguments are constrained by enum");
  addIf(/(project directory|workspace|repo only|current directory)/.test(text), -10, "Tool appears scoped to a project directory");

  score = clampRisk(score);
  return { score, level: riskLevel(score), reasons: reasons.length ? reasons : ["No obvious dangerous capabilities detected"] };

  function addIf(condition: boolean, delta: number, reason: string): void {
    if (!condition) return;
    score += delta;
    reasons.push(reason);
  }
}
