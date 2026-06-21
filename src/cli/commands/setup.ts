import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { DEFAULT_POLICY } from "../../policy/default-policy.js";
import { claudeConfigPath, pathExists, wrapClaudeConfig } from "../../setup/claude-config.js";

export async function setupCommand(args: string[]): Promise<void> {
  const target = args[0];
  if (target !== "claude") throw new Error("Usage: agentwall setup claude");

  const configPath = claudeConfigPath();
  if (!(await pathExists(configPath))) {
    throw new Error(`Claude Desktop config not found at ${configPath}`);
  }

  if (!existsSync(".agentwall.yaml")) {
    await writeFile(".agentwall.yaml", DEFAULT_POLICY, "utf8");
  }

  const result = await wrapClaudeConfig(configPath);
  console.log("AgentWall MCP Setup\n");
  console.log("Found Claude Desktop config.");
  console.log(`Found ${result.wrapped.length + result.skipped.length} MCP servers:\n`);
  for (const name of result.wrapped) console.log(`[ok] ${name}`);
  for (const name of result.skipped) console.log(`- ${name} already wrapped`);
  console.log(`\nCreated backup:\n${result.backupPath}`);
  console.log("\nWrapped servers through AgentWall.");
  console.log("Created policy:\n.agentwall.yaml");
  console.log("\nRestart Claude Desktop to start using AgentWall.");
}
