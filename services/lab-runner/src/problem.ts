import type { RunnerProblem } from "@lab/lab-schema";

const status: Record<RunnerProblem, number> = {
  "runner-missing": 503,
  "engine-missing": 503,
  "no-capacity": 503,
  "session-over": 404,
  "other-tab": 409,
  busy: 409,
  "too-many": 429,
  "bad-request": 400,
  failed: 500,
};

/** Something the learner should read. Every other error is shown without its details. */
export class Problem extends Error {
  readonly problem: RunnerProblem;

  constructor(problem: RunnerProblem, message: string) {
    super(message);
    this.problem = problem;
  }

  get status(): number {
    return status[this.problem];
  }
}
