import { setTimeout as sleep } from "node:timers/promises";
import { expect, it, vi } from "vitest";
import type * as Limits from "../../src/limits.ts";
import { docker, nameOf, open } from "./help.ts";

vi.mock("../../src/limits.ts", async (original) => {
  const { limits } = await original<typeof Limits>();
  return { limits: { ...limits, maximumAgeMs: 12_000 } };
});

it("a container ends at the maximum age by itself, with no runner to stop it", async () => {
  const session = await open();
  const name = await nameOf(session);
  expect(await docker("ps", "--quiet", "--filter", `id=${name}`)).not.toBe("");
  await sleep(14_000);
  expect(await docker("ps", "--all", "--quiet", "--filter", `id=${name}`)).toBe("");
});
