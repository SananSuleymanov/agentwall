import { JsonObject } from "../mcp/types.js";
import { RiskResult } from "../risk/score-tool.js";
import { appendJsonl, readJsonl } from "./jsonl-store.js";
import { EVENTS_LOG, nowIso } from "../utils/paths.js";

export interface AuditEvent {
  timestamp: string;
  server: string;
  tool: string;
  arguments: JsonObject;
  risk: RiskResult;
  decision: string;
  policyRule?: string;
  client?: string;
}

export async function logEvent(event: Omit<AuditEvent, "timestamp">): Promise<void> {
  await appendJsonl(EVENTS_LOG, { timestamp: nowIso(), ...event });
}

export async function readEvents(): Promise<AuditEvent[]> {
  return readJsonl<AuditEvent>(EVENTS_LOG);
}
