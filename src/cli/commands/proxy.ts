import { runProxy } from "../../mcp/proxy.js";

export async function proxyCommand(args: string[]): Promise<void> {
  const separator = args.indexOf("--");
  const optionArgs = separator >= 0 ? args.slice(0, separator) : [];
  const command = separator >= 0 ? args.slice(separator + 1) : args;
  const serverName = readFlag(optionArgs, "--server-name");
  const learn = optionArgs.includes("--learn");
  if (!command.length) throw new Error("Usage: agentwall proxy -- <mcp server command>");
  await runProxy(command, { serverName, learn });
}

function readFlag(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}
