import { runApp } from "../../app/server.js";

export async function appCommand(args: string[]): Promise<void> {
  const port = Number(readFlag(args, "--port") ?? "47321");
  await runApp(port);
}

function readFlag(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}
