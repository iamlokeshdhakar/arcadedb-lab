"use client";

import { useEffect, useState } from "react";
import type { Structure } from "@lab/lab-schema";
import { api } from "../client";
import type { Workbench } from "../frame/useWorkbench";

/** What the database holds, read again after every run. */
export function useStructure({ state, database }: Workbench): Structure | null {
  const [structure, setStructure] = useState<{ session: string; value: Structure } | null>(null);
  const { session, change, busy, fail } = state;
  const id = session?.id;
  useEffect(() => {
    if (!id || busy) return;
    let current = true;
    api.structure(id, database).then(
      (value) => current && setStructure({ session: id, value }),
      (error: unknown) => current && fail(error),
    );
    return () => {
      current = false;
    };
  }, [id, database, change, busy, fail]);
  return structure && structure.session === id ? structure.value : null;
}
