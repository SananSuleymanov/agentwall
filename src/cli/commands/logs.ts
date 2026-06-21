import { readEvents } from "../../audit/event-log.js";

export async function logsCommand(args: string[]): Promise<void> {
  const json = args.includes("--json");
  const server = readFlag(args, "--server");
  const risk = readFlag(args, "--risk")?.toUpperCase();
  let events = await readEvents();
  if (server) events = events.filter((event) => event.server === server);
  if (risk) events = events.filter((event) => event.risk.level === risk || (risk === "HIGH" && ["HIGH", "CRITICAL"].includes(event.risk.level)));
  if (json) {
    console.log(JSON.stringify(events, null, 2));
    return;
  }
  if (!events.length) {
    console.log("No AgentWall audit events found.");
    return;
  }
  for (const event of events.slice(-50)) {
    console.log(`${event.timestamp} [${event.risk.level}] ${event.server}.${event.tool} -> ${event.decision}`);
    console.log(`  ${event.risk.reasons[0] ?? "No reason recorded"}`);
  }
}

function readFlag(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}
