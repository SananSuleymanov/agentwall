import { access, copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { dirname, join } from "node:path";
import { homedir, platform } from "node:os";

export interface McpServerConfig {
  command: string;
  args?: string[];
  env?: Record<string, string>;
  cwd?: string;
  [key: string]: unknown;
}

export interface ClaudeConfig {
  mcpServers?: Record<string, McpServerConfig>;
  [key: string]: unknown;
}

export interface WrapResult {
  configPath: string;
  backupPath: string;
  wrapped: string[];
  skipped: string[];
}

export function claudeConfigPath(): string {
  if (process.env.CLAUDE_CONFIG_PATH) return process.env.CLAUDE_CONFIG_PATH;
  if (platform() === "darwin") return join(homedir(), "Library/Application Support/Claude/claude_desktop_config.json");
  if (platform() === "win32") {
    const appData = process.env.APPDATA ?? join(homedir(), "AppData/Roaming");
    return join(appData, "Claude/claude_desktop_config.json");
  }
  const configHome = process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config");
  return join(configHome, "Claude/claude_desktop_config.json");
}

export function claudeBackupPath(configPath = claudeConfigPath()): string {
  return join(dirname(configPath), "claude_desktop_config.agentwall-backup.json");
}

export async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

export async function loadClaudeConfig(path = claudeConfigPath()): Promise<ClaudeConfig> {
  return JSON.parse(await readFile(path, "utf8")) as ClaudeConfig;
}

export async function wrapClaudeConfig(path = claudeConfigPath()): Promise<WrapResult> {
  const config = await loadClaudeConfig(path);
  const backupPath = claudeBackupPath(path);
  await mkdir(dirname(path), { recursive: true });
  if (!(await pathExists(backupPath))) await copyFile(path, backupPath);

  const wrapped: string[] = [];
  const skipped: string[] = [];
  const servers = config.mcpServers ?? {};

  for (const [name, server] of Object.entries(servers)) {
    if (isAgentWallWrapped(server)) {
      skipped.push(name);
      continue;
    }
    servers[name] = wrapServer(name, server);
    wrapped.push(name);
  }

  config.mcpServers = servers;
  await writeFile(path, `${JSON.stringify(config, null, 2)}\n`, "utf8");
  return { configPath: path, backupPath, wrapped, skipped };
}

export async function unwrapClaudeConfig(path = claudeConfigPath()): Promise<WrapResult> {
  const backupPath = claudeBackupPath(path);
  if (await pathExists(backupPath)) {
    await copyFile(backupPath, path);
    const restored = Object.keys((await loadClaudeConfig(path)).mcpServers ?? {});
    return { configPath: path, backupPath, wrapped: restored, skipped: [] };
  }

  const config = await loadClaudeConfig(path);
  const unwrapped: string[] = [];
  const skipped: string[] = [];
  const servers = config.mcpServers ?? {};
  for (const [name, server] of Object.entries(servers)) {
    if (!isAgentWallWrapped(server)) {
      skipped.push(name);
      continue;
    }
    servers[name] = unwrapServer(server);
    unwrapped.push(name);
  }
  config.mcpServers = servers;
  await writeFile(path, `${JSON.stringify(config, null, 2)}\n`, "utf8");
  return { configPath: path, backupPath, wrapped: unwrapped, skipped };
}

export function isAgentWallWrapped(server: McpServerConfig): boolean {
  return /^(agentwall|agentwall-mcp)$/.test(server.command) && (server.args ?? []).includes("proxy");
}

export function wrapServer(name: string, server: McpServerConfig): McpServerConfig {
  return {
    ...server,
    command: "agentwall",
    args: ["proxy", "--server-name", name, "--", server.command, ...(server.args ?? [])]
  };
}

export function unwrapServer(server: McpServerConfig): McpServerConfig {
  const args = server.args ?? [];
  const separator = args.indexOf("--");
  const command = separator >= 0 ? args[separator + 1] : undefined;
  const realArgs = separator >= 0 ? args.slice(separator + 2) : [];
  if (!command) return server;
  return {
    ...server,
    command,
    args: realArgs
  };
}
