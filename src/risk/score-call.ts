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

  if (/"recipient"\s*:|"to"\s*:|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/.test(text)) {
    score += 20;
    reasons.push("Arguments include external message recipients");
  }

  if (/"amount"\s*:|"charge"\s*:|"refund"\s*:|"payment"\s*:|"invoice"\s*:/.test(text)) {
    score += 25;
    reasons.push("Arguments may affect payments or billing");
  }

  if (/ssn|social security|passport|date of birth|dob|credit card|card number|customer data|personal data|medical|health/.test(text)) {
    score += 30;
    reasons.push("Arguments contain sensitive personal or regulated data");
  }

  if (/prod|production|admin|root|iam|credential|secret manager|vault|kubernetes|terraform|aws|gcp|azure/.test(text)) {
    score += 25;
    reasons.push("Arguments target production, cloud, identity, or admin resources");
  }

  if (/submit|checkout|purchase|book|reserve|send|publish|post|invite|cancel/.test(text)) {
    score += 20;
    reasons.push("Arguments indicate an external action or commitment");
  }

  if (/https?:\/\/(?!localhost|127\.0\.0\.1)/.test(text)) {
    score += 15;
    reasons.push("Arguments reference an external URL");
  }

  const clamped = clampRisk(score);
  return { score: clamped, level: riskLevel(clamped), reasons: [...new Set(reasons)] };
}
