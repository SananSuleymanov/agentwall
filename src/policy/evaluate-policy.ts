import { JsonObject } from "../mcp/types.js";
import { AgentWallPolicy, PolicyAction } from "./load-policy.js";
import { ruleMatches } from "./matchers.js";

export interface PolicyDecision {
  action: PolicyAction;
  reason: string;
  rule?: string;
}

export function evaluatePolicy(policy: AgentWallPolicy, server: string, tool: string, args: JsonObject): PolicyDecision {
  const toolPolicy = policy.servers?.[server]?.tools?.[tool];
  for (const [index, rule] of toolPolicy?.rules?.entries() ?? []) {
    if (ruleMatches(rule, args)) {
      return {
        action: normalizeAction(rule.action),
        reason: rule.reason ?? `Matched policy rule ${index + 1}`,
        rule: `${server}.${tool}.rules[${index}]`
      };
    }
  }
  if (toolPolicy?.default) {
    return { action: normalizeAction(toolPolicy.default), reason: `Tool policy default is ${toolPolicy.default}`, rule: `${server}.${tool}.default` };
  }
  return { action: normalizeAction(policy.default ?? "ask"), reason: `Global default is ${policy.default ?? "ask"}`, rule: "default" };
}

function normalizeAction(action: PolicyAction): PolicyAction {
  if (action === "allow_redacted" || action === "allow_sandboxed") return "ask";
  return action;
}
