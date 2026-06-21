import { mkdir, readFile, readdir, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ApprovalDecision, ApprovalRequest } from "./approval-request.js";
import { DECIDED_APPROVALS_DIR, PENDING_APPROVALS_DIR } from "../utils/paths.js";
import { nowIso } from "../utils/paths.js";

export interface StoredDecision {
  id: string;
  decision: ApprovalDecision;
  decidedAt: string;
}

export async function createPendingApproval(request: ApprovalRequest): Promise<void> {
  await mkdir(PENDING_APPROVALS_DIR, { recursive: true });
  await writeFile(pendingPath(request.id), `${JSON.stringify(request, null, 2)}\n`, "utf8");
}

export async function decideApproval(id: string, decision: ApprovalDecision): Promise<void> {
  await mkdir(DECIDED_APPROVALS_DIR, { recursive: true });
  const record: StoredDecision = { id, decision, decidedAt: nowIso() };
  await writeFile(decidedPath(id), `${JSON.stringify(record, null, 2)}\n`, "utf8");
  await unlink(pendingPath(id)).catch(() => undefined);
}

export async function waitForApprovalDecision(id: string, timeoutMs: number): Promise<ApprovalDecision | undefined> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const decision = await readDecision(id);
    if (decision) return decision.decision;
    await sleep(250);
  }
  await expireApproval(id);
  return undefined;
}

export async function listPendingApprovals(): Promise<ApprovalRequest[]> {
  try {
    const files = await readdir(PENDING_APPROVALS_DIR);
    const requests = await Promise.all(files.filter((file) => file.endsWith(".json")).map(async (file) => JSON.parse(await readFile(join(PENDING_APPROVALS_DIR, file), "utf8")) as ApprovalRequest));
    return requests.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } catch {
    return [];
  }
}

async function readDecision(id: string): Promise<StoredDecision | undefined> {
  try {
    return JSON.parse(await readFile(decidedPath(id), "utf8")) as StoredDecision;
  } catch {
    return undefined;
  }
}

async function expireApproval(id: string): Promise<void> {
  await mkdir(DECIDED_APPROVALS_DIR, { recursive: true });
  await rename(pendingPath(id), join(DECIDED_APPROVALS_DIR, `${id}.expired.json`)).catch(() => undefined);
}

function pendingPath(id: string): string {
  return join(PENDING_APPROVALS_DIR, `${id}.json`);
}

function decidedPath(id: string): string {
  return join(DECIDED_APPROVALS_DIR, `${id}.json`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
