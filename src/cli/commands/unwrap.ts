import { claudeConfigPath, pathExists, unwrapClaudeConfig } from "../../setup/claude-config.js";

export async function unwrapCommand(args: string[]): Promise<void> {
  const target = args[0];
  if (target !== "claude") throw new Error("Usage: agentwall unwrap claude");

  const configPath = claudeConfigPath();
  if (!(await pathExists(configPath))) {
    throw new Error(`Claude Desktop config not found at ${configPath}`);
  }

  const result = await unwrapClaudeConfig(configPath);
  console.log("AgentWall MCP Unwrap\n");
  console.log(`Restored Claude config:\n${result.configPath}`);
  if (result.wrapped.length) {
    console.log("\nServers restored:");
    for (const name of result.wrapped) console.log(`[ok] ${name}`);
  }
}
