import type { ArchitectureData, FlowData, PartData, ViewData } from "./types";

/** What is open on the map. The address holds all of it, so that a link or "Back" leads here again. */
export interface MapState {
  view: ViewData;
  part: PartData | null;
  flow: FlowData | null;
  /** Counted from 0. */
  step: number;
}

export const partsOf = (view: ViewData): string[] =>
  view.bands.flatMap((band) => band.rows.flat()).filter((id) => id !== null);

/** Reads an address. Names that don't exist are left out, so an old link still opens the map. */
export function readState(data: ArchitectureData, query: URLSearchParams): MapState {
  const first = data.views[0];
  if (!first) throw new Error("The map has no view");
  const wanted = data.views.find((view) => view.id === query.get("view"));
  const flow = data.flows.find((candidate) => candidate.id === query.get("flow")) ?? null;
  if (flow) {
    const number = Number.parseInt(query.get("step") ?? "1", 10);
    const step = Math.min(Math.max(Number.isNaN(number) ? 1 : number, 1), flow.steps.length) - 1;
    return { view: data.views.find((view) => view.id === flow.view) ?? first, part: null, flow, step };
  }
  const part = data.parts.find((candidate) => candidate.id === query.get("part")) ?? null;
  if (!part) return { view: wanted ?? first, part, flow, step: 0 };
  const shows = (view: ViewData) => partsOf(view).includes(part.id);
  const view = wanted && shows(wanted) ? wanted : (data.views.find(shows) ?? first);
  return { view, part, flow, step: 0 };
}

export type Target = { view?: string; part?: string | null } | { flow: string; step?: number };

/** The query of an address on this page. The first view and the first step need no words. */
export function queryOf(data: ArchitectureData, target: Target): string {
  const query = new URLSearchParams();
  if ("flow" in target) {
    query.set("flow", target.flow);
    if (target.step) query.set("step", String(target.step + 1));
  } else {
    if (target.view && target.view !== data.views[0]?.id) query.set("view", target.view);
    if (target.part) query.set("part", target.part);
  }
  const text = query.toString();
  return text ? `?${text}` : "";
}
