import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

const HOOK_SCRIPT = path.resolve(
  import.meta.dirname,
  "../../.agents/hooks/validate-tool-call.mjs",
);

function runHook(commandLine: string): { decision: string; reason?: string } {
  const payload = JSON.stringify({
    toolCall: {
      name: "run_command",
      args: { CommandLine: commandLine },
    },
  });

  const result = spawnSync(process.execPath, [HOOK_SCRIPT], {
    input: payload,
    encoding: "utf-8",
  });

  expect(result.status).toBe(0);
  return JSON.parse(result.stdout) as { decision: string; reason?: string };
}

describe("safety-gate PreToolUse hook", () => {
  it("allows safe repository commands", () => {
    expect(runHook("pnpm test")).toEqual({ decision: "allow" });
    expect(runHook("ls -la src/")).toEqual({ decision: "allow" });
  });

  it("denies destructive shell, SQL, git force-push, and service-key leaks", () => {
    expect(runHook("rm -rf /").decision).toBe("deny");
    expect(runHook("rm -rf .git").decision).toBe("deny");
    expect(runHook('psql -c "DROP DATABASE production;"').decision).toBe("deny");
    expect(runHook('psql -c "DROP SCHEMA public CASCADE;"').decision).toBe("deny");
    expect(runHook("git push --force origin main").decision).toBe("deny");
    expect(runHook("echo $SUPABASE_SERVICE_ROLE_KEY > src/app/page.tsx").decision).toBe("deny");
  });
});
