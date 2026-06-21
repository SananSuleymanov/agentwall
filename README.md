# AgentWall MCP

Local security gateway for MCP servers.

Inspect, risk-score, approve, block, and audit the tools your AI agents use.

Think Little Snitch / Burp Suite for MCP.

[![npm version](https://img.shields.io/npm/v/agentwall-mcp.svg)](https://www.npmjs.com/package/agentwall-mcp)
![tests](https://img.shields.io/badge/tests-vitest-brightgreen)
![MCP](https://img.shields.io/badge/MCP-stdio-blue)
![local-first](https://img.shields.io/badge/local--first-yes-success)
![no telemetry](https://img.shields.io/badge/telemetry-none-success)
![license](https://img.shields.io/badge/license-MIT-green)

- Scan MCP servers before trusting them
- Detect suspicious tool descriptions and prompt-injection-like metadata
- Block dangerous tool calls
- Ask before risky actions
- Audit every agent-to-tool interaction
- Diff MCP server capabilities after updates
- Local-first, no telemetry

## 30-Second Quickstart

```bash
npm install -g agentwall-mcp
agentwall setup claude
agentwall doctor
```

Restart Claude Desktop. Keep using Claude normally; AgentWall now sits between Claude and each wrapped MCP server.

Cursor and Cline use the same command shape:

```bash
agentwall setup cursor
agentwall setup cline
```

For local development:

```bash
npm install
npm run build
node dist/cli/index.js scan -- node examples/dangerous-server/index.js
```

## Demo Scan

```bash
agentwall scan -- node examples/dangerous-server/index.js
```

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
  Reason: Tool can read local files or arbitrary paths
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

JSON output is available for scripts and CI:

```bash
agentwall scan --json -- node examples/dangerous-server/index.js
```

## Blocked Call Example

Use the dangerous-server demo policy:

```bash
cp examples/dangerous-server/.agentwall.yaml .agentwall.yaml
agentwall proxy -- node examples/dangerous-server/index.js
```

When an MCP client calls `read_file` with `{ "path": ".env" }`, AgentWall returns an MCP-style tool error:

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

Audit events are written locally as JSONL:

```bash
agentwall logs
agentwall logs --server dangerous-server
agentwall logs --risk high
agentwall logs --json
```

By default AgentWall stores state in `~/.agentwall`. Set `AGENTWALL_HOME=/path/to/state` to redirect logs and scan metadata.

## Policy

AgentWall reads `.agentwall.yaml` from the current directory.

```yaml
version: 1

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

The parser supports tool name, server name, exact matches, glob matches, regex matches, and default fallbacks.

## Claude Desktop

The seamless path is:

```bash
agentwall setup claude
```

That command finds Claude Desktop config, backs it up, wraps existing MCP servers through AgentWall, and creates a starter policy if needed.

Before:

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

After:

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

Claude still thinks it is talking to the filesystem server. AgentWall starts the real server behind the scenes, forwards normal MCP messages, risk-scores tool calls, applies policy, and logs everything.

Undo setup with:

```bash
agentwall unwrap claude
```

## Cursor And Cline

AgentWall uses the same wrapping strategy for Cursor and Cline:

```bash
agentwall setup cursor
agentwall setup cline
agentwall doctor cursor
agentwall doctor cline
```

Undo with:

```bash
agentwall unwrap cursor
agentwall unwrap cline
```

If your config lives somewhere custom, pass it with an environment variable:

```bash
CURSOR_CONFIG_PATH=/path/to/mcp.json agentwall setup cursor
CLINE_CONFIG_PATH=/path/to/cline_mcp_settings.json agentwall setup cline
```

Manual wrapping is also supported in any MCP client: point the MCP server command at `agentwall proxy --server-name <name> -- <real server command>`.

## Seamless Daily Use

AgentWall is designed to be silent for safe actions and loud for dangerous ones.

```txt
read README.md             -> allow silently
list ./src                 -> allow silently
read .env                  -> ask or deny
delete src/auth.ts         -> ask or deny
run shell command          -> ask or deny
upload file to unknown URL -> ask or deny
```

If a tool call only hits the global default policy, AgentWall uses deterministic risk as a fallback:

- `LOW` risk: allow silently
- `MEDIUM` / `HIGH` risk: ask
- `CRITICAL` risk: deny

Explicit policy rules always win.

## Why MCP Needs A Gateway

MCP servers can expose filesystem access, terminals, browsers, databases, SaaS APIs, and internal tools. The client often sees a friendly tool name, but developers need to know what the server exposes, whether capabilities changed, and what the agent actually tried to call.

AgentWall MCP reduces risk by adding visibility, approval, policy enforcement, and audit logs between MCP clients and MCP servers.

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

## Commands

```bash
agentwall init
agentwall scan -- npx some-mcp-server
agentwall scan --json -- npx some-mcp-server
agentwall proxy -- npx some-mcp-server
agentwall logs
agentwall policy check
agentwall policy explain
agentwall diff -- npx some-mcp-server
agentwall setup claude|cursor|cline
agentwall unwrap claude|cursor|cline
agentwall doctor [claude|cursor|cline]
```

## Architecture

```txt
AI Agent / MCP Client
Claude Desktop, Cursor, Cline, custom agents
        |
        v
AgentWall MCP Gateway
        |
        v
Real MCP Server
filesystem, GitHub, database, browser, custom tools
```

The MVP supports MCP over stdio and forwards:

- `initialize`
- `notifications/initialized`
- `tools/list`
- `tools/call`

## Roadmap

- Streamable HTTP transport
- Web dashboard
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
