import { resolve } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Recording, Scenario } from "@lab/lab-schema";
import { loadCompared, loadRecordings, loadScenarios } from "@lab/lab-schema/node";
import { Client } from "@/features/labs/cluster/Client";
import { ClusterLab } from "@/features/labs/cluster/ClusterLab";
import { rules } from "@/features/labs/cluster/rules";
import { tell, upTo } from "@/features/labs/cluster/useCluster";
import type * as Bench from "@/features/labs/frame/useWorkbench";
import type { LabProps, Workbench } from "@/features/labs/frame/useWorkbench";
import { IndexLab } from "@/features/labs/indexes/IndexLab";
import { PerformanceLab } from "@/features/labs/performance/PerformanceLab";
import { QueryLab } from "@/features/labs/query/QueryLab";
import { StorageLab } from "@/features/labs/storage/StorageLab";
import { TransactionLab } from "@/features/labs/transactions/TransactionLab";

/**
 * Renders each lab as a reader without Docker sees it, step by step, from the recorded runs. The browser tests go
 * through the same pages by hand. Here every scenario and step has its turn.
 */
const content = resolve(import.meta.dirname, "../../../content");
const scenarios = loadScenarios(content);
const recordings = loadRecordings(content, scenarios);

let now: Workbench;
vi.mock("@/features/labs/frame/useWorkbench", async (original) => ({
  ...(await original<typeof Bench>()),
  useWorkbench: () => now,
}));

const labs: Record<string, (props: LabProps) => ReactNode> = {
  "index-visualizer": IndexLab,
  "performance-playground": PerformanceLab,
  "query-playground": QueryLab,
  "storage-explorer": StorageLab,
  "transaction-simulator": TransactionLab,
};

async function benchAt(scenario: Scenario, recording: Recording, at: number): Promise<Workbench> {
  const { draftOf } = await import("@/features/labs/frame/useWorkbench");
  const { version, recordedOn } = recording;
  const step = scenario.steps[Math.max(at, 0)];
  const kept = recording.steps[at];
  if (!step) throw new Error("There is no step");
  const nothing = () => undefined;
  return {
    state: {
      ...{ scenario, session: undefined, other: undefined, met: false, available: false },
      ...{
        reason: "The lab runner isn’t running.",
        full: false,
        problem: null,
        busy: null,
        recording,
        change: 0,
      },
      ...{ load: nothing, run: nothing, end: nothing, act: nothing, fail: nothing, look: nothing },
    },
    ...{ version, scenarios: [scenario], scenario, position: Math.max(at, 0), step },
    ...{ open: nothing, choose: nothing, reset: nothing, run: nothing, setDraft: nothing },
    draft: draftOf(step),
    parametersFine: true,
    answer: kept
      ? {
          outcome: { ...kept, milliseconds: 0 },
          draft: draftOf(step),
          database: "lab",
          recordedOn,
          step: at,
        }
      : null,
    ...{
      recorded: true,
      runs: recording.steps.slice(0, at + 1),
      done: [],
      guess: undefined,
      setGuess: nothing,
    },
    ...{ database: "lab", setDatabase: nothing },
  } as unknown as Workbench;
}

const text = (html: string) =>
  html
    .replace(/<style[^>]*>.*?<\/style>/gs, "")
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<")
    .replaceAll("&amp;", "&")
    .replace(/\s+/g, " ");

let errors: unknown[][] = [];
beforeEach(() => {
  errors = [];
  vi.spyOn(console, "error").mockImplementation((...given) => void errors.push(given));
});

async function render(scenario: Scenario, recording: Recording, at: number) {
  now = await benchAt(scenario, recording, at);
  const Lab = labs[scenario.lab];
  if (!Lab) throw new Error("There is no lab");
  const props = { lab: scenario.lab, scenarios: [scenario], lessons: {}, version: recording.version };
  const html = renderToStaticMarkup(createElement(Lab, props));
  return { html, text: text(html) };
}

const cases = recordings
  .filter(({ scenario }) => (scenarios.find(({ id }) => id === scenario)?.lab ?? "") in labs)
  .map((recording) => [recording.scenario, recording] as const);

describe("recorded runs, step by step", () => {
  it.each(cases)("%s", async (_, recording) => {
    const scenario = scenarios.find(({ id }) => id === recording.scenario);
    if (!scenario) throw new Error("There is no scenario");
    for (let at = -1; at < scenario.steps.length; at++) {
      const step = scenario.steps[at];
      const kept = recording.steps[at];
      const page = await render(scenario, recording, at);
      const place = `step ${at + 1}`;
      expect(page.text, place).toContain(`Recorded run, ArcadeDB ${recording.version}`);
      // Nothing may show through that a reader can't use.
      expect(page.text, place).not.toMatch(/undefined|\[object|NaN|\bnull\b(?!\s*[,}\]])/);
      // Each id once, and a name for every button.
      const ids = [...page.html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
      expect(new Set(ids).size, place).toBe(ids.length);
      for (const [, inside] of page.html.matchAll(/<button[^>]*>(.*?)<\/button>/gs))
        expect(text(inside ?? "").trim(), place).not.toBe("");
      if (kept?.failure)
        expect(page.text, place).toContain(kept.failure.message.replace(/\s+/g, " ").slice(0, 60));
      if (scenario.board && kept?.after)
        for (const row of kept.after.stored)
          expect(page.text, place).toContain(`${scenario.board.value} ${String(row[scenario.board.value])}`);
      for (const point of kept?.measured?.points ?? []) {
        expect(page.text, place).toContain("on another computer, so yours will give other numbers");
        expect(page.text, place).toContain(point.answers.toLocaleString("en-US"));
        expect(page.text, place).toContain(point.perSecond.toLocaleString("en-US"));
      }
      if (kept?.sight?.files)
        for (const { name } of kept.sight.files.files) expect(page.text, place).toContain(name);
      if (step && kept?.sight?.index) {
        const opened = scenario.steps.slice(0, at + 1).findLast(({ look }) => look)?.look;
        expect(page.html, place).toContain(`aria-label="Index ${opened?.index}"`);
        expect(page.text, place).toContain(kept.sight.index.walk ? "and it is there" : "");
      }
    }
    expect(errors).toEqual([]);
  });
});

const at = async (id: string, step: number) => {
  const scenario = scenarios.find((each) => each.id === id);
  const recording = recordings.find((each) => each.scenario === id);
  if (!scenario || !recording) throw new Error(`There is no ${id}`);
  return (await render(scenario, recording, step)).text;
};

describe("what a reader sees", () => {
  it("both copies, and why a commit was accepted or refused", async () => {
    expect(await at("nobody-on-call", 6)).toContain("Its own copy. What is stored has changed since.");
    expect(await at("nobody-on-call", 7)).toContain("Somebody else had changed another record meanwhile.");
    expect(await at("the-update-that-got-lost", 9)).toContain("Somebody else had changed the same record");
  });

  it("only what is real, once the drawing can't follow", async () => {
    expect(await at("an-error-in-the-middle", 3)).toContain("The copies are not drawn here");
    expect(await at("an-error-in-the-middle", 3)).toContain("Ended by ArcadeDB");
  });

  it("real values and no drawing after a statement of the learner's own", async () => {
    const scenario = scenarios.find(({ id }) => id === "nobody-sees-it-yet");
    const recording = recordings.find(({ scenario }) => scenario === "nobody-sees-it-yet");
    if (!scenario || !recording) throw new Error("There is no scenario");
    const bench = await benchAt(scenario, recording, 0);
    const stored = [{ name: "Mug", price: 3 }];
    const own = { ...bench.draft, action: null, client: "B", statement: "UPDATE Item SET price = 3" };
    const run = { step: null, ok: true, draft: own, after: { stored, open: [] } };
    const live = (runs: unknown[], session = {}) =>
      ({
        ...{ ...bench, recorded: false, answer: null, runs },
        state: { ...bench.state, available: true, session: { stopped: false, idleUntil: "", ...session } },
      }) as unknown as Workbench;
    const show = (given: Workbench) => {
      now = given;
      const props = { lab: scenario.lab, scenarios: [scenario], lessons: {}, version: recording.version };
      return text(renderToStaticMarkup(createElement(TransactionLab, props)));
    };
    const changed = show(live([run]));
    expect(changed).toContain("price 3");
    expect(changed).toContain("Client B did the last step");
    expect(changed).toContain("The copies are not drawn here");
    expect(show(live([]))).toContain("price 10");
    expect(show(live([], { stopped: true }))).toContain("You ended the process.");
  });

  it("the records of a page with their values, and a free place", async () => {
    expect(await at("from-an-id-to-its-place", 0)).toMatch(/#1:1 title: Bread body: The dark one/);
    expect(await at("from-an-id-to-its-place", 2)).toContain("#1:1 Free. A new record can take this place.");
  });

  it("what the server wrote after a crash", async () => {
    expect(await at("the-process-dies", 4)).toContain("Recovery of database 'lab' completed");
  });

  it("which files a step added", async () => {
    expect(await at("where-a-record-lives", 1)).toMatch(/Note_0\.1\.65536\.v0\.bucket new/);
    expect(await at("where-a-record-lives", 4)).toMatch(/Person_0_in_edges\S+ new/);
  });

  it("where the simulation begins, and that a power failure is not a killed process", async () => {
    const page = await at("the-process-dies", 0);
    expect(page).toContain("Simulation No database takes part here. The lab can’t cut your power.");
    expect(page).toContain("The process is killed");
    expect(page).toContain("The change is there after the next start.");
    expect(page).toContain("The change may be gone, and the client was told that it is stored.");
  });

  it("the way to a key in both kinds of index", async () => {
    expect(await at("two-ways-to-keep-keys", 0)).toContain("1 page opened, and it is there");
    expect(await at("two-ways-to-keep-keys", 1)).toContain("straight to one bucket, and it is there");
  });

  it("a plan as steps in plain words", async () => {
    const page = await at("from-step-to-step", 0);
    expect(page).toContain("What it did, from top to bottom Reads every Member and keeps what fits");
    expect(page).toContain("Sorts");
  });
});

describe("the Performance Playground", () => {
  it("puts both measurements of a scenario side by side, each with its unit", async () => {
    expect(await at("does-an-index-pay", 0)).not.toContain("With an index 0");
    const page = await at("does-an-index-pay", 1);
    expect(page).toContain("Half of the answers came within");
    expect(page).toMatch(/100,000 books Without an index \d+(\.\d+)? ms With an index \d+(\.\d+)? ms/);
    expect(page).toContain("SELECT FROM Book_100000 WHERE isbn = :isbn");
    expect(page).toContain("the numbers say nothing about disks");
  });

  it("shows what runs out first", async () => {
    const page = await at("more-clients", 0);
    expect(page).toContain("Answers per second");
    expect(page).toMatch(/Processors in use, of 2 1 client \d\.\d/);
  });

  it("lets a learner measure a value of their own, only with a database", async () => {
    const scenario = scenarios.find(({ id }) => id === "more-clients");
    const recording = recordings.find((each) => each.scenario === "more-clients");
    if (!scenario || !recording) throw new Error("There is no scenario");
    const bench = await benchAt(scenario, recording, 0);
    const show = () => {
      const props = { lab: scenario.lab, scenarios: [scenario], lessons: {}, version: recording.version };
      return text(renderToStaticMarkup(createElement(PerformanceLab, props)));
    };
    now = bench;
    expect(show()).not.toContain("a number of your own");
    const state = { ...bench.state, available: true, session: { stopped: false, idleUntil: "" } };
    now = { ...bench, recorded: false, state } as unknown as Workbench;
    expect(show()).toContain("A whole number from 1 to 16.");
    expect(show()).toContain("Measured on your computer.");
  });
});

describe("the Cluster Simulator", () => {
  const own = scenarios.filter(({ lab }) => lab === "cluster-simulator");
  const compared = loadCompared(content, own);
  const commits = { code: "c0de", docs: "d0c5" };
  const show = (id: string, given = compared) => {
    const props = { lab: "cluster-simulator", scenarios: own, lessons: {}, version: "26.12.1", first: id };
    return renderToStaticMarkup(createElement(ClusterLab, { ...props, compared: given, commits }));
  };

  it.each(own.map(({ id }) => id))("%s opens with its servers and its rules", (id) => {
    const html = show(id);
    const page = text(html);
    expect(page).toContain(
      "Simulation No server runs here. Three real servers with ArcadeDB 26.12.1 gave the same",
    );
    for (const name of ["A", "B", "C"]) expect(page).toContain(`Server ${name}`);
    expect(html.match(/github\.com\/ArcadeData/g)).toHaveLength(rules.length);
    expect(page).not.toMatch(/undefined|\[object|NaN|null/);
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(([, found]) => found);
    expect(new Set(ids).size).toBe(ids.length);
    expect(errors).toEqual([]);
  });

  it("says so when nobody compared a scenario", () => {
    expect(text(show("two-of-three", []))).toContain("This scenario was not compared with real servers.");
  });

  it("tells the client what each answer means, and what real servers said", () => {
    const said = (id: string, step: number) => {
      const scenario = own.find((each) => each.id === id);
      const event = scenario?.steps[step]?.cluster;
      if (!scenario || !event) throw new Error(`There is no ${id}`);
      const { cluster, reply } = tell(scenario.quorum ?? "majority", upTo(scenario, step));
      const real = compared.find((each) => each.scenario === id)?.answers[step] ?? null;
      return text(renderToStaticMarkup(createElement(Client, { event, reply, cluster, real })));
    };
    expect(said("two-of-three", 2)).toContain("200, stored");
    expect(said("two-of-three", 4)).toMatch(/504, nobody knows .* Look for it before you send it again/);
    expect(said("two-of-three", 5)).toMatch(/503, not stored .* Send it again a little later/);
    expect(said("two-of-three", 5)).toMatch(/Real servers: 503, after 2\d(\.\d)? seconds/);
    expect(said("every-server-must-confirm", 1)).toMatch(/409, stored .* Don’t send it again/);
    expect(said("no-answer-at-all", 0)).toContain("Order 2 may be stored, or not.");
    expect(said("the-network-splits", 3)).toContain(
      "Order 1. Order 3 is missing, and nothing in the answer says so.",
    );
    expect(said("read-your-own-order", 1)).toMatch(/Real servers: \d+ of 100 such reads missed/);
  });
});
