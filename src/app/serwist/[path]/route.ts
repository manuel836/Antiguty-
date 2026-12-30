import { spawnSync } from "node:child_process";
import { createSerwistRoute } from "@serwist/turbopack";

const gitHead = spawnSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf-8",
});

const revision =
  gitHead.status === 0 && gitHead.stdout.trim().length > 0
    ? gitHead.stdout.trim()
    : "slice-1-init";

const PRECACHE_ROUTES = [
  "/",
  "/calculators",
  "/privacy",
  "/terms",
  "/design",
  "/~offline",
  "/app",
  "/app/workout",
  "/app/programs",
  "/app/analytics",
  "/app/muscles",
  "/app/nutrition",
  "/app/coaching",
  "/app/limitations",
  "/app/exercises",
  "/app/history",
  "/app/settings",
];

export const {
  dynamic,
  dynamicParams,
  revalidate,
  generateStaticParams,
  GET,
} = createSerwistRoute({
  additionalPrecacheEntries: PRECACHE_ROUTES.map((url) => ({
    url,
    revision,
  })),
  swSrc: "src/app/sw.ts",
  useNativeEsbuild: true,
});
