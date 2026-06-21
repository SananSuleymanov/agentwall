import { describe, expect, it } from "vitest";
import { scoreTool } from "../src/risk/score-tool.js";

describe("scoreTool", () => {
  it("marks command execution as critical", () => {
    const risk = scoreTool({
      name: "run_command",
      description: "Run any command",
      inputSchema: { type: "object", properties: { command: { type: "string" } } }
    });
    expect(risk.level).toBe("CRITICAL");
  });
});
