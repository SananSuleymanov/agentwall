import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { SETTINGS_FILE } from "../utils/paths.js";

export type AgentWallMode = "allow" | "ask" | "lockdown";
export type ApprovalMethod = "auto" | "terminal" | "os" | "dashboard" | "deny";

export interface AgentWallSettings {
  enabled: boolean;
  mode: AgentWallMode;
  approval: ApprovalMethod;
  approvalTimeoutMs: number;
}

export const DEFAULT_SETTINGS: AgentWallSettings = {
  enabled: true,
  mode: "ask",
  approval: "auto",
  approvalTimeoutMs: 60000
};

export async function loadSettings(): Promise<AgentWallSettings> {
  try {
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(await readFile(SETTINGS_FILE, "utf8")) as Partial<AgentWallSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AgentWallSettings): Promise<void> {
  await mkdir(dirname(SETTINGS_FILE), { recursive: true });
  await writeFile(SETTINGS_FILE, `${JSON.stringify(settings, null, 2)}\n`, "utf8");
}
