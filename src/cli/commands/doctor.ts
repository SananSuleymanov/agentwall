import { access } from "node:fs/promises";
import { constants, existsSync } from "node:fs";
import { delimiter, join } from "node:path";
import { EVENTS_LOG } from "../../utils/paths.js";
import { clientDisplayName, findExistingConfigPath, isAgentWallWrapped, loadClientConfig, SupportedClient, supportedClients } from "../../setup/client-config.js";
import { loadSettings } from "../../settings/settings.js";

export async function doctorCommand(args: string[]): Promise<void> {
  const target = (args[0] ?? "claude") as SupportedClient;
  if (!supportedClients().includes(target)) throw new Error("Usage: agentwall doctor [claude|cursor|cline|custom --config path/to/mcp.json]");

  console.log("AgentWall Doctor\n");
  await checkClientConfig(target, readFlag(args, "--config"));
  await checkSettings();
  checkPolicy();
  checkPath();
  await checkLogs();
}

async function checkSettings(): Promise<void> {
  const settings = await loadSettings();
  console.log(`[ok] AgentWall ${settings.enabled ? "on" : "off"}, mode ${settings.mode}, approval ${settings.approval}`);
}

async function checkClientConfig(client: SupportedClient, explicitPath?: string): Promise<void> {
  const configPath = explicitPath ?? (await findExistingConfigPath(client));
  if (!configPath) {
    console.log(`[fail] ${clientDisplayName(client)} config not found`);
    return;
  }
  const config = await loadClientConfig(configPath);
  const servers = Object.entries(config.mcpServers ?? {});
  const wrapped = servers.filter(([, server]) => isAgentWallWrapped(server));
  console.log(`[ok] ${clientDisplayName(client)} config found: ${configPath}`);
  console.log(`${wrapped.length === servers.length && servers.length > 0 ? "[ok]" : "[warn]"} ${wrapped.length}/${servers.length} MCP servers wrapped`);
}

function readFlag(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}

function checkPolicy(): void {
  console.log(`${existsSync(".agentwall.yaml") ? "[ok]" : "[warn]"} Policy ${existsSync(".agentwall.yaml") ? "loaded" : "not found in current directory"}`);
}

function checkPath(): void {
  const paths = (process.env.PATH ?? "").split(delimiter);
  const found = paths.some((path) => existsSync(join(path, "agentwall")) || existsSync(join(path, "agentwall-mcp")));
  console.log(`${found ? "[ok]" : "[warn]"} AgentWall binary ${found ? "found in PATH" : "not found in PATH"}`);
}

async function checkLogs(): Promise<void> {
  try {
    await access(EVENTS_LOG, constants.F_OK);
    console.log(`[ok] Logs writable: ${EVENTS_LOG}`);
  } catch {
    console.log(`[warn] Logs not created yet: ${EVENTS_LOG}`);
  }
}
