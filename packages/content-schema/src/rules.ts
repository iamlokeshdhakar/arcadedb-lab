import type { Content, Issue, LoadedLesson } from "./load.ts";
import { exampleHash } from "./hash.ts";
import { exampleState, isVerified } from "./evidence.ts";
import type { Claim, Example } from "./schemas.ts";

const difficulty = { beginner: 0, intermediate: 1, advanced: 2 } as const;

/** Ids used by a component in the lesson text, for example <Claim id="..." />. */
export function idsInBody(body: string, component: "Claim" | "Example" | "SourceLink"): string[] {
  const pattern = new RegExp(`<${component}\\b[^>]*?\\bid=["']([^"']+)["']`, "g");
  return [...body.matchAll(pattern)].map((match) => match[1] ?? "");
}

/** Everything that a single file cannot tell: references, order, evidence. */
export function checkRules(content: Content): Issue[] {
  const issues: Issue[] = [];
  const add = (file: string, message: string) => issues.push({ file, message });

  const position = checkCurriculum(content, add);
  checkPaths(content, add);

  for (const claim of content.claims.values()) checkClaim(claim, content, add);

  for (const example of content.examples.values()) checkExample(example, content, add);
  for (const run of content.runs.values()) {
    if (!content.examples.has(run.example)) add(`runs/${run.id}.yaml`, `Unknown example "${run.example}"`);
    if (run.version !== content.version.id) {
      add(`runs/${run.id}.yaml`, `Ran on ${run.version}, and the site teaches ${content.version.id}`);
    }
  }
  for (const lesson of content.lessons.values()) {
    checkLesson(lesson, content, position, add);
  }
  checkCycles(content, add);
  return issues;
}

type Add = (file: string, message: string) => void;

function checkExample(example: Example, content: Content, add: Add) {
  const say = (message: string) => add(`examples/${example.id}.yaml`, message);
  if (example.language === "steps" && !example.script && !example.notRun) say("Steps need a script");
  if (example.after && example.settings.length > 0)
    say("Only the first example of a session starts the server");
  if (!example.after) return;
  const trail = [example.id];
  for (let id: string | undefined = example.after; id; id = content.examples.get(id)?.after) {
    const before = content.examples.get(id);
    if (!before) {
      say(`Runs after an unknown example "${id}"`);
      return;
    }
    if (trail.includes(id)) {
      say(`Examples follow each other in a circle: ${[...trail, id].join(" → ")}`);
      return;
    }
    trail.push(id);
  }
}

function checkCurriculum(content: Content, add: Add): Map<string, number> {
  const file = "curriculum/index.yaml";
  const listed = [...content.index.levels, ...content.index.tracks.map((track) => track.id)];
  const position = new Map<string, number>();
  let next = 0;

  for (const id of new Set(listed)) {
    if (!content.levels.has(id)) add(file, `Unknown level "${id}"`);
  }
  if (new Set(listed).size !== listed.length) add(file, "A level is listed twice");
  for (const id of content.levels.keys()) {
    if (!listed.includes(id)) add(`curriculum/levels/${id}.yaml`, `Level "${id}" is missing from ${file}`);
    if (id === "paths") add(`curriculum/levels/${id}.yaml`, 'The id "paths" is reserved for an address');
  }

  for (const id of listed) {
    const level = content.levels.get(id);
    if (!level) continue;
    const levelFile = `curriculum/levels/${id}.yaml`;
    for (const before of level.buildsOn) {
      if (!content.levels.has(before)) add(levelFile, `buildsOn names an unknown level "${before}"`);
    }
    const modules = new Set<string>();
    for (const module of level.modules) {
      if (modules.has(module.id)) add(levelFile, `Module id "${module.id}" is used twice`);
      modules.add(module.id);
      for (const lessonId of module.lessons) {
        const lesson = content.lessons.get(lessonId);
        if (!lesson) add(levelFile, `Unknown lesson "${lessonId}"`);
        else if (lesson.dev)
          add(levelFile, `Template fixture "${lessonId}" cannot be part of the curriculum`);
        if (position.has(lessonId)) add(levelFile, `Lesson "${lessonId}" is listed twice`);
        position.set(lessonId, next++);
      }
    }
  }
  for (const lesson of content.lessons.values()) {
    if (!lesson.dev && !position.has(lesson.id)) {
      add(lesson.file, `Lesson "${lesson.id}" is not listed in any module`);
    }
  }
  return position;
}

function checkPaths(content: Content, add: Add) {
  const file = "curriculum/paths.yaml";
  for (const path of content.paths) {
    for (const step of path.route) {
      if ("level" in step && !content.levels.has(step.level))
        add(file, `${path.id}: unknown level "${step.level}"`);
      if ("lesson" in step && !content.lessons.has(step.lesson)) {
        add(file, `${path.id}: unknown lesson "${step.lesson}"`);
      }
      if ("module" in step) {
        const [levelId = "", moduleId] = step.module.split("/");
        const found = content.levels.get(levelId)?.modules.some((module) => module.id === moduleId);
        if (!found) add(file, `${path.id}: unknown module "${step.module}"`);
      }
    }
  }
}

function checkClaim(claim: Claim, content: Content, add: Add) {
  const file = `claims/${claim.id}.yaml`;
  for (const entry of claim.evidence) {
    const label = `Evidence "${entry.level}"`;
    if (entry.source && !content.sources.has(entry.source))
      add(file, `${label}: unknown source "${entry.source}"`);
    if (entry.level === "documented" || entry.level === "source-verified") {
      if (!entry.source) add(file, `${label} needs a source`);
      if (!entry.checkedOn) add(file, `${label} needs the date it was checked`);
      const kind = entry.source ? content.sources.get(entry.source)?.kind : undefined;
      const wanted = entry.level === "documented" ? ["docs", "release-note"] : ["source-code", "test"];
      if (kind && !wanted.includes(kind)) add(file, `${label} cannot rest on a source of kind "${kind}"`);
      const source = entry.source ? content.sources.get(entry.source) : undefined;
      if (entry.level === "source-verified" && source && "commit" in source) {
        if (source.commit !== content.version.sourceCommit) {
          add(file, `${label}: source "${source.id}" is pinned to another commit than the version`);
        }
      }
    }
    if (entry.level === "tested") checkRunReference(entry, content, file, label, add);
  }
  if (claim.kind === "measurement") {
    const measured = claim.evidence.some((entry) => entry.level === "tested" && entry.run);
    if (!measured) add(file, "A measurement needs a recorded run");
  }
  if (claim.docsDisagree && !claim.disagreement) {
    add(file, "docsDisagree is true, so state what the docs say and what the code shows");
  }
  if (!claim.docsDisagree && claim.disagreement) {
    add(file, "A disagreement is described, so docsDisagree must be true");
  }
}

function checkRunReference(
  entry: Claim["evidence"][number],
  content: Content,
  file: string,
  label: string,
  add: Add,
) {
  const run = entry.run ? content.runs.get(entry.run) : undefined;
  if (!run) {
    add(file, `${label} needs a recorded run${entry.run ? `, and "${entry.run}" does not exist` : ""}`);
    return;
  }
  const example = content.examples.get(run.example);
  if (run.result !== "pass") add(file, `${label}: run "${run.id}" did not pass`);
  if (example && exampleHash(example, run.version, content.examples) !== run.exampleHash) {
    add(file, `${label}: example "${example.id}" changed after run "${run.id}"`);
  }
}

function checkLesson(lesson: LoadedLesson, content: Content, position: Map<string, number>, add: Add) {
  const say = (message: string) => add(lesson.file, message);

  for (const id of lesson.prerequisites) {
    const needed = content.lessons.get(id);
    if (!needed) {
      say(`Unknown prerequisite "${id}"`);
      continue;
    }
    if (difficulty[needed.audience] > difficulty[lesson.audience]) {
      say(`Prerequisite "${id}" is harder than this lesson`);
    }
    const levelOf = (lessonId: string) =>
      [...content.index.levels, ...content.index.tracks.map((track) => track.id)].findIndex((levelId) =>
        content.levels.get(levelId)?.modules.some((module) => module.lessons.includes(lessonId)),
      );
    if (position.has(lesson.id) && position.has(id) && levelOf(id) > levelOf(lesson.id)) {
      say(`Prerequisite "${id}" belongs to a later level`);
    }
  }
  const labIds = new Set(content.labs.map((lab) => lab.id));
  for (const { lab } of lesson.labs) if (!labIds.has(lab)) say(`Unknown lab "${lab}"`);
  for (const id of lesson.claims) if (!content.claims.has(id)) say(`Unknown claim "${id}"`);
  for (const id of lesson.examples) if (!content.examples.has(id)) say(`Unknown example "${id}"`);
  for (const id of lesson.furtherReading) if (!content.sources.has(id)) say(`Unknown source "${id}"`);

  if (lesson.status === "planned") {
    if (lesson.body !== null) say("A planned lesson has no text yet. Set the status to draft");
    if (lesson.claims.length > 0 || lesson.lastVerified) {
      say("A planned lesson cannot claim evidence or a verification date");
    }
    return;
  }

  if (lesson.body === null) say(`A lesson with status "${lesson.status}" needs an index.mdx`);
  if (!lesson.question) say("State the question that this lesson answers");
  for (const id of idsInBody(lesson.body ?? "", "Claim")) {
    if (!lesson.claims.includes(id)) say(`The text uses claim "${id}", which is not listed in lesson.yaml`);
  }
  for (const id of idsInBody(lesson.body ?? "", "Example")) {
    if (!lesson.examples.includes(id))
      say(`The text uses example "${id}", which is not listed in lesson.yaml`);
  }
  for (const id of idsInBody(lesson.body ?? "", "SourceLink")) {
    if (!content.sources.has(id)) say(`The text links to source "${id}", which does not exist`);
  }
  if (lessonSources(lesson, content).length === 0) say("A written lesson needs at least one source");

  // A lesson in review is on show, so it meets the same rules. Only the second check is missing.
  if (lesson.status === "draft") return;
  if (lesson.status === "published" && !lesson.secondReview) {
    say("A published lesson says who did its second check. Until then its status is in-review");
  }
  if (lesson.status !== "published" && lesson.secondReview) {
    say("A lesson with a second check is published, not in review");
  }
  if (!lesson.lastVerified) say("A lesson on show needs a verification date");
  if (lesson.selfCheck.length < 2) say("A lesson on show needs two to five self-check questions");
  if (lesson.limits.length === 0) say("A lesson on show states its limits and trade-offs");
  const claims = lesson.claims.flatMap((id) => content.claims.get(id) ?? []);
  if (claims.length === 0) say("A lesson on show needs claims with evidence");
  if (claims.length > 0 && !isVerified(claims)) say("On show, but a claim has no evidence");
  for (const id of lesson.examples) {
    const example = content.examples.get(id);
    if (!example) continue;
    const hash = exampleHash(example, content.version.id, content.examples);
    if (exampleState(example, hash, content.runs.values(), content.version.id).state === "failed") {
      say(`Example "${id}" failed its last run`);
    }
  }
}

/** Source ids a lesson rests on: evidence of its claims first, then further reading. */
export function lessonSources(
  lesson: Pick<LoadedLesson, "claims" | "furtherReading">,
  content: Pick<Content, "claims" | "sources">,
): string[] {
  const ids = [
    ...lesson.claims.flatMap((id) => content.claims.get(id)?.evidence.map((entry) => entry.source) ?? []),
    ...lesson.furtherReading,
  ];
  return [...new Set(ids)].filter((id): id is string => id !== undefined && content.sources.has(id));
}

function checkCycles(content: Content, add: Add) {
  const state = new Map<string, "open" | "done">();
  const visit = (id: string, trail: string[]) => {
    if (state.get(id) === "done") return;
    if (state.get(id) === "open") {
      const cycle = [...trail.slice(trail.indexOf(id)), id].join(" → ");
      add(content.lessons.get(id)?.file ?? id, `Prerequisites form a cycle: ${cycle}`);
      return;
    }
    state.set(id, "open");
    for (const next of content.lessons.get(id)?.prerequisites ?? []) visit(next, [...trail, id]);
    state.set(id, "done");
  };
  for (const id of content.lessons.keys()) visit(id, []);
}
