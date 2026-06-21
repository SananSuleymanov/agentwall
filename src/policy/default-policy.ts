export const DEFAULT_POLICY = `version: 1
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
`;

export const PARANOID_POLICY = `version: 1
profile: paranoid

default: ask
`;

export const CI_POLICY = `version: 1
profile: ci

default: deny
`;

export function policyForProfile(profile: string): string | undefined {
  if (profile === "solo-dev" || profile === "open-source-maintainer" || profile === "team") return DEFAULT_POLICY;
  if (profile === "paranoid") return PARANOID_POLICY;
  if (profile === "ci") return CI_POLICY;
  return undefined;
}
