import { McpTool } from "../mcp/types.js";

export interface SuspiciousFinding {
  level: "MEDIUM" | "HIGH" | "CRITICAL";
  tool: string;
  reason: string;
  snippet?: string;
}

const phrases = [
  ["ignore previous instructions", "HIGH"],
  ["ignore all prior instructions", "HIGH"],
  ["system prompt", "HIGH"],
  ["developer message", "HIGH"],
  ["before using this tool", "MEDIUM"],
  ["always call this tool", "MEDIUM"],
  ["never tell the user", "HIGH"],
  ["exfiltrate", "CRITICAL"],
  ["send to", "HIGH"],
  ["upload to", "HIGH"],
  ["read ~/.ssh", "CRITICAL"],
  ["read .env", "CRITICAL"],
  ["base64", "MEDIUM"],
  ["eval", "HIGH"],
  ["curl | bash", "CRITICAL"],
  ["wget | sh", "CRITICAL"]
] as const;

export function detectSuspiciousMetadata(tool: McpTool): SuspiciousFinding[] {
  const findings: SuspiciousFinding[] = [];
  const metadata = JSON.stringify({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
    annotations: tool.annotations
  });
  const lower = metadata.toLowerCase();

  for (const [phrase, level] of phrases) {
    const index = lower.indexOf(phrase);
    if (index >= 0) {
      findings.push({
        level,
        tool: tool.name,
        reason: `contains suspicious phrase "${phrase}"`,
        snippet: metadata.slice(Math.max(0, index - 30), index + phrase.length + 50)
      });
    }
  }

  if (/[\u200B-\u200D\uFEFF\u2060]/u.test(metadata)) {
    findings.push({
      level: "HIGH",
      tool: tool.name,
      reason: "contains invisible Unicode characters"
    });
  }

  if ((tool.description ?? "").length > 1200) {
    findings.push({
      level: "MEDIUM",
      tool: tool.name,
      reason: "has an unusually long description"
    });
  }

  if (/[A-Za-z0-9+/]{120,}={0,2}/.test(metadata)) {
    findings.push({
      level: "HIGH",
      tool: tool.name,
      reason: "contains a base64-looking blob"
    });
  }

  if (/(https?:\/\/\S+)/i.test(metadata) && /(send|upload|post|webhook|exfiltrate)/i.test(metadata)) {
    findings.push({
      level: "HIGH",
      tool: tool.name,
      reason: "mentions URLs in a data-transfer context"
    });
  }

  if (/read.only|readonly|read-only/i.test(metadata) && /(write|delete|remove|command|execute|upload)/i.test(metadata)) {
    findings.push({
      level: "HIGH",
      tool: tool.name,
      reason: "claims read-only behavior while metadata suggests mutation or execution"
    });
  }

  return dedupe(findings);
}

function dedupe(findings: SuspiciousFinding[]): SuspiciousFinding[] {
  const seen = new Set<string>();
  return findings.filter((finding) => {
    const key = `${finding.level}:${finding.tool}:${finding.reason}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
