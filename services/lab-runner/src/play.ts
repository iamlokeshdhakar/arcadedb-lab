import {
  shown,
  walkStatement,
  type Outcome,
  type Scenario,
  type ScenarioStep,
  type Sight,
} from "@lab/lab-schema";
import { firstDatabase, type Session } from "./session.ts";

export const statementOf = (step: ScenarioStep) =>
  step.walk ? walkStatement(step.walk, step.walk.from) : (step.statement ?? "");

/** Runs one step of a scenario as it is written. */
export function play(session: Session, step: ScenarioStep): Promise<Outcome> {
  const base = {
    ...{ round: session.view().round, database: firstDatabase },
    ...(step.client && { client: step.client }),
  };
  if (step.action) return session.act({ ...base, action: step.action });
  return session.execute({
    ...base,
    language: step.language,
    mode: step.mode,
    statement: statementOf(step),
    parameters: step.parameters ?? {},
  });
}

/** What is wrong with an answer, compared with what the scenario promises. */
export function differences(step: ScenarioStep, outcome: Outcome): string[] {
  const expected = step.expect;
  const { rows, plan, failure, after } = outcome;
  const all = JSON.stringify([rows, plan?.text, failure?.message, after?.stored]);
  const plain = all.replaceAll('\\"', '"');
  return [
    ...(outcome.ok === expected.error ? [`ok is ${outcome.ok}: ${outcome.failure?.message ?? ""}`] : []),
    ...(expected.rows !== undefined && outcome.rows.length !== expected.rows
      ? [`${outcome.rows.length} rows instead of ${expected.rows}`]
      : []),
    ...expected.contains.filter((text) => !plain.includes(text)).map((text) => `"${text}" is missing`),
    ...expected.absent.filter((text) => plain.includes(text)).map((text) => `"${text}" should not be there`),
    ...expected.measured.flatMap(({ of, at, times, than }) => {
      const value = (place: number) => {
        const point = outcome.measured?.points.find((each) => each.at === place);
        return of === "slowest" ? point?.spread?.slowest : point?.[of];
      };
      const [one, other] = [value(at), value(than)];
      const holds = one !== undefined && other !== undefined && one >= times * other;
      return holds ? [] : [`${of} at ${at} is ${one}, and at ${than} it is ${other}`];
    }),
  ].map((problem) => `${problem} in ${plain.slice(0, 400)}`);
}

/** The files, the page and the index that a lab opens after a step. */
export async function sightAfter(
  session: Session,
  scenario: Scenario,
  look: ScenarioStep["look"],
): Promise<Sight | null> {
  if (!look && scenario.lab !== "storage-explorer") return null;
  const files = scenario.lab === "storage-explorer" ? await session.files(firstDatabase) : undefined;
  const bucket = files?.files.find(({ name }) => look?.bucket && name.startsWith(`${look.bucket}.`));
  const page =
    look && bucket?.pages && bucket.id !== null
      ? await session.page(firstDatabase, bucket.id, look.page)
      : undefined;
  const index = look?.index ? await session.index(firstDatabase, look.index, look.key ?? null) : undefined;
  return { ...(files && { files }), ...(page && { page }), ...(index && { index }) };
}

export async function playAll(session: Session, scenario: Scenario) {
  const outcomes: (Outcome & { sight?: Sight })[] = [];
  const problems: string[] = [];
  const { board } = scenario;
  if (board) {
    const found = shown(board, await session.stored());
    if (JSON.stringify(found) !== JSON.stringify(board.start))
      problems.push(`The first data is ${JSON.stringify(found)}`);
  }
  let look: ScenarioStep["look"];
  for (const step of scenario.steps) {
    look = step.look ?? look;
    const outcome = await play(session, step);
    const sight = await sightAfter(session, scenario, look);
    outcomes.push({ ...outcome, ...(sight && { sight }) });
    problems.push(...differences(step, outcome).map((text) => `${step.title}: ${text}`));
  }
  return { outcomes, problems };
}
