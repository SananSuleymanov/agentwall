export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export function riskLevel(score: number): RiskLevel {
  if (score >= 80) return "CRITICAL";
  if (score >= 50) return "HIGH";
  if (score >= 25) return "MEDIUM";
  return "LOW";
}

export function clampRisk(score: number): number {
  return Math.max(0, Math.min(100, score));
}
