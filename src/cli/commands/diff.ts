import { scanCommand } from "./scan.js";

export async function diffCommand(args: string[]): Promise<void> {
  await scanCommand(args);
}
