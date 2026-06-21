import { JsonObject, JsonValue } from "../mcp/types.js";
import { matchesPattern } from "../utils/glob.js";
import { PolicyRule } from "./load-policy.js";

export function ruleMatches(rule: PolicyRule, args: JsonObject): boolean {
  if (!rule.when) return true;
  return Object.entries(rule.when).every(([path, condition]) => {
    const value = String(readPath({ args }, path) ?? "");
    if (condition.equals !== undefined && value !== condition.equals) return false;
    if (condition.regex !== undefined && !new RegExp(condition.regex).test(value)) return false;
    if (condition.matches && !condition.matches.some((pattern) => matchesPattern(value, pattern))) return false;
    return true;
  });
}

function readPath(root: JsonObject, path: string): JsonValue | undefined {
  return path.split(".").reduce<JsonValue | undefined>((current, key) => {
    if (!current || typeof current !== "object" || Array.isArray(current)) return undefined;
    return current[key];
  }, root);
}
