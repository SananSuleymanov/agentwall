import { AgentWallMode, loadSettings, saveSettings } from "../../settings/settings.js";

export async function onCommand(): Promise<void> {
  const settings = await loadSettings();
  await saveSettings({ ...settings, enabled: true });
  console.log("AgentWall is on.");
}

export async function offCommand(): Promise<void> {
  const settings = await loadSettings();
  await saveSettings({ ...settings, enabled: false });
  console.log("AgentWall is off. Tool calls will be allowed and logged.");
}

export async function modeCommand(args: string[]): Promise<void> {
  const mode = args[0] as AgentWallMode | undefined;
  const settings = await loadSettings();
  if (!mode) {
    console.log(`Mode: ${settings.mode}`);
    console.log(`Approval: ${settings.approval}`);
    console.log(`Enabled: ${settings.enabled ? "yes" : "no"}`);
    return;
  }
  if (!["allow", "ask", "lockdown"].includes(mode)) throw new Error("Usage: agentwall mode allow|ask|lockdown");
  await saveSettings({ ...settings, mode });
  console.log(`AgentWall mode set to ${mode}.`);
}
