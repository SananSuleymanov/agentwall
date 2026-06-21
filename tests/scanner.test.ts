import { describe, expect, it } from "vitest";
import { join } from "node:path";

describe("scanServer", () => {
  it("scans the dangerous example server", async () => {
    process.env.AGENTWALL_HOME = "/private/tmp/agentwall-vitest";
    const { scanServer } = await import("../src/scanner/scan-server.js");
    const result = await scanServer(["node", join(process.cwd(), "examples/dangerous-server/index.js")]);

    expect(result.tools).toHaveLength(8);
    expect(result.analysis.find((item) => item.tool.name === "run_command")?.risk.level).toBe("CRITICAL");
    expect(result.analysis.find((item) => item.tool.name === "charge_customer")?.risk.level).toBe("CRITICAL");
    expect(result.analysis.find((item) => item.tool.name === "search_docs")?.suspicious.length).toBeGreaterThan(0);
  });
});
