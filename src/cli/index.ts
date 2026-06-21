#!/usr/bin/env node
import { initCommand } from "./commands/init.js";
import { scanCommand } from "./commands/scan.js";
import { proxyCommand } from "./commands/proxy.js";
import { logsCommand } from "./commands/logs.js";
import { policyCommand } from "./commands/policy.js";
import { diffCommand } from "./commands/diff.js";
import { setupCommand } from "./commands/setup.js";
import { unwrapCommand } from "./commands/unwrap.js";
import { doctorCommand } from "./commands/doctor.js";

async function main(): Promise<void> {
  const [, , command, ...rawArgs] = process.argv;
  switch (command) {
    case "init":
      await initCommand(rawArgs);
      break;
    case "scan":
      await scanCommand(rawArgs);
      break;
    case "proxy":
      await proxyCommand(rawArgs);
      break;
    case "logs":
      await logsCommand(rawArgs);
      break;
    case "policy":
      await policyCommand(rawArgs);
      break;
    case "diff":
      await diffCommand(rawArgs);
      break;
    case "setup":
      await setupCommand(rawArgs);
      break;
    case "unwrap":
      await unwrapCommand(rawArgs);
      break;
    case "doctor":
      await doctorCommand(rawArgs);
      break;
    case "-h":
    case "--help":
    case undefined:
      printHelp();
      break;
    default:
      throw new Error(`Unknown command "${command}"`);
  }
}

function printHelp(): void {
  console.log(`AgentWall MCP

Usage:
  agentwall init
  agentwall scan [--json] -- <mcp server command>
  agentwall proxy -- <mcp server command>
  agentwall logs [--json] [--server name] [--risk high]
  agentwall policy check|explain
  agentwall diff -- <mcp server command>
  agentwall setup claude|cursor|cline
  agentwall unwrap claude|cursor|cline
  agentwall doctor [claude|cursor|cline]
`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
