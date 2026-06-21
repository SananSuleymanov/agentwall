import { loadPolicy } from "../../policy/load-policy.js";

export async function policyCommand(args: string[]): Promise<void> {
  const sub = args[0] ?? "check";
  const policy = await loadPolicy();
  if (sub === "check") {
    console.log(`Policy OK. Default action: ${policy.default ?? "ask"}`);
    return;
  }
  if (sub === "explain") {
    console.log(JSON.stringify(policy, null, 2));
    return;
  }
  throw new Error("Usage: agentwall policy check|explain");
}
