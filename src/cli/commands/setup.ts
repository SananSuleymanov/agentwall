import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { DEFAULT_POLICY } from "../../policy/default-policy.js";
import { clientDisplayName, findExistingConfigPath, SupportedClient, supportedClients, wrapClientConfig } from "../../setup/client-config.js";

export async function setupCommand(args: string[]): Promise<void> {
  const target = args[0] as SupportedClient | undefined;
  if (!target || !supportedClients().includes(target)) throw new Error("Usage: agentwall setup claude|cursor|cline|custom --config path/to/mcp.json");

  const configPath = readFlag(args, "--config") ?? (await findExistingConfigPath(target));
  if (!configPath) {
    throw new Error(`${clientDisplayName(target)} config not found. Set ${target.toUpperCase()}_CONFIG_PATH=/path/to/config.json or pass --config /path/to/config.json.`);
  }

  if (!existsSync(".agentwall.yaml")) {
    await writeFile(".agentwall.yaml", DEFAULT_POLICY, "utf8");
  }

  const result = await wrapClientConfig(target, configPath);
  console.log("AgentWall MCP Setup\n");
  console.log(`Found ${clientDisplayName(target)} config.`);
  console.log(`Found ${result.wrapped.length + result.skipped.length} MCP servers:\n`);
  for (const name of result.wrapped) console.log(`[ok] ${name}`);
  for (const name of result.skipped) console.log(`- ${name} already wrapped`);
  console.log(`\nCreated backup:\n${result.backupPath}`);
  console.log("\nWrapped servers through AgentWall.");
  console.log("Created policy:\n.agentwall.yaml");
  console.log(`\nRestart ${clientDisplayName(target)} to start using AgentWall.`);
}

function readFlag(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}
