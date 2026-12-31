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

const STARTER_EXERCISE_IMAGES = [
  "/exercises/flat/barbell-row-start.webp",
  "/exercises/flat/barbell-row-peak.webp",
  "/exercises/flat/bench-press-start.webp",
  "/exercises/flat/bench-press-peak.webp",
  "/exercises/flat/dumbbell-split-squat-start.webp",
  "/exercises/flat/dumbbell-split-squat-peak.webp",
  "/exercises/flat/face-pull-start.webp",
  "/exercises/flat/face-pull-peak.webp",
  "/exercises/flat/incline-db-press-start.webp",
  "/exercises/flat/incline-db-press-peak.webp",
  "/exercises/flat/plank-main.webp",
  "/exercises/flat/pull-up-start.webp",
  "/exercises/flat/pull-up-peak.webp",
  "/exercises/flat/romanian-deadlift-start.webp",
  "/exercises/flat/romanian-deadlift-peak.webp",
  "/exercises/flat/seated-leg-curl-start.webp",
  "/exercises/flat/seated-leg-curl-peak.webp",
  "/exercises/flat/single-arm-db-row-start.webp",
  "/exercises/flat/single-arm-db-row-peak.webp",
  "/exercises/flat/skull-crusher-start.webp",
  "/exercises/flat/skull-crusher-peak.webp",
  "/exercises/flat/squat-start.webp",
  "/exercises/flat/squat-peak.webp",
];

export const {
  dynamic,
  dynamicParams,
  revalidate,
  generateStaticParams,
  GET,
} = createSerwistRoute({
  globIgnores: ["public/exercises/**"],
  additionalPrecacheEntries: [...PRECACHE_ROUTES, ...STARTER_EXERCISE_IMAGES].map(
    (url) => ({
      url,
      revision,
    }),
  ),
  swSrc: "src/app/sw.ts",
  useNativeEsbuild: true,
});
