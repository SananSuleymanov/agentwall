import { ScanResult } from "../scanner/scan-server.js";

const colors = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  magenta: "\x1b[35m"
};

export function printScan(result: ScanResult): void {
  console.log(`${colors.bold}AgentWall MCP Scan${colors.reset}\n`);
  console.log(`Server: ${result.server}`);
  console.log(`Transport: ${result.transport}\n`);
  console.log(`AgentWall found ${result.tools.length} tools.\n`);

  for (const item of result.analysis) {
    console.log(`${colorLevel(item.risk.level)}[${item.risk.level}]${colors.reset} ${colors.bold}${item.tool.name}${colors.reset} ${colors.dim}${item.risk.score}/100${colors.reset}`);
    for (const reason of item.risk.reasons) console.log(`  Reason: ${reason}`);
    console.log(`  Suggested policy: ${item.suggestedPolicy}\n`);
  }

  const suspicious = result.analysis.flatMap((item) => item.suspicious);
  if (suspicious.length) {
    console.log(`${colors.bold}Suspicious metadata:${colors.reset}`);
    for (const finding of suspicious) {
      console.log(`- ${colorLevel(finding.level)}[${finding.level}]${colors.reset} ${finding.tool} ${finding.reason}`);
    }
    console.log("");
  }

  if (result.diff.added.length || result.diff.modified.length || result.diff.removed.length) {
    console.log(`${colors.bold}Capability Diff:${colors.reset}`);
    for (const name of result.diff.added) console.log(`+ ${name}`);
    for (const name of result.diff.modified) console.log(`~ ${name}`);
    for (const name of result.diff.removed) console.log(`- ${name}`);
  }
}

function colorLevel(level: string): string {
  if (level === "LOW") return colors.green;
  if (level === "MEDIUM") return colors.yellow;
  if (level === "HIGH") return colors.red;
  return colors.magenta;
}
