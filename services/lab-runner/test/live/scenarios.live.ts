import { afterAll, beforeAll, expect, it } from "vitest";
import { playAll } from "../../src/play.ts";
import type { Session } from "../../src/session.ts";
import { open, scenarios } from "./help.ts";

let session: Session;
beforeAll(async () => {
  session = await open();
});
afterAll(() => session.close());

it.each(scenarios)("$id answers as it is written", async (scenario) => {
  await session.reset(scenario);
  expect((await playAll(session, scenario)).problems).toEqual([]);
});
