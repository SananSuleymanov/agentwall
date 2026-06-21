import { access } from "node:fs/promises";
import { constants, existsSync } from "node:fs";
import { delimiter, join } from "node:path";
import { EVENTS_LOG } from "../../utils/paths.js";
import { clientDisplayName, findExistingConfigPath, isAgentWallWrapped, loadClientConfig, SupportedClient, supportedClients } from "../../setup/client-config.js";

export async function doctorCommand(args: string[]): Promise<void> {
  const target = (args[0] ?? "claude") as SupportedClient;
  if (!supportedClients().includes(target)) throw new Error("Usage: agentwall doctor [claude|cursor|cline]");

  console.log("AgentWall Doctor\n");
  await checkClientConfig(target);
  checkPolicy();
  checkPath();
  await checkLogs();
}

async function checkClientConfig(client: SupportedClient): Promise<void> {
  const configPath = await findExistingConfigPath(client);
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
