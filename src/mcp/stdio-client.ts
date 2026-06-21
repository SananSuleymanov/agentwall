import { spawn, ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface } from "node:readline";
import { JsonObject, JsonRpcId, JsonRpcRequest, JsonRpcResponse } from "./types.js";
import { safeJsonParse } from "../utils/json.js";

export class StdioMcpClient {
  private child?: ChildProcessWithoutNullStreams;
  private nextId = 1;
  private pending = new Map<JsonRpcId, { resolve: (value: JsonRpcResponse) => void; reject: (error: Error) => void; timer: NodeJS.Timeout }>();

  constructor(private readonly command: string[]) {}

  start(): void {
    const [bin, ...args] = this.command;
    if (!bin) throw new Error("No MCP server command provided");
    this.child = spawn(bin, args, { stdio: ["pipe", "pipe", "pipe"], env: process.env });
    this.child.stderr.on("data", (chunk) => process.stderr.write(chunk));
    this.child.on("exit", (code, signal) => {
      const error = new Error(`MCP server exited (${code ?? signal ?? "unknown"})`);
      for (const pending of this.pending.values()) pending.reject(error);
      this.pending.clear();
    });

    const rl = createInterface({ input: this.child.stdout });
    rl.on("line", (line) => this.handleLine(line));
  }

  async initialize(): Promise<JsonRpcResponse> {
    const response = await this.request("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "agentwall-mcp", version: "0.1.0" }
    });
    this.notify("notifications/initialized", {});
    return response;
  }

  request(method: string, params: JsonObject = {}, timeoutMs = 10000): Promise<JsonRpcResponse> {
    const id = this.nextId++;
    const message: JsonRpcRequest = { jsonrpc: "2.0", id, method, params };
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timed out waiting for ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.send(message);
    });
  }

  notify(method: string, params: JsonObject = {}): void {
    this.send({ jsonrpc: "2.0", method, params });
  }

  send(message: JsonRpcRequest | JsonRpcResponse): void {
    if (!this.child?.stdin.writable) throw new Error("MCP server stdin is not writable");
    this.child.stdin.write(`${JSON.stringify(message)}\n`);
  }

  stop(): void {
    this.child?.kill();
  }

  private handleLine(line: string): void {
    const parsed = safeJsonParse(line.trim());
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
    const response = parsed as unknown as JsonRpcResponse;
    if (!("id" in response)) return;
    const pending = this.pending.get(response.id);
    if (!pending) return;
    clearTimeout(pending.timer);
    this.pending.delete(response.id);
    pending.resolve(response);
  }
}
