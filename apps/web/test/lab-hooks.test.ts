import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Recording, Scenario, SessionView } from "@lab/lab-schema";
import { loadRecordings, loadScenarios } from "@lab/lab-schema/node";
import { useWorkbench, type Workbench } from "@/features/labs/frame/useWorkbench";
import { useIndex } from "@/features/labs/indexes/useIndex";
import { useStorage } from "@/features/labs/storage/useStorage";

/**
 * The state behind the labs, with a runner that answers from the recorded runs. Nothing is drawn, so a container
 * that knows nothing is enough for React.
 */
const content = resolve(import.meta.dirname, "../../../content");
const scenarios = loadScenarios(content);
const recordings = loadRecordings(content, scenarios);

const recordedOf = ({ id }: Scenario) => recordings.find((each) => each.scenario === id) as Recording;

/** Plays the runner. It refuses what a real one would refuse. */
function fakeRunner() {
  const asked: string[] = [];
  const refused: string[] = [];
  let scenario: Scenario | undefined;
  let round = 0;
  let at = -1;
  const view = (): SessionView => ({
    ...{ id: "0".repeat(32), build: "", officialImage: true, scenario: scenario?.id ?? "" },
    ...{ round: `round${round}`, databases: ["lab"], stopped: false, idleUntil: "", endsAt: "" },
  });
  const sight = () => (scenario && at >= 0 ? recordedOf(scenario).steps[at]?.sight : undefined);
  const answer = (method: string, path: string, body: Record<string, unknown>): unknown => {
    const [, , what, , one] = path.split("/").map(decodeURIComponent);
    if (path === "health") return { problem: null };
    if (path === "sessions" && method === "GET") return scenario ? [view()] : [];
    if (path === "sessions") {
      scenario = scenarios.find(({ id }) => id === body.scenario);
      round++;
      at = -1;
      return view();
    }
    if (what === "execute" || what === "act") {
      if (body.round !== `round${round}`) return null;
      at++;
      return { ...recordedOf(scenario as Scenario).steps[at], milliseconds: 1, session: view() };
    }
    const now = sight();
    if (what === "files") return now?.files ?? { stopped: false, files: [], recovery: [] };
    if (what === "page") return now?.files?.files.some(({ id }) => String(id) === one) ? now.page : null;
    if (what === "indexes") return now?.index ? [now.index.entry] : [];
    if (what === "index") return now?.index?.entry.name === one ? now?.index : null;
    return null;
  };
  const fetch = async (url: string, init?: RequestInit) => {
    const path = url.replace("/api/labs/", "");
    const method = init?.method ?? "GET";
    asked.push(`${method} ${path}`);
    await new Promise((done) => setTimeout(done, 1));
    const found = answer(method, path, JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
    if (found === null || found === undefined) {
      refused.push(`${method} ${path}`);
      return Response.json({ problem: "bad-request", message: `Refused: ${path}` }, { status: 400 });
    }
    return Response.json(found);
  };
  return { fetch, asked, refused };
}

let root: Root;
let runner: ReturnType<typeof fakeRunner>;
/** Waits until the page asks for nothing more. One answer can lead to the next question. */
async function settle() {
  for (let quiet = 0, asked = -1; quiet < 3;) {
    await act(() => new Promise((done) => setTimeout(done, 8)));
    quiet = runner.asked.length === asked ? quiet + 1 : 0;
    asked = runner.asked.length;
    if (asked > 500) throw new Error("It asks again and again");
  }
}

async function open<T>(lab: string, first: string, use: (bench: Workbench) => T, recorded = false) {
  const seen: { bench: Workbench; view: T }[] = [];
  const own = scenarios.filter((scenario) => scenario.lab === lab);
  const Probe = () => {
    const given = recorded && {
      recordings: recordings.filter((each) => own.some(({ id }) => id === each.scenario)),
    };
    const bench = useWorkbench({ lab, scenarios: own, lessons: {}, version: "", first, ...given });
    const view = use(bench);
    seen.push({ bench, view });
    return null;
  };
  await act(async () => root.render(createElement(Probe)));
  await settle();
  const now = () => seen.at(-1) as (typeof seen)[number];
  return {
    now,
    renders: () => seen.length,
    do: async (work: (bench: Workbench) => unknown) => {
      await act(async () => void work(now().bench));
      await settle();
    },
  };
}

beforeEach(() => {
  const nothing = () => undefined;
  const document = {
    nodeType: 9,
    addEventListener: nothing,
    removeEventListener: nothing,
    activeElement: null,
  };
  const container = { ...document, nodeType: 1, ownerDocument: document, textContent: "", tagName: "DIV" };
  runner = fakeRunner();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("document", document);
  // React asks whether the focus is in a frame. Any class says no.
  vi.stubGlobal("HTMLIFrameElement", WeakSet);
  vi.stubGlobal("fetch", runner.fetch);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(container as unknown as HTMLElement);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

describe("the state of a lab", () => {
  it("goes through a scenario step by step, and starts the database only once", async () => {
    const lab = await open("transaction-simulator", "nobody-on-call", () => null);
    expect(lab.now().bench.recorded).toBe(false);
    const { steps } = lab.now().bench.scenario;
    for (const index of steps.keys()) {
      await lab.do((bench) => bench.open(index));
      await lab.do((bench) => bench.run());
      expect(lab.now().bench.answer?.step, `step ${index + 1}`).toBe(index);
      expect(lab.now().bench.done).toHaveLength(index + 1);
    }
    expect(runner.asked.filter((each) => each === "POST sessions")).toHaveLength(1);
    expect(runner.asked.filter((each) => each.endsWith("/act"))).toHaveLength(4);
    expect(lab.now().bench.runs.at(-1)?.after?.stored).toHaveLength(2);
    expect(runner.refused).toEqual([]);
    expect(lab.now().bench.state.problem).toBeNull();
  });

  it("forgets what was done when it starts over", async () => {
    const lab = await open("transaction-simulator", "nobody-sees-it-yet", () => null);
    await lab.do((bench) => bench.run());
    expect(lab.now().bench.runs).toHaveLength(1);
    await lab.do((bench) => bench.reset());
    expect(lab.now().bench.runs).toEqual([]);
    expect(lab.now().bench.answer).toBeNull();
  });

  it("knows a database that was there before the page", async () => {
    await runner.fetch("/api/labs/sessions", {
      method: "POST",
      body: JSON.stringify({ scenario: "nobody-sees-it-yet" }),
    });
    const lab = await open("transaction-simulator", "nobody-sees-it-yet", () => null);
    expect(lab.now().bench.state.met).toBe(true);
    await lab.do((bench) => bench.reset());
    expect(lab.now().bench.state.met).toBe(false);
  });
});

describe("a lab with its recorded runs", () => {
  it("shows them from the first moment, and asks for no database", async () => {
    const states: boolean[] = [];
    const watch = (bench: Workbench) => states.push(bench.recorded);
    const lab = await open("transaction-simulator", "nobody-on-call", watch, true);
    await lab.do((bench) => bench.run());
    expect(new Set(states)).toEqual(new Set([true]));
    expect(lab.now().bench.answer?.recordedOn).toMatch(/^\d{4}-\d\d-\d\d$/);
    expect(runner.asked).toEqual([]);
  });

  it("waits for them without saying that there are none", async () => {
    const states: (boolean | null)[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      runner.asked.push(url);
      await new Promise((done) => setTimeout(done, 5));
      if (url.endsWith("recordings.json")) return Response.json(recordings);
      return Response.json({ problem: "runner-missing", message: "" }, { status: 503 });
    });
    const lab = await open("transaction-simulator", "nobody-on-call", (bench) =>
      states.push(bench.recorded ? true : bench.state.available),
    );
    expect(new Set(states)).toEqual(new Set([null, true]));
    expect(lab.now().bench.recorded).toBe(true);
  });
});

describe("the files of a database", () => {
  it("opens the page that a step names, marks what is new, and follows the learner", async () => {
    const lab = await open("storage-explorer", "from-an-id-to-its-place", useStorage);
    expect(lab.now().view.files).toBeNull();
    await lab.do((bench) => bench.run());
    expect(lab.now().view.page?.page.slots).toHaveLength(3);
    const file = lab.now().view.file?.id ?? -1;
    await act(async () => lab.now().view.open({ file, page: 1 }));
    await settle();
    expect(runner.asked.at(-1)).toMatch(/page\/lab\/1\/1$/);
    // The next step names its own page again.
    await lab.do((bench) => bench.open(1));
    await lab.do((bench) => bench.run());
    expect(runner.asked.at(-1)).toMatch(/page\/lab\/1\/0$/);
    expect(lab.now().view.before).not.toBeNull();
    expect(runner.refused).toEqual([]);
  });

  it("keeps nothing from the scenario before", async () => {
    const lab = await open("storage-explorer", "from-an-id-to-its-place", useStorage);
    await lab.do((bench) => bench.run());
    await lab.do((bench) => bench.choose("where-a-record-lives"));
    expect(lab.now().view.files).toBeNull();
    await lab.do((bench) => bench.run());
    expect(lab.now().view.before).toBeNull();
    expect(lab.now().view.page).toBeNull();
    expect(runner.refused).toEqual([]);
  });
});

describe("the indexes of a database", () => {
  it("opens the index of each step, and never one that isn't there", async () => {
    const lab = await open("index-visualizer", "two-ways-to-keep-keys", useIndex);
    await lab.do((bench) => bench.run());
    expect(lab.now().view.view?.entry.name).toBe("Part[code]");
    await lab.do((bench) => bench.open(1));
    await lab.do((bench) => bench.run());
    expect(lab.now().view.view?.entry.name).toBe("Part[serial]");
    await lab.do((bench) => bench.choose("two-indexes-one-question"));
    await lab.do((bench) => bench.run());
    expect(lab.now().view.view?.entry.name).toBe("Member[mail]");
    expect(runner.refused).toEqual([]);
    expect(lab.now().bench.state.problem).toBeNull();
  });

  it("does not ask again and again", async () => {
    const lab = await open("index-visualizer", "two-ways-to-keep-keys", useIndex);
    await lab.do((bench) => bench.run());
    const [asked, renders] = [runner.asked.length, lab.renders()];
    await settle();
    expect(runner.asked).toHaveLength(asked);
    expect(lab.renders()).toBe(renders);
  });
});
