"use client";

import { useSyncExternalStore } from "react";

export interface Step {
  id: string;
  title: string;
}

/** The lesson on screen. The bar at the top and the controls at the bottom both read it. */
export interface Player {
  steps: Step[];
  current: string;
}

const none: Player = { steps: [], current: "" };
let player = none;
const listeners = new Set<() => void>();

export function setPlayer(next: Player | null) {
  player = next ?? none;
  listeners.forEach((listener) => listener());
}

export function usePlayer(): Player {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => player,
    () => none,
  );
}
