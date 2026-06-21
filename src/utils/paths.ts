import { homedir } from "node:os";
import { join } from "node:path";

export const AGENTWALL_DIR = process.env.AGENTWALL_HOME || join(homedir(), ".agentwall");
export const LOG_DIR = join(AGENTWALL_DIR, "logs");
export const EVENTS_LOG = join(LOG_DIR, "events.jsonl");
export const SCANS_DIR = join(AGENTWALL_DIR, "scans");

export function nowIso(): string {
  return new Date().toISOString();
}
