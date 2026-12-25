import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { parse } from "yaml";
import type { z } from "zod";
import {
  claimSchema,
  curriculumIndexSchema,
  exampleSchema,
  labSchema,
  lessonSchema,
  levelSchema,
  pathsSchema,
  runSchema,
  sourceSchema,
  versionSchema,
  type Claim,
  type CurriculumIndex,
  type Example,
  type Lab,
  type LearningPath,
  type LessonRecord,
  type LevelRecord,
  type Run,
  type Source,
  type Version,
} from "./schemas.ts";
import { checkRules } from "./rules.ts";

export interface Issue {
  file: string;
  message: string;
}

/** A lesson together with where it lives. */
export interface LoadedLesson extends LessonRecord {
  file: string;
  /** The MDX text, or null while nothing has been written. */
  body: string | null;
  /** True for template fixtures. These never belong to the curriculum. */
  dev: boolean;
}

export interface Content {
  /** The one release that the site teaches. */
  version: Version;
  index: CurriculumIndex;
  levels: Map<string, LevelRecord>;
  paths: LearningPath[];
  labs: Lab[];
  lessons: Map<string, LoadedLesson>;
  claims: Map<string, Claim>;
  sources: Map<string, Source>;
  examples: Map<string, Example>;
  runs: Map<string, Run>;
}

export class ContentError extends Error {
  readonly issues: Issue[];
  constructor(issues: Issue[]) {
    const list = issues.map((issue) => `  - ${issue.file}: ${issue.message}`).join("\n");
    super(`Content check failed with ${issues.length} problem(s):\n${list}`);
    this.name = "ContentError";
    this.issues = issues;
  }
}

export interface LoadOptions {
  /** Also load `content/dev`, the template fixtures. */
  includeDev?: boolean;
  /** Turn off the checks between files. Only the example harness does, to replace old runs. */
  rules?: boolean;
}

/** Reads and checks every content file. Throws a ContentError that lists all problems. */
export function loadContent(root: string, options: LoadOptions = {}): Content {
  const issues: Issue[] = [];
  const name = (file: string) => relative(root, file);

  function read<T extends z.ZodType>(file: string, schema: T): z.infer<T> | null {
    if (!existsSync(file)) {
      issues.push({ file: name(file), message: "File not found" });
      return null;
    }
    let data: unknown;
    try {
      data = parse(readFileSync(file, "utf8"));
    } catch (error) {
      issues.push({ file: name(file), message: `Not valid YAML. ${(error as Error).message}` });
      return null;
    }
    const result = schema.safeParse(data);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      const where = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
      issues.push({ file: name(file), message: `${where}${issue.message}` });
    }
    return null;
  }

  function yamlFiles(folder: string): string[] {
    if (!existsSync(folder)) return [];
    return readdirSync(folder)
      .filter((file) => file.endsWith(".yaml"))
      .sort()
      .map((file) => join(folder, file));
  }

  /** Every record file is named after its id, so a reference can be found by hand. */
  function collect<T extends z.ZodType<{ id: string }>>(files: string[], schema: T) {
    const records = new Map<string, z.infer<T>>();
    for (const file of files) {
      const record = read(file, schema);
      if (!record) continue;
      const expected = basename(file) === "lesson.yaml" ? basename(dirname(file)) : basename(file, ".yaml");
      if (record.id !== expected) {
        issues.push({ file: name(file), message: `id "${record.id}" must match the name "${expected}"` });
      }
      if (records.has(record.id)) {
        issues.push({ file: name(file), message: `id "${record.id}" is used twice` });
      }
      records.set(record.id, record);
    }
    return records;
  }

  const roots = options.includeDev ? [root, join(root, "dev")] : [root];
  const across = (folder: string) => roots.flatMap((base) => yamlFiles(join(base, folder)));

  const version = read(join(root, "version.yaml"), versionSchema);
  const index = read(join(root, "curriculum/index.yaml"), curriculumIndexSchema);
  const levels = collect(yamlFiles(join(root, "curriculum/levels")), levelSchema);
  const paths = read(join(root, "curriculum/paths.yaml"), pathsSchema) ?? [];
  const labs = [...collect(yamlFiles(join(root, "labs")), labSchema).values()].sort((a, b) =>
    a.letter.localeCompare(b.letter),
  );

  const lessonFiles = roots.flatMap((base) => {
    const folder = join(base, "lessons");
    if (!existsSync(folder)) return [];
    return (
      readdirSync(folder, { withFileTypes: true })
        // A folder without files is what an archived lesson leaves behind. Git doesn't keep it either.
        .filter((entry) => entry.isDirectory() && readdirSync(join(folder, entry.name)).length > 0)
        .map((entry) => join(folder, entry.name, "lesson.yaml"))
        .sort()
    );
  });
  const lessons = new Map<string, LoadedLesson>();
  for (const file of lessonFiles) {
    const record = collect([file], lessonSchema).values().next().value;
    if (!record) continue;
    if (lessons.has(record.id)) {
      issues.push({ file: name(file), message: `Lesson id "${record.id}" is used twice` });
      continue;
    }
    const bodyFile = join(dirname(file), "index.mdx");
    lessons.set(record.id, {
      ...record,
      file: name(file),
      body: existsSync(bodyFile) ? readFileSync(bodyFile, "utf8") : null,
      dev: options.includeDev === true && file.startsWith(join(root, "dev")),
    });
  }

  if (!version) throw new ContentError(issues);
  const content: Content = {
    version,
    index: index ?? { levels: [], tracks: [] },
    levels,
    paths,
    labs,
    lessons,
    claims: collect(across("claims"), claimSchema),
    sources: collect(across("sources"), sourceSchema),
    examples: collect(across("examples"), exampleSchema),
    runs: collect(yamlFiles(join(root, "runs")), runSchema),
  };

  // Cross-checks on half-read files would only repeat the first problem.
  if (issues.length === 0 && options.rules !== false) issues.push(...checkRules(content));
  if (issues.length > 0) throw new ContentError(issues);
  return content;
}
