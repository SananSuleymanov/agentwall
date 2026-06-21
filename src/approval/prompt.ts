import { openSync, readSync, writeFileSync, closeSync } from "node:fs";
import { JsonObject } from "../mcp/types.js";
import { RiskResult } from "../risk/score-tool.js";
import { prettyJson } from "../utils/json.js";

export type ApprovalDecision = "allow" | "deny";

export function promptForApproval(input: {
  server: string;
  tool: string;
  args: JsonObject;
  risk: RiskResult;
  policyReason: string;
  fullRequest: unknown;
}): ApprovalDecision {
  const tty = openSync("/dev/tty", "r+");
  try {
    writeFileSync(tty, [
      "\nAgentWall Approval Required\n",
      `Server: ${input.server}\n`,
      `Tool: ${input.tool}\n`,
      `Risk: ${input.risk.level} ${input.risk.score}\n\n`,
      "Arguments:\n",
      `${prettyJson(input.args)}\n\n`,
      "Reasons:\n",
      ...input.risk.reasons.map((reason) => `- ${reason}\n`),
      `- ${input.policyReason}\n\n`,
      "Choose: [y] allow once  [n] deny  [v] view full request\n> "
    ].join(""));

    while (true) {
      const answer = readOneChar(tty).toLowerCase();
      if (answer === "v") {
        writeFileSync(tty, `\n${prettyJson(input.fullRequest)}\n> `);
        continue;
      }
      if (answer === "y") {
        writeFileSync(tty, "\nAllowed once.\n");
        return "allow";
      }
      if (answer === "n" || answer === "\u0003") {
        writeFileSync(tty, "\nDenied.\n");
        return "deny";
      }
    }
  } finally {
    closeSync(tty);
  }
}

function readOneChar(fd: number): string {
  const buffer = Buffer.alloc(1);
  const bytes = readSync(fd, buffer, 0, 1, null);
  return bytes ? buffer.toString("utf8") : "n";
}
