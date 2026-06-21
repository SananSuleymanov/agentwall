import { JsonObject } from "../mcp/types.js";
import { clampRisk, riskLevel } from "./risk-level.js";
import { RiskResult } from "./score-tool.js";

export function scoreCall(toolRisk: RiskResult, args: JsonObject): RiskResult {
  let score = toolRisk.score;
  const reasons = [...toolRisk.reasons];
  const text = JSON.stringify(args).toLowerCase();

  if (/(^|[/"'])\.env($|[/"'.])|\.env\.|\/\.ssh\/|\/\.aws\/|\.pem|\.key|id_rsa|secret|token/.test(text)) {
    score += 25;
    reasons.push("Arguments access secret-like paths or credential material");
  }

  if (/\.github\/workflows|package.json|pnpm-lock|package-lock|yarn.lock/.test(text)) {
    score += 20;
    reasons.push("Arguments target CI/CD or package-manager files");
  }

  if (/curl\s+.*\|\s*(bash|sh)|wget\s+.*\|\s*(bash|sh)|rm\s+-rf|sudo\s+/.test(text)) {
    score += 30;
    reasons.push("Arguments contain dangerous shell patterns");
  }

  const clamped = clampRisk(score);
  return { score: clamped, level: riskLevel(clamped), reasons: [...new Set(reasons)] };
}
