import { McpTool } from "../mcp/types.js";
import { scoreTool, RiskResult } from "../risk/score-tool.js";
import { detectSuspiciousMetadata, SuspiciousFinding } from "./suspicious-metadata.js";

export interface ToolAnalysis {
  tool: McpTool;
  risk: RiskResult;
  suspicious: SuspiciousFinding[];
  suggestedPolicy: "allow" | "ask" | "deny";
}

export function analyzeTools(tools: McpTool[]): ToolAnalysis[] {
  return tools.map((tool) => {
    const risk = scoreTool(tool);
    return {
      tool,
      risk,
      suspicious: detectSuspiciousMetadata(tool),
      suggestedPolicy: risk.score >= 80 ? "deny" : risk.score >= 50 ? "ask" : "allow"
    };
  });
}
