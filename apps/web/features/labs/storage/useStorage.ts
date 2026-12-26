"use client";

import { useState } from "react";
import type { Files, PageView } from "@lab/lab-schema";
import { api } from "../client";
import { useRead } from "../frame/useRead";
import type { Workbench } from "../frame/useWorkbench";

export interface Place {
  file: number;
  page: number;
}

/** The files and the open page, live or as they were recorded. */
export function useStorage(bench: Workbench) {
  const { state, recorded, scenario, answer, runs, database } = bench;
  const { session, change, busy, fail } = state;
  const [picked, setPicked] = useState<{ after: string; place: Place } | null>(null);
  const id = session?.id ?? "";
  const live = recorded || !session ? null : `${id} ${session.round}`;
  const listed = useRead(live, `${change}`, busy !== null, () => api.files(id, database), fail);

  const at = answer?.step ?? -1;
  const steps = state.recording?.steps;
  const files: Files | null = recorded ? (steps?.[at]?.sight?.files ?? null) : listed.value;
  const before = recorded ? (steps?.[at - 1]?.sight?.files ?? null) : listed.before;

  // The last step that ran says what to open, until the learner opens something else.
  const last = recorded ? at : (runs.findLast(({ step }) => step !== null)?.step ?? -1);
  const look = scenario.steps.slice(0, last + 1).findLast((step) => step.look)?.look;
  const now = `${scenario.id} ${recorded ? at : change}`;
  const wanted = files?.files.find(({ name }) => look?.bucket && name.startsWith(`${look.bucket}.`));
  const suggested =
    look && wanted?.id !== undefined && wanted.id !== null ? { file: wanted.id, page: look.page } : null;
  const place =
    picked?.after === now ? picked.place : (suggested ?? (recorded ? null : (picked?.place ?? null)));
  const file = files?.files.find(({ id }) => id !== null && id === place?.file);
  const has = file?.pages ? place : null;

  const opened = useRead(
    has && live,
    has ? `${change} ${has.file} ${has.page}` : "",
    busy !== null || !listed.fresh,
    () => api.page(id, database, has?.file ?? 0, has?.page ?? 0),
    fail,
  );
  const page: PageView | null = recorded ? (steps?.[at]?.sight?.page ?? null) : has ? opened.value : null;
  return {
    files,
    before,
    file,
    page,
    open: (next: Place) => setPicked({ after: now, place: next }),
  };
}
