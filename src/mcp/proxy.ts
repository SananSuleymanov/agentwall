import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { McpTool, JsonObject, JsonRpcRequest, JsonRpcResponse } from "./types.js";
import { safeJsonParse } from "../utils/json.js";
import { inferServerName } from "../scanner/scan-server.js";
import { analyzeTools } from "../scanner/analyze-tools.js";
import { loadPolicy } from "../policy/load-policy.js";
import { evaluatePolicy } from "../policy/evaluate-policy.js";
import { scoreCall } from "../risk/score-call.js";
import { logEvent } from "../audit/event-log.js";
import { RiskResult } from "../risk/score-tool.js";
import { requestApproval } from "../approval/approve.js";
import { loadSettings } from "../settings/settings.js";

export interface ProxyOptions {
  serverName?: string;
  learn?: boolean;
}

export async function runProxy(command: string[], options: ProxyOptions = {}): Promise<void> {
  const [bin, ...args] = command;
  if (!bin) throw new Error("No MCP server command provided");

  const server = options.serverName ?? inferServerName(command);
  const policy = await loadPolicy();
  const child = spawn(bin, args, { stdio: ["pipe", "pipe", "pipe"], env: process.env });
  const pending = new Map<string | number | null, JsonRpcRequest>();
  const toolRisks = new Map<string, ReturnType<typeof analyzeTools>[number]["risk"]>();
  let shuttingDown = false;

  child.stderr.on("data", (chunk) => process.stderr.write(chunk));
  child.on("exit", (code, signal) => {
    if (shuttingDown) {
      process.exit(0);
      return;
    }
    process.stderr.write(`AgentWall upstream exited (${code ?? signal ?? "unknown"})\n`);
    process.exit(code ?? 1);
  });

  createInterface({ input: child.stdout }).on("line", (line) => {
    const parsed = safeJsonParse(line.trim());
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && "id" in parsed) {
      const response = parsed as unknown as JsonRpcResponse;
      const request = pending.get(response.id);
      pending.delete(response.id);
      if (request?.method === "tools/list" && response.result && typeof response.result === "object" && !Array.isArray(response.result)) {
        const tools = ((response.result as { tools?: McpTool[] }).tools ?? []);
        for (const item of analyzeTools(tools)) toolRisks.set(item.tool.name, item.risk);
      }
    }
    process.stdout.write(`${line}\n`);
  });

  createInterface({ input: process.stdin }).on("line", async (line) => {
    const parsed = safeJsonParse(line.trim());
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      child.stdin.write(`${line}\n`);
      return;
    }
    const request = parsed as unknown as JsonRpcRequest;
    if (request.method === "tools/call" && "id" in request) {
      const params = request.params ?? {};
      const tool = String(params.name ?? "");
      const callArgs = ((params.arguments ?? {}) as JsonObject);
      const baseRisk = toolRisks.get(tool) ?? { score: 50, level: "HIGH" as const, reasons: ["Tool was called before AgentWall observed tools/list"] };
      const risk = scoreCall(baseRisk, callArgs);
      const decision = evaluatePolicy(policy, server, tool, callArgs);
      const settings = await loadSettings();
      let action = applySettings(decision.action, decision.rule, risk, settings.enabled, settings.mode);
      if (action === "ask") {
        action = await requestApproval({ server, tool, args: callArgs, risk, policyReason: decision.reason, fullRequest: request }, settings.approval, settings.approvalTimeoutMs);
      }
      await logEvent({ server, tool, arguments: callArgs, risk, decision: action, policyRule: decision.rule }).catch((error: unknown) => {
        process.stderr.write(`AgentWall could not write audit log: ${error instanceof Error ? error.message : String(error)}\n`);
      });
      if (action === "deny") {
        process.stdout.write(`${JSON.stringify(blockedResponse(request.id ?? null, tool, decision.reason))}\n`);
        return;
      }
    }

    if ("id" in request) pending.set(request.id ?? null, request);
    child.stdin.write(`${line}\n`);
  }).on("close", () => {
    shuttingDown = true;
    const timer = setInterval(() => {
      if (pending.size === 0) {
        clearInterval(timer);
        child.kill();
      }
    }, 25);
    setTimeout(() => {
      clearInterval(timer);
      child.kill();
    }, 1000);
  });
}

function applySettings(action: string, rule: string | undefined, risk: RiskResult, enabled: boolean, mode: string): "allow" | "deny" | "ask" {
  if (!enabled || mode === "allow") return "allow";
  if (mode === "lockdown" && !(rule !== "default" && action === "allow")) return "deny";
  return applySeamlessDefault(action, rule, risk);
}

function applySeamlessDefault(action: string, rule: string | undefined, risk: RiskResult): "allow" | "deny" | "ask" {
  if (rule !== "default" || action !== "ask") return action as "allow" | "deny" | "ask";
  if (risk.level === "LOW") return "allow";
  if (risk.level === "CRITICAL") return "deny";
  return "ask";
}

function blockedResponse(id: string | number | null, tool: string, reason: string): JsonRpcResponse {
  return {
    jsonrpc: "2.0",
    id,
    result: {
      content: [
        {
          type: "text",
          text: `AgentWall blocked this tool call: ${tool} is denied by policy. ${reason}`
        }
      ],
      isError: true
    }
  };
}
