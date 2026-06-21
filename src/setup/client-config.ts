import { access, copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { dirname, join } from "node:path";
import { homedir, platform } from "node:os";

export type SupportedClient = "claude" | "cursor" | "cline" | "custom";

export interface McpServerConfig {
  command: string;
  args?: string[];
  env?: Record<string, string>;
  cwd?: string;
  [key: string]: unknown;
}

export interface McpClientConfig {
  mcpServers?: Record<string, McpServerConfig>;
  [key: string]: unknown;
}

export interface WrapResult {
  client: SupportedClient;
  configPath: string;
  backupPath: string;
  wrapped: string[];
  skipped: string[];
}

export function supportedClients(): SupportedClient[] {
  return ["claude", "cursor", "cline", "custom"];
}

export function clientDisplayName(client: SupportedClient): string {
  if (client === "claude") return "Claude Desktop";
  if (client === "cursor") return "Cursor";
  if (client === "custom") return "Custom MCP client";
  return "Cline";
}

export function clientConfigPath(client: SupportedClient): string {
  const envOverride = process.env[`${client.toUpperCase()}_CONFIG_PATH`];
  if (envOverride) return envOverride;

  const candidates = clientConfigCandidates(client);
  return candidates[0];
}

export function clientConfigCandidates(client: SupportedClient): string[] {
  if (client === "claude") return claudeCandidates();
  if (client === "cursor") return cursorCandidates();
  if (client === "cline") return clineCandidates();
  return [];
}

export function backupPath(configPath: string): string {
  const extension = configPath.endsWith(".json") ? "" : ".json";
  return join(dirname(configPath), `${basenameWithoutJson(configPath)}.agentwall-backup${extension}`);
}

export async function findExistingConfigPath(client: SupportedClient): Promise<string | undefined> {
  const envOverride = process.env[`${client.toUpperCase()}_CONFIG_PATH`];
  if (envOverride) return (await pathExists(envOverride)) ? envOverride : undefined;

  for (const candidate of clientConfigCandidates(client)) {
    if (await pathExists(candidate)) return candidate;
  }
  return undefined;
}

export async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

export async function loadClientConfig(path: string): Promise<McpClientConfig> {
  return JSON.parse(await readFile(path, "utf8")) as McpClientConfig;
}

export async function wrapClientConfig(client: SupportedClient, path: string): Promise<WrapResult> {
  const config = await loadClientConfig(path);
  const backup = backupPath(path);
  await mkdir(dirname(path), { recursive: true });
  if (!(await pathExists(backup))) await copyFile(path, backup);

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
  return { client, configPath: path, backupPath: backup, wrapped, skipped };
}

export async function unwrapClientConfig(client: SupportedClient, path: string): Promise<WrapResult> {
  const backup = backupPath(path);
  if (await pathExists(backup)) {
    await copyFile(backup, path);
    const restored = Object.keys((await loadClientConfig(path)).mcpServers ?? {});
    return { client, configPath: path, backupPath: backup, wrapped: restored, skipped: [] };
  }

  const config = await loadClientConfig(path);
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
  return { client, configPath: path, backupPath: backup, wrapped: unwrapped, skipped };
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

function claudeCandidates(): string[] {
  if (platform() === "darwin") return [join(homedir(), "Library/Application Support/Claude/claude_desktop_config.json")];
  if (platform() === "win32") {
    const appData = process.env.APPDATA ?? join(homedir(), "AppData/Roaming");
    return [join(appData, "Claude/claude_desktop_config.json")];
  }
  const configHome = process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config");
  return [join(configHome, "Claude/claude_desktop_config.json")];
}

function cursorCandidates(): string[] {
  const home = homedir();
  const configHome = process.env.XDG_CONFIG_HOME ?? join(home, ".config");
  if (platform() === "darwin") {
    return [
      join(home, ".cursor/mcp.json"),
      join(home, "Library/Application Support/Cursor/User/mcp.json"),
      join(home, "Library/Application Support/Cursor/mcp.json")
    ];
  }
  if (platform() === "win32") {
    const appData = process.env.APPDATA ?? join(home, "AppData/Roaming");
    return [
      join(home, ".cursor/mcp.json"),
      join(appData, "Cursor/User/mcp.json"),
      join(appData, "Cursor/mcp.json")
    ];
  }
  return [
    join(home, ".cursor/mcp.json"),
    join(configHome, "Cursor/User/mcp.json"),
    join(configHome, "Cursor/mcp.json")
  ];
}

function clineCandidates(): string[] {
  const home = homedir();
  if (platform() === "darwin") {
    return [
      join(home, "Library/Application Support/Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json"),
      join(home, "Library/Application Support/Cursor/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json"),
      join(home, "Library/Application Support/Code - Insiders/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json")
    ];
  }
  if (platform() === "win32") {
    const appData = process.env.APPDATA ?? join(home, "AppData/Roaming");
    return [
      join(appData, "Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json"),
      join(appData, "Cursor/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json"),
      join(appData, "Code - Insiders/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json")
    ];
  }
  const configHome = process.env.XDG_CONFIG_HOME ?? join(home, ".config");
  return [
    join(configHome, "Code/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json"),
    join(configHome, "Cursor/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json"),
    join(configHome, "Code - Insiders/User/globalStorage/saoudrizwan.claude-dev/settings/cline_mcp_settings.json")
  ];
}

function basenameWithoutJson(path: string): string {
  const base = path.split(/[\\/]/).pop() ?? "mcp_config";
  return base.endsWith(".json") ? base.slice(0, -5) : base;
}
