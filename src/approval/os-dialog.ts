import { spawnSync } from "node:child_process";
import { platform } from "node:os";
import { ApprovalDecision, ApprovalRequest } from "./approval-request.js";

export function osDialogApproval(request: ApprovalRequest): ApprovalDecision | undefined {
  const title = "AgentWall Approval Required";
  const message = [
    `${request.server}.${request.tool}`,
    `Risk: ${request.risk.level} ${request.risk.score}/100`,
    "",
    request.risk.reasons.slice(0, 4).map((reason) => `- ${reason}`).join("\n"),
    "",
    "Allow this action once?"
  ].join("\n");

  if (platform() === "darwin") {
    const script = `display dialog ${quoteAppleScript(message)} with title ${quoteAppleScript(title)} buttons {"Deny", "Allow"} default button "Deny" cancel button "Deny"`;
    const result = spawnSync("osascript", ["-e", script], { encoding: "utf8", timeout: 60000 });
    if (result.status === 0 && result.stdout.includes("button returned:Allow")) return "allow";
    if (result.status !== null) return "deny";
  }

  if (platform() === "win32") {
    const ps = [
      "Add-Type -AssemblyName PresentationFramework;",
      `$result = [System.Windows.MessageBox]::Show(${quotePowerShell(message)}, ${quotePowerShell(title)}, 'YesNo', 'Warning');`,
      "if ($result -eq 'Yes') { exit 0 } else { exit 1 }"
    ].join(" ");
    const result = spawnSync("powershell.exe", ["-NoProfile", "-Command", ps], { encoding: "utf8", timeout: 60000 });
    if (result.status === 0) return "allow";
    if (result.status !== null) return "deny";
  }

  const zenity = spawnSync("zenity", ["--question", "--title", title, "--text", message], { encoding: "utf8", timeout: 60000 });
  if (zenity.status === 0) return "allow";
  if (zenity.status !== null) return "deny";
  return undefined;
}

function quoteAppleScript(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function quotePowerShell(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}
