import { scanServer } from "../../scanner/scan-server.js";
import { printScan } from "../format.js";

export async function scanCommand(args: string[]): Promise<void> {
  const json = args.includes("--json");
  const separator = args.indexOf("--");
  const commandArgs = separator >= 0 ? args.slice(separator + 1) : args.filter((arg) => arg !== "--json");
  const command = commandArgs.filter((arg) => arg !== "--json" && arg !== "--server-name");
  if (!command.length) throw new Error("Usage: agentwall scan [--json] -- <mcp server command>");
  const result = await scanServer(command);
  if (json) console.log(JSON.stringify(result, null, 2));
  else printScan(result);
}
