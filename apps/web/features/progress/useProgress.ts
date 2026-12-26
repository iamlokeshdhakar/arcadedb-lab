"use client";

import { useSyncExternalStore } from "react";
import { browserProgressStore, emptyProgress, type Progress } from "./store";

export const progressStore = browserProgressStore(() => window.localStorage);

export function useProgress(): Progress {
  return useSyncExternalStore(progressStore.subscribe, progressStore.read, () => emptyProgress);
}
