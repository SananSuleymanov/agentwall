import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { loadSettings, saveSettings } from "../settings/settings.js";
import { decideApproval, listPendingApprovals } from "../approval/approval-store.js";
import { readEvents } from "../audit/event-log.js";

export async function runApp(port = 47321): Promise<void> {
  const server = createServer(async (req, res) => {
    try {
      await route(req, res);
    } catch (error) {
      sendJson(res, 500, { error: error instanceof Error ? error.message : String(error) });
    }
  });

  server.listen(port, "127.0.0.1", () => {
    console.log(`AgentWall app running at http://127.0.0.1:${port}`);
  });
}

async function route(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  if (req.method === "GET" && url.pathname === "/") return sendHtml(res, html());
  if ((req.method === "GET" || req.method === "HEAD") && url.pathname === "/logo.png") return sendLogo(res, req.method === "HEAD");
  if (req.method === "GET" && url.pathname === "/api/state") {
    return sendJson(res, 200, {
      settings: await loadSettings(),
      approvals: await listPendingApprovals(),
      events: (await readEvents()).slice(-100).reverse(),
      policy: existsSync(".agentwall.yaml") ? await readFile(".agentwall.yaml", "utf8") : ""
    });
  }
  if (req.method === "POST" && url.pathname === "/api/settings") {
    const patch = await readJson(req) as Record<string, unknown>;
    await saveSettings({ ...(await loadSettings()), ...patch });
    return sendJson(res, 200, { ok: true });
  }
  if (req.method === "POST" && url.pathname === "/api/policy") {
    const body = await readJson(req) as { policy?: string };
    await writeFile(".agentwall.yaml", body.policy ?? "", "utf8");
    return sendJson(res, 200, { ok: true });
  }
  const approvalMatch = url.pathname.match(/^\/api\/approvals\/([^/]+)\/(allow|deny)$/);
  if (req.method === "POST" && approvalMatch) {
    await decideApproval(approvalMatch[1]!, approvalMatch[2] as "allow" | "deny");
    return sendJson(res, 200, { ok: true });
  }
  sendJson(res, 404, { error: "Not found" });
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : {};
}

function sendJson(res: ServerResponse, status: number, value: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(value));
}

function sendHtml(res: ServerResponse, value: string): void {
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(value);
}

async function sendLogo(res: ServerResponse, headOnly = false): Promise<void> {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    join(process.cwd(), "assets/agentwall_brick.png"),
    join(here, "../../assets/agentwall_brick.png")
  ];
  for (const candidate of candidates) {
    try {
      const logo = await readFile(candidate);
      res.writeHead(200, { "content-type": "image/png" });
      res.end(headOnly ? undefined : logo);
      return;
    } catch {
      continue;
    }
  }
  sendJson(res, 404, { error: "Logo not found" });
}

function html(): string {
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AgentWall</title>
  <style>
    :root { color-scheme: light dark; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    body { margin: 0; background: #111; color: #f6f1eb; }
    header { display: flex; gap: 16px; align-items: center; padding: 20px 24px; border-bottom: 1px solid #333; }
    header img { width: 54px; height: 54px; object-fit: contain; }
    main { display: grid; grid-template-columns: minmax(280px, 420px) 1fr; gap: 20px; padding: 20px; }
    section { border: 1px solid #333; border-radius: 8px; padding: 16px; background: #181818; }
    h1, h2 { margin: 0 0 12px; }
    button, select { border: 1px solid #555; border-radius: 6px; background: #242424; color: #f6f1eb; padding: 8px 10px; }
    button.primary { background: #df6b3f; border-color: #df6b3f; color: #111; font-weight: 700; }
    textarea { width: 100%; min-height: 280px; border-radius: 6px; background: #0c0c0c; color: #f6f1eb; border: 1px solid #333; padding: 10px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin: 8px 0; }
    .card { border: 1px solid #333; border-radius: 8px; padding: 12px; margin: 10px 0; background: #111; }
    .muted { color: #b8ada4; }
    pre { white-space: pre-wrap; overflow-wrap: anywhere; }
  </style>
</head>
<body>
  <header>
    <img src="/logo.png" alt="" />
    <div><h1>AgentWall</h1><div class="muted">Local firewall for AI agent actions</div></div>
  </header>
  <main>
    <div>
      <section>
        <h2>Status</h2>
        <div class="row">
          <button id="toggle"></button>
          <label>Mode <select id="mode"><option>allow</option><option>ask</option><option>lockdown</option></select></label>
          <label>Approval <select id="approval"><option>auto</option><option>os</option><option>dashboard</option><option>terminal</option><option>deny</option></select></label>
        </div>
        <button class="primary" onclick="saveSettings()">Save Settings</button>
      </section>
      <section style="margin-top:20px">
        <h2>Pending Approvals</h2>
        <div id="approvals"></div>
      </section>
      <section style="margin-top:20px">
        <h2>Recent Activity</h2>
        <div id="events"></div>
      </section>
    </div>
    <section>
      <h2>Policy</h2>
      <p class="muted">Edit .agentwall.yaml without leaving this window.</p>
      <textarea id="policy"></textarea>
      <div class="row"><button class="primary" onclick="savePolicy()">Save Policy</button></div>
    </section>
  </main>
  <script>
    let state;
    async function load() {
      state = await (await fetch('/api/state')).json();
      document.getElementById('toggle').textContent = state.settings.enabled ? 'AgentWall On' : 'AgentWall Off';
      document.getElementById('mode').value = state.settings.mode;
      document.getElementById('approval').value = state.settings.approval;
      document.getElementById('policy').value = state.policy || '';
      document.getElementById('approvals').innerHTML = state.approvals.length ? state.approvals.map(renderApproval).join('') : '<p class="muted">No pending approvals.</p>';
      document.getElementById('events').innerHTML = state.events.length ? state.events.slice(0, 20).map(e => '<div class="card"><b>'+e.server+'.'+e.tool+'</b> <span class="muted">'+e.decision+' '+e.risk.level+'</span><br><span class="muted">'+e.timestamp+'</span></div>').join('') : '<p class="muted">No events yet.</p>';
    }
    function renderApproval(a) {
      return '<div class="card"><b>'+a.server+'.'+a.tool+'</b><br><span class="muted">Risk '+a.risk.level+' '+a.risk.score+'/100</span><pre>'+JSON.stringify(a.args, null, 2)+'</pre><div class="row"><button class="primary" onclick="decide(\\''+a.id+'\\', \\'allow\\')">Allow once</button><button onclick="decide(\\''+a.id+'\\', \\'deny\\')">Deny</button></div></div>';
    }
    async function saveSettings() {
      await fetch('/api/settings', { method: 'POST', body: JSON.stringify({ enabled: document.getElementById('toggle').textContent.includes('On'), mode: document.getElementById('mode').value, approval: document.getElementById('approval').value }), headers: { 'content-type': 'application/json' } });
      await load();
    }
    document.getElementById('toggle').onclick = () => { document.getElementById('toggle').textContent = document.getElementById('toggle').textContent.includes('On') ? 'AgentWall Off' : 'AgentWall On'; };
    async function savePolicy() { await fetch('/api/policy', { method: 'POST', body: JSON.stringify({ policy: document.getElementById('policy').value }), headers: { 'content-type': 'application/json' } }); await load(); }
    async function decide(id, decision) { await fetch('/api/approvals/'+id+'/'+decision, { method: 'POST' }); await load(); }
    load(); setInterval(load, 1500);
  </script>
</body>
</html>`;
}
