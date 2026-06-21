import { createHash } from "node:crypto";
import { stableJson } from "./json.js";

export function hashValue(value: unknown): string {
  return createHash("sha256").update(stableJson(value)).digest("hex");
}
