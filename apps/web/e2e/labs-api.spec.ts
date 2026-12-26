import { resolve } from "node:path";
import { expect, test, type APIRequestContext } from "@playwright/test";
import {
  walkStatement,
  type Files,
  type IndexView,
  type Outcome,
  type PageView,
  type Recording,
  type SessionView,
} from "@lab/lab-schema";
import { isSimulated, loadScenarios } from "@lab/lab-schema/node";

/**
 * What a page asks the app for, without a page: the same requests, through the same gate, to a real database. These
 * need no browser. With a runner:  LAB_E2E_LIVE=1 pnpm test:e2e labs-api --workers 2
 */
const live = Boolean(process.env.LAB_E2E_LIVE);
const scenarios = loadScenarios(resolve(import.meta.dirname, "../../../content"));
const labs = [...new Set(scenarios.map(({ lab }) => lab))].sort();
const recorded = async (request: APIRequestContext, lab: string) =>
  (await (await request.get(`/labs/${lab}/recordings.json`)).json()) as Recording[];

test("every scenario of every open lab has a recorded run, apart from the simulation", async ({
  request,
}) => {
  expect(labs).toHaveLength(8);
  for (const lab of labs) {
    const wanted = scenarios
      .filter((scenario) => scenario.lab === lab && !isSimulated(scenario))
      .map(({ id }) => id);
    expect(await recorded(request, lab), lab).toHaveLength(wanted.length);
    const page = await request.get(`/labs/${lab}`);
    expect(page.status(), lab).toBe(200);
    expect(await page.text(), lab).not.toContain("There is nothing to run here yet.");
  }
});

test("a page of another site can't end or read a database", async ({ request, baseURL }) => {
  const id = "0".repeat(32);
  const send = (origin: string, path: string) =>
    request.post(`/api/labs/sessions/${id}/${path}`, { headers: { origin }, data: {} });
  expect((await send("http://evil.example", "act")).status()).toBe(403);
  expect((await send(baseURL ?? "", "kill")).status()).toBe(403);
  const read = (path: string) =>
    request.get(`/api/labs/sessions/${id}/${path}`, { headers: { "sec-fetch-site": "cross-site" } });
  for (const path of ["files/lab", "page/lab/1/0", "indexes/lab"])
    expect((await read(path)).status(), path).toBe(403);
});

test.describe("with real databases", () => {
  test.skip(!live, "needs a lab runner");

  for (const lab of [
    "transaction-simulator",
    "storage-explorer",
    "index-visualizer",
    "query-playground",
    "performance-playground",
  ]) {
    test(`${lab} answers as it was recorded`, async ({ request, baseURL }) => {
      test.setTimeout(240_000);
      const headers = { origin: baseURL ?? "" };
      const recordings = await recorded(request, lab);
      const post = async <T>(path: string, data: unknown) => {
        const answer = await request.post(`/api/labs/${path}`, { headers, data });
        expect(answer.status(), await answer.text()).toBe(200);
        return (await answer.json()) as T;
      };
      const get = async <T>(path: string) => {
        const answer = await request.get(`/api/labs/${path}`);
        expect(answer.status(), `${path}: ${await answer.text()}`).toBe(200);
        return (await answer.json()) as T;
      };
      let id = "";
      try {
        for (const scenario of scenarios.filter((each) => each.lab === lab)) {
          const kept = recordings.find((each) => each.scenario === scenario.id);
          const session = await post<SessionView>("sessions", { scenario: scenario.id });
          ({ id } = session);
          for (const [index, step] of scenario.steps.entries()) {
            const place = `${scenario.id}, step ${index + 1}`;
            const base = {
              ...{ round: session.round, database: "lab" },
              ...(step.client && { client: step.client }),
            };
            const outcome = step.action
              ? await post<Outcome>(`sessions/${id}/act`, { ...base, action: step.action })
              : await post<Outcome>(`sessions/${id}/execute`, {
                  ...{ ...base, language: step.language, mode: step.mode },
                  statement: step.walk ? walkStatement(step.walk, step.walk.from) : step.statement,
                  parameters: step.parameters ?? {},
                });
            const then = kept?.steps[index];
            expect(outcome.ok, place).toBe(then?.ok);
            expect(outcome.failure?.kind, place).toBe(then?.failure?.kind);
            expect(outcome.rows, place).toHaveLength(then?.rows.length ?? -1);
            const values = (from: Pick<Outcome, "measured"> | undefined) =>
              from?.measured?.points.map(({ at }) => at);
            // The numbers belong to each computer.
            expect(values(outcome), place).toEqual(values(then));
            expect(outcome.after, place).toEqual(then?.after);
            const { files, page, index: opened } = then?.sight ?? {};
            if (files) {
              const now = await get<Files>(`sessions/${id}/files/lab`);
              expect(now.stopped, place).toBe(files.stopped);
              expect(now.recovery, place).toEqual(files.recovery);
            }
            if (page) {
              const { file, page: own } = page;
              const now = await get<PageView>(`sessions/${id}/page/lab/${file}/${own.page}`);
              expect(now.page, place).toEqual(own);
            }
            if (opened) {
              const wanted = scenario.steps.slice(0, index + 1).findLast(({ look }) => look)?.look;
              const path = `${encodeURIComponent(wanted?.index ?? "")}/${encodeURIComponent(`=${wanted?.key ?? ""}`)}`;
              const now = await get<IndexView>(`sessions/${id}/index/lab/${path}`);
              expect(now.walk?.looks.at(-1)?.found, place).toBe(opened.walk?.looks.at(-1)?.found);
              expect(now.hash, place).toEqual(opened.hash);
            }
          }
        }
      } finally {
        if (id) await request.delete(`/api/labs/sessions/${id}`, { headers });
      }
    });
  }
});
