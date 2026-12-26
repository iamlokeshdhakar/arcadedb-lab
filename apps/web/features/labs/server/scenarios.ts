import "server-only";
import { resolve } from "node:path";
import { cache } from "react";
import { loadCompared, loadRecordings, loadScenarios } from "@lab/lab-schema/node";

const root = resolve(/* turbopackIgnore: true */ process.cwd(), process.env.CONTENT_DIR ?? "../../content");

export const scenariosOf = cache((lab: string) =>
  loadScenarios(root).filter((scenario) => scenario.lab === lab),
);

export const recordingsOf = cache((lab: string) => loadRecordings(root, scenariosOf(lab)));

export const comparedOf = cache((lab: string) => loadCompared(root, scenariosOf(lab)));
