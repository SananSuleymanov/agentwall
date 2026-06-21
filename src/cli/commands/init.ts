import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { DEFAULT_POLICY, policyForProfile } from "../../policy/default-policy.js";

export async function initCommand(args: string[] = []): Promise<void> {
  if (existsSync(".agentwall.yaml")) {
    console.log(".agentwall.yaml already exists");
    return;
  }
  const profile = readFlag(args, "--profile") ?? "solo-dev";
  await writeFile(".agentwall.yaml", policyForProfile(profile) ?? DEFAULT_POLICY, "utf8");
  console.log(`Created .agentwall.yaml (${profile})`);
}

function readFlag(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}
