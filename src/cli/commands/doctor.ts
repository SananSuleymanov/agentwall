import { access } from "node:fs/promises";
import { constants, existsSync } from "node:fs";
import { delimiter, join } from "node:path";
import { EVENTS_LOG } from "../../utils/paths.js";
import { claudeConfigPath, isAgentWallWrapped, loadClaudeConfig, pathExists } from "../../setup/claude-config.js";

export async function doctorCommand(args: string[]): Promise<void> {
  const target = args[0] ?? "claude";
  if (target !== "claude") throw new Error("Usage: agentwall doctor [claude]");

  console.log("AgentWall Doctor\n");
  await checkClaudeConfig();
  checkPolicy();
  checkPath();
  await checkLogs();
}

async function checkClaudeConfig(): Promise<void> {
  const configPath = claudeConfigPath();
  if (!(await pathExists(configPath))) {
    console.log(`[fail] Claude config not found: ${configPath}`);
    return;
  }
  const config = await loadClaudeConfig(configPath);
  const servers = Object.entries(config.mcpServers ?? {});
  const wrapped = servers.filter(([, server]) => isAgentWallWrapped(server));
  console.log(`[ok] Claude config found: ${configPath}`);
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
