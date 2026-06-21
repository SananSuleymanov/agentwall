export type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };

export type JsonObject = { [key: string]: JsonValue };

export type JsonRpcId = string | number | null;

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: JsonRpcId;
  method: string;
  params?: JsonObject;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: JsonRpcId;
  result?: JsonValue;
  error?: {
    code: number;
    message: string;
    data?: JsonValue;
  };
}

export interface McpTool {
  name: string;
  description?: string;
  inputSchema?: JsonObject;
  annotations?: JsonObject;
  [key: string]: JsonValue | undefined;
}

export interface ToolCall {
  server: string;
  tool: string;
  arguments: JsonObject;
}
