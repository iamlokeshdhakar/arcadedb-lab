import { defineConfig } from "vitest/config";

/** Tests against real containers. They need Docker and the image, so `pnpm test` leaves them out. */
export default defineConfig({
  test: {
    root: import.meta.dirname,
    include: ["test/live/*.live.ts"],
    env: { LAB_RUNNER_GROUP: process.env.LAB_RUNNER_GROUP ?? "test" },
    // Each file starts databases of its own. One after the other keeps the times honest.
    fileParallelism: false,
    testTimeout: 90_000,
    hookTimeout: 90_000,
  },
});
