import { describe, expect, it } from "vitest";
import { isAgentWallWrapped, unwrapServer, wrapServer } from "../src/setup/client-config.js";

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
});
