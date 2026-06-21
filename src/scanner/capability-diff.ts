import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { McpTool } from "../mcp/types.js";
import { hashValue } from "../utils/hashing.js";
import { nowIso, SCANS_DIR } from "../utils/paths.js";

export interface ScanRecord {
  command: string[];
  commandKey: string;
  tools: Record<string, { hash: string; description?: string; inputSchema?: unknown; firstSeen: string; lastSeen: string; riskScore: number; riskLevel: string }>;
}

export interface CapabilityDiff {
  added: string[];
  removed: string[];
  modified: string[];
}

export async function saveScan(command: string[], tools: McpTool[], risks: Record<string, { score: number; level: string }>): Promise<CapabilityDiff> {
  await mkdir(SCANS_DIR, { recursive: true });
  const commandKey = hashValue(command);
  const path = join(SCANS_DIR, `${commandKey}.json`);
  const previous = await readPrevious(path);
  const now = nowIso();
  const next: ScanRecord = {
    command,
    commandKey,
    tools: {}
  };

  for (const tool of tools) {
    const hash = hashValue({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema, annotations: tool.annotations });
    const old = previous?.tools[tool.name];
    next.tools[tool.name] = {
      hash,
      description: tool.description,
      inputSchema: tool.inputSchema,
      firstSeen: old?.firstSeen ?? now,
      lastSeen: now,
      riskScore: risks[tool.name]?.score ?? 0,
      riskLevel: risks[tool.name]?.level ?? "LOW"
    };
  }

  await writeFile(path, `${JSON.stringify(next, null, 2)}\n`, "utf8");

  if (!previous) return { added: [], removed: [], modified: [] };
  const prevNames = new Set(Object.keys(previous.tools));
  const nextNames = new Set(Object.keys(next.tools));
  return {
    added: [...nextNames].filter((name) => !prevNames.has(name)),
    removed: [...prevNames].filter((name) => !nextNames.has(name)),
    modified: [...nextNames].filter((name) => prevNames.has(name) && previous.tools[name]?.hash !== next.tools[name]?.hash)
  };
}

async function readPrevious(path: string): Promise<ScanRecord | undefined> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as ScanRecord;
  } catch {
    return undefined;
  }
}
