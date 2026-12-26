"use client";

import { useState } from "react";
import type { IndexView } from "@lab/lab-schema";
import { api } from "../client";
import { useRead } from "../frame/useRead";
import type { Workbench } from "../frame/useWorkbench";

export interface Search {
  index: string;
  key: string;
}

/** The indexes of the database and the open one, live or as it was recorded. */
export function useIndex(bench: Workbench) {
  const { state, recorded, scenario, answer, runs, database } = bench;
  const { session, change, busy, fail } = state;
  const [picked, setPicked] = useState<{ after: string; search: Search } | null>(null);
  const id = session?.id ?? "";
  const live = recorded || !session ? null : `${id} ${session.round}`;
  const all = useRead(live, `${change}`, busy !== null, () => api.indexes(id, database), fail);
  const indexes = all.value ?? [];

  // The last step that ran says what to open, until the learner opens something else.
  const at = answer?.step ?? -1;
  const last = recorded ? at : (runs.findLast(({ step }) => step !== null)?.step ?? -1);
  // Before the first run, the picture shows what the first step will ask for.
  const look = scenario.steps.slice(0, Math.max(last, 0) + 1).findLast((step) => step.look)?.look;
  const now = `${scenario.id} ${runs.length}`;
  const wanted = picked?.after === now ? picked.search : { index: look?.index ?? "", key: look?.key ?? "" };
  const known = indexes.some((entry) => entry.name === wanted.index);
  const search = known || !indexes[0] ? wanted : { index: indexes[0].name, key: "" };

  const opened = useRead(
    known || indexes[0] ? live : null,
    `${change} ${search.index} ${search.key}`,
    busy !== null || !all.fresh,
    () => api.index(id, database, search.index, search.key),
    fail,
  );
  const view: IndexView | null = recorded ? (state.recording?.steps[at]?.sight?.index ?? null) : opened.value;
  return { indexes, search, view, open: (next: Search) => setPicked({ after: now, search: next }) };
}
