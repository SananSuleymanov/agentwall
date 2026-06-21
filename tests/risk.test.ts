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

  it("scores non-coding agent actions", () => {
    expect(scoreTool({
      name: "send_email",
      description: "Send an email to any recipient",
      inputSchema: { type: "object", properties: { recipient: { type: "string" }, message: { type: "string" } } }
    }).level).toBe("HIGH");

    expect(scoreTool({
      name: "charge_customer",
      description: "Create a Stripe payment charge for a customer account",
      inputSchema: { type: "object", properties: { amount: { type: "number" }, customerId: { type: "string" } } }
    }).level).toBe("CRITICAL");

    expect(scoreTool({
      name: "browser_submit_form",
      description: "Use a browser to submit a checkout form on a web page",
      inputSchema: { type: "object", properties: { url: { type: "string" } } }
    }).level).toBe("CRITICAL");
  });
});
