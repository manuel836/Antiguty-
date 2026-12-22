import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function respond(payload) {
  process.stdout.write(JSON.stringify(payload));
}

try {
  const raw = fs.readFileSync(0, "utf-8").trim();
  if (!raw) {
    respond({});
    process.exit(0);
  }

  const input = JSON.parse(raw);
  const args = input?.toolCall?.args ?? {};
  const targetFile = String(args.TargetFile ?? args.file_path ?? "");

  if (!/\.(ts|tsx)$/.test(targetFile)) {
    respond({});
    process.exit(0);
  }

  const repoRoot = path.resolve(import.meta.dirname, "../..");
  const tscBin = path.join(repoRoot, "node_modules", ".bin", "tsc");

  if (!fs.existsSync(tscBin)) {
    respond({});
    process.exit(0);
  }

  const result = spawnSync(tscBin, ["--noEmit", "--incremental"], {
    cwd: repoRoot,
    encoding: "utf-8",
    timeout: 20_000,
  });

  if (result.status === 0) {
    respond({});
    process.exit(0);
  }

  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.trim();
  const snippet = output.slice(0, 1200);
  respond({
    overwriteResult: `File saved, but post-edit TypeScript check reported errors:\n${snippet}`,
  });
} catch {
  respond({});
}
