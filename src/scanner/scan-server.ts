import { McpTool } from "../mcp/types.js";
import { StdioMcpClient } from "../mcp/stdio-client.js";
import { analyzeTools, ToolAnalysis } from "./analyze-tools.js";
import { saveScan, CapabilityDiff } from "./capability-diff.js";
import { basename, dirname } from "node:path";
import { cwd } from "node:process";

export interface ScanResult {
  server: string;
  transport: "stdio";
  tools: McpTool[];
  analysis: ToolAnalysis[];
  diff: CapabilityDiff;
}

export async function scanServer(command: string[]): Promise<ScanResult> {
  const client = new StdioMcpClient(command);
  client.start();
  try {
    await client.initialize();
    const toolsResponse = await client.request("tools/list", {});
    if (toolsResponse.error) throw new Error(toolsResponse.error.message);
    const result = toolsResponse.result as { tools?: McpTool[] } | undefined;
    const tools = result?.tools ?? [];
    const analysis = analyzeTools(tools);
    const risks = Object.fromEntries(analysis.map((item) => [item.tool.name, { score: item.risk.score, level: item.risk.level }]));
    const diff = await saveScan(command, tools, risks).catch(() => ({ added: [], removed: [], modified: [] }));
    return { server: inferServerName(command), transport: "stdio", tools, analysis, diff };
  } finally {
    client.stop();
  }
}

export function inferServerName(command: string[]): string {
  const meaningful = [...command].reverse().find((part) => !part.startsWith("-") && !["npx", "node", "tsx"].includes(part));
  if (!meaningful) return command[0] ?? "unknown";
  const base = basename(meaningful);
  if (base === "index.js" || base === "index.ts") {
    const parent = dirname(meaningful);
    return parent === "." ? basename(cwd()) : basename(parent);
  }
  return base.replace(/^server-/, "");
}
