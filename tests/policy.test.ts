import { describe, expect, it } from "vitest";
import { parseSimplePolicy } from "../src/policy/load-policy.js";
import { evaluatePolicy } from "../src/policy/evaluate-policy.js";

describe("policy", () => {
  it("denies matching secret paths", () => {
    const policy = parseSimplePolicy(`
version: 1
default: ask
servers:
  filesystem:
    tools:
      read_file:
        rules:
          - when:
              args.path:
                matches:
                  - ".env"
            action: deny
            reason: "Secret"
`);
    expect(evaluatePolicy(policy, "filesystem", "read_file", { path: ".env" }).action).toBe("deny");
  });
});
