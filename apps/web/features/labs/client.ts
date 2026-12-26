import type {
  Action,
  Client,
  ExecuteRequest,
  Files,
  Graph,
  IndexEntry,
  IndexView,
  Outcome,
  PageView,
  ProblemBody,
  Recording,
  RunnerProblem,
  SessionView,
  Structure,
} from "@lab/lab-schema";

/** A request that the lab could not fulfil. A statement that ArcadeDB refuses is an answer, not a problem. */
export class LabProblem extends Error {
  readonly problem: RunnerProblem;

  constructor({ problem, message }: ProblemBody) {
    super(message);
    this.problem = problem;
  }
}

async function send<T>(method: "GET" | "POST" | "DELETE", path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/labs/${path}`, {
      method,
      ...(body !== undefined && {
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
  } catch {
    throw new LabProblem({ problem: "failed", message: "The app doesn’t answer. Is it still running?" });
  }
  const answer = (await response.json().catch(() => null)) as T | ProblemBody | null;
  if (response.ok && answer !== null) return answer as T;
  throw new LabProblem(
    (answer as ProblemBody | null) ?? { problem: "failed", message: "The lab gave no answer." },
  );
}

const part = encodeURIComponent;

export const api = {
  health: () => send<{ problem: string | null }>("GET", "health"),
  sessions: () => send<SessionView[]>("GET", "sessions"),
  start: (scenario: string) => send<SessionView>("POST", "sessions", { scenario }),
  end: (id: string) => send<object>("DELETE", `sessions/${id}`),
  execute: (id: string, request: Omit<ExecuteRequest, "mode" | "parameters"> & Partial<ExecuteRequest>) =>
    send<Outcome>("POST", `sessions/${id}/execute`, request),
  act: (id: string, request: { round: string; database: string; action: Action; client?: Client }) =>
    send<Outcome>("POST", `sessions/${id}/act`, request),
  files: (id: string, database: string) => send<Files>("GET", `sessions/${id}/files/${database}`),
  page: (id: string, database: string, file: number, page: number) =>
    send<PageView>("GET", `sessions/${id}/page/${database}/${file}/${page}`),
  indexes: (id: string, database: string) => send<IndexEntry[]>("GET", `sessions/${id}/indexes/${database}`),
  index: (id: string, database: string, name: string, key: string) =>
    send<IndexView>("GET", `sessions/${id}/index/${database}/${part(name)}/${part(`=${key}`)}`),
  structure: (id: string, database: string) => send<Structure>("GET", `sessions/${id}/structure/${database}`),
  graph: (id: string, database: string) => send<Graph>("GET", `sessions/${id}/graph/${database}`),
  createDatabase: (id: string, round: string, name: string) =>
    send<SessionView>("POST", `sessions/${id}/databases`, { round, name }),
  dropDatabase: (id: string, round: string, name: string) =>
    send<SessionView>("DELETE", `sessions/${id}/databases/${name}`, { round }),
  recordings: async (lab: string) => {
    const response = await fetch(`/labs/${lab}/recordings.json`);
    return (await response.json()) as Recording[];
  },
};
