import fs from "node:fs";

const BLOCKED_PATTERNS = [
  {
    pattern: /\brm\s+-[a-zA-Z]*r[a-zA-Z]*f?\s+(\/(\s|$|\*)|~(\/|\s|$)|\.git(\/|\s|$))/,
    reason: "Blocked destructive recursive deletion targeting root, home, or .git.",
  },
  {
    pattern: /\brm\s+-[a-zA-Z]*f[a-zA-Z]*r\s+(\/(\s|$|\*)|~(\/|\s|$)|\.git(\/|\s|$))/,
    reason: "Blocked destructive recursive deletion targeting root, home, or .git.",
  },
  {
    pattern: /\bDROP\s+(DATABASE|SCHEMA\s+public)\b/i,
    reason: "Blocked destructive SQL command (DROP DATABASE / DROP SCHEMA public).",
  },
  {
    pattern: /\bgit\s+push\b.*(--force|-f)(\s|$).*\b(main|master)\b/i,
    reason: "Blocked force push targeting main/master.",
  },
  {
    pattern: /\bgit\s+push\b.*\b(main|master)\b.*(--force|-f)(\s|$)/i,
    reason: "Blocked force push targeting main/master.",
  },
  {
    pattern: /SUPABASE_SERVICE_ROLE_KEY[\s\S]*(NEXT_PUBLIC_|src\/app)/i,
    reason: "Blocked exposure of SUPABASE_SERVICE_ROLE_KEY in client code or NEXT_PUBLIC_.",
  },
  {
    pattern: /(NEXT_PUBLIC_|src\/app)[\s\S]*SUPABASE_SERVICE_ROLE_KEY/i,
    reason: "Blocked exposure of SUPABASE_SERVICE_ROLE_KEY in client code or NEXT_PUBLIC_.",
  },
];

function respond(payload) {
  process.stdout.write(JSON.stringify(payload));
}

try {
  const raw = fs.readFileSync(0, "utf-8").trim();
  if (!raw) {
    respond({ decision: "allow" });
    process.exit(0);
  }

  const input = JSON.parse(raw);
  const args = input?.toolCall?.args ?? {};
  const command = String(args.CommandLine ?? args.command ?? "");

  for (const rule of BLOCKED_PATTERNS) {
    if (rule.pattern.test(command)) {
      respond({ decision: "deny", reason: rule.reason });
      process.exit(0);
    }
  }

  respond({ decision: "allow" });
} catch {
  respond({ decision: "allow" });
}
