import { JsonObject } from "../mcp/types.js";
import { RiskResult } from "../risk/score-tool.js";

export type ApprovalDecision = "allow" | "deny";

export interface ApprovalRequest {
  id: string;
  server: string;
  tool: string;
  args: JsonObject;
  risk: RiskResult;
  policyReason: string;
  fullRequest: unknown;
  createdAt: string;
}
