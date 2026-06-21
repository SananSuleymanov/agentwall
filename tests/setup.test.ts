import { describe, expect, it } from "vitest";
import { clientDisplayName, isAgentWallWrapped, unwrapServer, wrapServer } from "../src/setup/client-config.js";

describe("Claude config wrapping", () => {
  it("wraps and unwraps MCP server commands", () => {
    const original = {
      command: "npx",
      args: ["@modelcontextprotocol/server-filesystem", "."],
      env: { EXAMPLE: "1" }
    };
    const wrapped = wrapServer("filesystem", original);

    expect(isAgentWallWrapped(wrapped)).toBe(true);
    expect(wrapped.args).toEqual(["proxy", "--server-name", "filesystem", "--", "npx", "@modelcontextprotocol/server-filesystem", "."]);
    expect(unwrapServer(wrapped)).toEqual(original);
  });

  it("supports custom MCP client configs", () => {
    expect(clientDisplayName("custom")).toBe("Custom MCP client");
  });
});
