import { randomUUID } from "node:crypto";
import { ApprovalDecision, ApprovalRequest } from "./approval-request.js";
import { createPendingApproval, waitForApprovalDecision } from "./approval-store.js";
import { osDialogApproval } from "./os-dialog.js";
import { promptForApproval } from "./prompt.js";
import { ApprovalMethod } from "../settings/settings.js";
import { JsonObject } from "../mcp/types.js";
import { RiskResult } from "../risk/score-tool.js";
import { nowIso } from "../utils/paths.js";

export interface ApprovalInput {
  server: string;
  tool: string;
  args: JsonObject;
  risk: RiskResult;
  policyReason: string;
  fullRequest: unknown;
}

export async function requestApproval(input: ApprovalInput, method: ApprovalMethod, timeoutMs: number): Promise<ApprovalDecision> {
  const request: ApprovalRequest = { id: randomUUID(), createdAt: nowIso(), ...input };
  const methods = method === "auto" ? ["os", "dashboard", "terminal"] : [method];

  for (const candidate of methods) {
    if (candidate === "deny") return "deny";
    if (candidate === "os") {
      const decision = osDialogApproval(request);
      if (decision) return decision;
    }
    if (candidate === "dashboard") {
      await createPendingApproval(request);
      return (await waitForApprovalDecision(request.id, timeoutMs)) ?? "deny";
    }
    if (candidate === "terminal") {
      try {
        return promptForApproval(request);
      } catch {
        continue;
      }
    }
  }

  return "deny";
}
