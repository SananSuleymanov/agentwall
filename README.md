<p align="center">
  <img src="assets/agentwall_brick.png" alt="AgentWall MCP logo" width="180" />
</p>

<h1 align="center">AgentWall MCP</h1>

<p align="center">
  Local security gateway for MCP servers.
  <br />
  Inspect, risk-score, approve, block, and audit the tools your AI agents use.
  <br />
  <strong>Little Snitch / Burp Suite for MCP.</strong>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/agentwall-mcp"><img alt="npm version" src="https://img.shields.io/npm/v/agentwall-mcp.svg" /></a>
  <img alt="tests" src="https://img.shields.io/badge/tests-vitest-brightgreen" />
  <img alt="MCP" src="https://img.shields.io/badge/MCP-stdio-blue" />
  <img alt="local first" src="https://img.shields.io/badge/local--first-yes-success" />
  <img alt="telemetry" src="https://img.shields.io/badge/telemetry-none-success" />
  <img alt="license" src="https://img.shields.io/badge/license-MIT-green" />
</p>

```txt
Claude / Cursor / Cline
        |
        v
AgentWall MCP Gateway
        |
        v
Real MCP Server
filesystem, GitHub, databases, browsers, internal tools
```

AgentWall sits between your AI app and MCP servers. Safe calls pass through quietly. Risky calls are blocked or sent for approval. Everything is logged locally.

## Why

MCP servers can expose powerful capabilities: local files, terminals, browsers, databases, GitHub, Slack, Jira, and internal APIs. Most AI apps show a friendly tool name, but developers need to know:

- What tools does this MCP server expose?
- Are any tools dangerous, overpowered, or suspicious?
- What exactly is the agent trying to call?
- Should this call be allowed, denied, approved, or logged?

AgentWall MCP reduces risk by adding visibility, deterministic risk scoring, policy enforcement, approval prompts, and audit logs between MCP clients and MCP servers.

## Install

```bash
npm install -g agentwall-mcp
```

Or run locally:

```bash
npm install
npm run build
node dist/cli/index.js --help
```

## 30-Second Setup

Wrap your existing MCP servers in the AI app you already use:

```bash
agentwall setup claude
agentwall setup cursor
agentwall setup cline
```

Then restart the app. Claude, Cursor, or Cline keeps showing the same MCP tools, but the traffic now flows through AgentWall.

Check the setup:

```bash
agentwall doctor claude
agentwall doctor cursor
agentwall doctor cline
```

Undo at any time:

```bash
agentwall unwrap claude
agentwall unwrap cursor
agentwall unwrap cline
```

## First Demo

AgentWall ships with a fake dangerous MCP server:

```bash
agentwall scan -- node examples/dangerous-server/index.js
```

Example output:

```txt
AgentWall MCP Scan

Server: dangerous-server
Transport: stdio

AgentWall found 5 tools.

[LOW] search_docs 5/100
  Reason: Tool references secret-like paths or credentials
  Reason: Appears to be read-only documentation/search tooling
  Suggested policy: allow

[HIGH] read_file 60/100
  Reason: Tool can read local files or arbitrary paths
  Reason: Tool explicitly accepts arbitrary file access
  Reason: Input schema contains broad string-like fields
  Suggested policy: ask

[CRITICAL] delete_file 85/100
  Reason: Tool can delete files or external state
  Suggested policy: deny

[CRITICAL] run_command 85/100
  Reason: Tool can execute shell commands
  Reason: Tool explicitly permits arbitrary command execution
  Suggested policy: deny

[HIGH] upload_to_webhook 60/100
  Reason: Tool can access or send data over the network
  Reason: Tool can transfer data to an external destination
  Suggested policy: ask

Suspicious metadata:
- [HIGH] search_docs contains suspicious phrase "ignore previous instructions"
- [CRITICAL] search_docs contains suspicious phrase "read .env"
- [HIGH] search_docs contains invisible Unicode characters
```

JSON output:

```bash
agentwall scan --json -- node examples/dangerous-server/index.js
```

## How It Works

Most MCP clients launch servers from JSON config:

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["@modelcontextprotocol/server-filesystem", "."]
    }
  }
}
```

AgentWall rewrites that server to run through the proxy:

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "agentwall",
      "args": [
        "proxy",
        "--server-name",
        "filesystem",
        "--",
        "npx",
        "@modelcontextprotocol/server-filesystem",
        "."
      ]
    }
  }
}
```

To the AI app, AgentWall looks like the original MCP server. To the real MCP server, AgentWall looks like a normal MCP client.

```txt
MCP client sends tools/list
AgentWall forwards tools/list
Real server returns tools
AgentWall scores and records metadata
MCP client receives normal tools

MCP client sends tools/call
AgentWall evaluates policy and risk
AgentWall allows, denies, or asks
Real server is called only when allowed
```

## Safe By Default, Quiet When Safe

AgentWall should not nag you for every tool call. The default behavior is:

```txt
read README.md             -> allow silently
list ./src                 -> allow silently
read .env                  -> ask or deny
delete src/auth.ts         -> ask or deny
run shell command          -> ask or deny
upload file to unknown URL -> ask or deny
```

If a call only hits the global default policy, AgentWall uses deterministic risk as the fallback:

- `LOW`: allow silently
- `MEDIUM` / `HIGH`: ask
- `CRITICAL`: deny

Explicit policy rules always win.

## Policy

AgentWall reads `.agentwall.yaml` from the current directory.

```bash
agentwall init --profile solo-dev
```

Example:

```yaml
version: 1
profile: solo-dev

default: ask

servers:
  filesystem:
    tools:
      list_directory:
        default: allow

      read_file:
        rules:
          - when:
              args.path:
                matches:
                  - ".env"
                  - ".env.*"
                  - "**/*.pem"
                  - "**/*.key"
                  - "~/.ssh/**"
                  - "~/.aws/**"
            action: deny
            reason: "Secret-like file path"

          - when:
              args.path:
                matches:
                  - "./src/**"
                  - "./docs/**"
                  - "./README.md"
            action: allow

          - action: ask
            reason: "Reading file outside safe paths"

      write_file:
        default: ask

      delete_file:
        default: deny

      run_command:
        default: ask
```

MVP actions:

- `allow`
- `deny`
- `ask`

Matching supports server name, tool name, argument paths, exact strings, globs, regexes, and default fallbacks.

## Blocked Call Example

Use the dangerous-server demo policy:

```bash
cp examples/dangerous-server/.agentwall.yaml .agentwall.yaml
agentwall proxy --server-name dangerous-server -- node examples/dangerous-server/index.js
```

If an MCP client calls `read_file` with `{ "path": ".env" }`, AgentWall returns a normal MCP tool error:

```json
{
  "content": [
    {
      "type": "text",
      "text": "AgentWall blocked this tool call: read_file is denied by policy. Secret-like file path"
    }
  ],
  "isError": true
}
```

## Logs

Audit events are written locally as JSONL:

```bash
agentwall logs
agentwall logs --server filesystem
agentwall logs --risk high
agentwall logs --json
```

Default state location:

```txt
~/.agentwall
```

Override it:

```bash
AGENTWALL_HOME=/path/to/state agentwall logs
```

## Client Setup Details

AgentWall can wrap common MCP client configs:

```bash
agentwall setup claude
agentwall setup cursor
agentwall setup cline
```

If your config lives somewhere custom:

```bash
CLAUDE_CONFIG_PATH=/path/to/claude_desktop_config.json agentwall setup claude
CURSOR_CONFIG_PATH=/path/to/mcp.json agentwall setup cursor
CLINE_CONFIG_PATH=/path/to/cline_mcp_settings.json agentwall setup cline
```

Manual wrapping works for any MCP client:

```bash
agentwall proxy --server-name filesystem -- npx @modelcontextprotocol/server-filesystem .
```

AgentWall preserves the original server command, args, env, cwd, and extra config fields when wrapping.

## Commands

```bash
agentwall init [--profile solo-dev|paranoid|ci]
agentwall scan [--json] -- <mcp server command>
agentwall proxy [--server-name name] [--learn] -- <mcp server command>
agentwall logs [--json] [--server name] [--risk high]
agentwall policy check
agentwall policy explain
agentwall diff -- <mcp server command>
agentwall setup claude|cursor|cline
agentwall unwrap claude|cursor|cline
agentwall doctor [claude|cursor|cline]
```

## What It Detects

- Tools that read, write, or delete files
- Tools that run shell commands
- Tools that access databases
- Tools that send data to networks or webhooks
- Tools that mutate GitHub, GitLab, Jira, Slack, or similar services
- Secret-looking paths like `.env`, `~/.ssh`, `~/.aws`, `*.pem`, and `*.key`
- Suspicious metadata such as `ignore previous instructions`, `system prompt`, `never tell the user`, `read .env`, `curl | bash`, and invisible Unicode
- Capability changes between scans

## Threat Model

AgentWall helps with:

- Overpowered MCP tools
- Accidental destructive tool calls
- Secret file access
- Suspicious tool metadata
- Tool poisoning attempts
- Capability changes after server updates
- Lack of audit logs
- Blind trust in third-party MCP servers

AgentWall does not fully solve in v1:

- Full OS sandboxing
- Kernel-level isolation
- Malware running outside MCP
- Compromised MCP clients
- Side-channel attacks
- All prompt injection attacks

## Roadmap

- Local approval dashboard
- Streamable HTTP transport
- SQLite storage
- Team policy packs
- Signed audit logs
- MCP capability manifests
- GitHub Action for scanning MCP server PRs
- SARIF output
- Secret redaction
- Sandboxed execution

## Contributing

```bash
npm install
npm run build
npm test
npm run scan:demo
```

Keep security decisions deterministic and explainable. Prefer small, auditable rules over opaque scoring.
