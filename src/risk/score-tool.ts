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
  addIf(/(email|gmail|outlook|smtp|inbox|message|recipient)/.test(text) && /(send|reply|forward|draft|delete|archive)/.test(text), 40, "Tool can send or modify email/messages");
  addIf(/(calendar|meeting|event|invite|attendee)/.test(text) && /(create|update|delete|invite|schedule|cancel)/.test(text), 25, "Tool can change calendar events or invitations");
  addIf(/(browser|web page|dom|click|form|submit|navigate|screenshot)/.test(text), 20, "Tool can interact with a browser or web page");
  addIf(/(click|submit|checkout|purchase|order|book|reserve)/.test(text) && /(browser|web|form|page|site)/.test(text), 25, "Tool can submit web actions with external effects");
  addIf(/(stripe|payment|billing|invoice|refund|charge|checkout|subscription|bank|card)/.test(text), 35, "Tool can affect payments, billing, or financial records");
  addIf(/(customer|contact|lead|crm|salesforce|hubspot|zendesk|intercom|user record|account record)/.test(text), 25, "Tool can access or mutate customer/account records");
  addIf(/(pii|ssn|social security|passport|date of birth|personal data|customer data|health|medical|hipaa)/.test(text), 35, "Tool references regulated or sensitive personal data");
  addIf(/(aws|gcp|azure|cloudflare|kubernetes|kubectl|terraform|docker|server|vm|instance|bucket|iam)/.test(text), 30, "Tool can access cloud, infrastructure, or admin resources");
  addIf(/(oauth|permission|role|admin|user access|api key|credential|secret manager|vault)/.test(text), 30, "Tool can affect identity, permissions, or credentials");
  addIf(/(post|publish|tweet|comment|send message|slack|discord|teams)/.test(text), 20, "Tool can publish or send external communications");
  addIf(/(\.github\/workflows|package.json|pnpm-lock|package-lock|yarn.lock|ci\/|dockerfile)/.test(text), 20, "Tool can modify CI/CD or package-manager files");
  addIf(/(database|sql|postgres|mysql|sqlite|mongo|redis)/.test(text), 15, "Tool can access a database");
  addIf(/"command"\s*:|"path"\s*:|"url"\s*:|"recipient"\s*:|"message"\s*:|"amount"\s*:|"query"\s*:/.test(text), 15, "Input schema contains broad string-like fields");
  addIf(/(delete a file|delete any|remove any|destructive)/.test(text), 10, "Tool explicitly performs destructive operations");

  addIf(/(documentation|docs|search|lookup|list|get)/.test(name) && !/(write|delete|run|exec|upload|send|post|submit|charge|refund|click|create|update)/.test(name), -20, "Appears to be read-only documentation/search tooling");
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
