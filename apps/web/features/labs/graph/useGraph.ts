"use client";

import { useEffect, useState } from "react";
import type { Graph } from "@lab/lab-schema";
import { api } from "../client";
import type { Workbench } from "../frame/useWorkbench";

/** The graph in the database, read again after every run. */
export function useGraph({ state, database, recorded }: Workbench): Graph | null {
  const [graph, setGraph] = useState<{ session: string; value: Graph } | null>(null);
  const { session, change, busy, fail } = state;
  const id = session?.id;
  useEffect(() => {
    if (!id || busy) return;
    let current = true;
    api.graph(id, database).then(
      (value) => current && setGraph({ session: id, value }),
      (error: unknown) => current && fail(error),
    );
    return () => {
      current = false;
    };
  }, [id, database, change, busy, fail]);
  if (recorded) return state.recording?.graph ?? null;
  return graph && graph.session === id ? graph.value : null;
}
