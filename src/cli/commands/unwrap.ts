import { clientDisplayName, findExistingConfigPath, SupportedClient, supportedClients, unwrapClientConfig } from "../../setup/client-config.js";

export async function unwrapCommand(args: string[]): Promise<void> {
  const target = args[0] as SupportedClient | undefined;
  if (!target || !supportedClients().includes(target)) throw new Error("Usage: agentwall unwrap claude|cursor|cline");

  const configPath = await findExistingConfigPath(target);
  if (!configPath) {
    throw new Error(`${clientDisplayName(target)} config not found. Set ${target.toUpperCase()}_CONFIG_PATH=/path/to/config.json to use a custom path.`);
  }

  const result = await unwrapClientConfig(target, configPath);
  console.log("AgentWall MCP Unwrap\n");
  console.log(`Restored ${clientDisplayName(target)} config:\n${result.configPath}`);
  if (result.wrapped.length) {
    console.log("\nServers restored:");
    for (const name of result.wrapped) console.log(`[ok] ${name}`);
  }
}
