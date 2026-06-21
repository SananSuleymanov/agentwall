import { homedir } from "node:os";
import { join } from "node:path";

export const AGENTWALL_DIR = process.env.AGENTWALL_HOME || join(homedir(), ".agentwall");
export const LOG_DIR = join(AGENTWALL_DIR, "logs");
export const EVENTS_LOG = join(LOG_DIR, "events.jsonl");
export const SCANS_DIR = join(AGENTWALL_DIR, "scans");
export const SETTINGS_FILE = join(AGENTWALL_DIR, "settings.json");
export const APPROVALS_DIR = join(AGENTWALL_DIR, "approvals");
export const PENDING_APPROVALS_DIR = join(APPROVALS_DIR, "pending");
export const DECIDED_APPROVALS_DIR = join(APPROVALS_DIR, "decided");

export function nowIso(): string {
  return new Date().toISOString();
}
