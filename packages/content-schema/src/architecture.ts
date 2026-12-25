import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import { ContentError, type Content, type Issue } from "./load.ts";
import { idSchema } from "./schemas.ts";

/** The section "Architecture": the parts of ArcadeDB, their lines, the views and the flows. */

const text = z.string().trim().min(1);
/** A sentence of the section. It rests on claims or sources, or says that it is simplified. */
const proof = {
  claims: z.array(idSchema).default([]),
  sources: z.array(idSchema).default([]),
  simplified: z.boolean().default(false),
};
const statementSchema = z.strictObject({ text, ...proof });

const groupSchema = z.strictObject({ id: idSchema, name: text, short: text });

const partSchema = z.strictObject({
  id: idSchema,
  name: text,
  /** A shorter name for the box on the map. */
  label: text.optional(),
  short: text,
  what: z.array(statementSchema).min(1).max(2),
  why: statementSchema,
  how: z.array(statementSchema).max(2).default([]),
  lessons: z.array(idSchema).min(1).max(3),
  labs: z.array(idSchema).max(2).default([]),
});

const linkSchema = z.strictObject({ from: idSchema, to: idSchema, text, ...proof });

/** "client > http-api": a line on the map, named by its two ends. */
const lineSchema = z.string().regex(/^[a-z0-9-]+ > [a-z0-9-]+$/, 'Write a line as "one > other"');

export const rowLength = 5;
const viewSchema = z.strictObject({
  id: idSchema,
  name: text,
  question: text,
  text,
  bands: z
    .array(
      z.strictObject({ label: text, rows: z.array(z.array(idSchema.nullable()).length(rowLength)).min(1) }),
    )
    .min(1),
  lines: z.array(lineSchema).min(1),
});

const mapSchema = z.strictObject({
  scale: z.strictObject({
    title: text,
    steps: z.array(z.strictObject({ part: idSchema, name: text })).min(2),
  }),
  views: z.array(viewSchema).min(1),
  limits: z.array(text).min(1),
});

const flowSchema = z.strictObject({
  id: idSchema,
  view: idSchema,
  name: text,
  question: text,
  steps: z
    .array(
      z.strictObject({
        title: text,
        text,
        parts: z.array(idSchema).min(1),
        lines: z.array(lineSchema).default([]),
        ...proof,
      }),
    )
    .min(2),
  lessons: z.array(idSchema).min(1),
});

export type ArchitectureStatement = z.infer<typeof statementSchema>;
export type ArchitectureGroup = z.infer<typeof groupSchema>;
export type ArchitecturePart = z.infer<typeof partSchema> & { group: string };
export type ArchitectureLink = z.infer<typeof linkSchema>;
export type ArchitectureView = z.infer<typeof viewSchema>;
export type ArchitectureFlow = z.infer<typeof flowSchema>;

export interface Architecture {
  groups: ArchitectureGroup[];
  /** In reading order: group by group. */
  parts: Map<string, ArchitecturePart>;
  links: ArchitectureLink[];
  scale: z.infer<typeof mapSchema>["scale"];
  views: ArchitectureView[];
  limits: string[];
  flows: ArchitectureFlow[];
}

const lineName = (link: Pick<ArchitectureLink, "from" | "to">) => `${link.from} > ${link.to}`;

/** The parts that a view shows, row by row. */
export function partsOfView(view: ArchitectureView): string[] {
  return view.bands.flatMap((band) => band.rows.flat()).filter((id) => id !== null);
}

/** Reads and checks `content/architecture`. Throws a ContentError that lists all problems. */
export function loadArchitecture(root: string, content: Content): Architecture {
  const folder = join(root, "architecture");
  const issues: Issue[] = [];

  function read<T extends z.ZodType>(path: string, schema: T): z.infer<T> | null {
    const file = relative(root, path);
    if (!existsSync(path)) {
      issues.push({ file, message: "File not found" });
      return null;
    }
    let data: unknown;
    try {
      data = parse(readFileSync(path, "utf8"));
    } catch (error) {
      issues.push({ file, message: `Not valid YAML. ${(error as Error).message}` });
      return null;
    }
    const result = schema.safeParse(data);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      issues.push({ file, message: `${issue.path.join(".")}: ${issue.message}` });
    }
    return null;
  }

  const groups = read(join(folder, "groups.yaml"), z.array(groupSchema).min(1)) ?? [];
  const map = read(join(folder, "map.yaml"), mapSchema);
  const links = read(join(folder, "links.yaml"), z.array(linkSchema).min(1)) ?? [];
  const flows = read(join(folder, "flows.yaml"), z.array(flowSchema).min(1)) ?? [];
  const parts = new Map<string, ArchitecturePart>();
  for (const group of groups) {
    const path = join(folder, "parts", `${group.id}.yaml`);
    for (const part of read(path, z.array(partSchema).min(1)) ?? []) {
      if (parts.has(part.id))
        issues.push({ file: relative(root, path), message: `Part "${part.id}" is used twice` });
      parts.set(part.id, { ...part, group: group.id });
    }
  }
  if (existsSync(join(folder, "parts"))) {
    for (const file of readdirSync(join(folder, "parts"))) {
      if (groups.some((group) => file === `${group.id}.yaml`)) continue;
      issues.push({ file: `architecture/parts/${basename(file)}`, message: "No group with this name" });
    }
  }
  if (!map || issues.length > 0) throw new ContentError(issues);

  const architecture: Architecture = { groups, parts, links, ...map, flows };
  issues.push(...checkArchitecture(architecture, content));
  if (issues.length > 0) throw new ContentError(issues);
  return architecture;
}

/** Everything that a single file cannot tell. */
export function checkArchitecture(architecture: Architecture, content: Content): Issue[] {
  const issues: Issue[] = [];
  const { parts, links, views, flows, scale } = architecture;

  function checkIds(file: string, where: string, ids: string[], known: ReadonlySet<string>, kind: string) {
    for (const id of ids)
      if (!known.has(id)) issues.push({ file, message: `${where}: Unknown ${kind} "${id}"` });
    if (new Set(ids).size !== ids.length)
      issues.push({ file, message: `${where}: The same ${kind} stands twice` });
  }

  const partIds = new Set(parts.keys());
  const claimIds = new Set(content.claims.keys());
  const sourceIds = new Set(content.sources.keys());
  const lessonIds = new Set([...content.lessons.values()].filter((l) => !l.dev).map((l) => l.id));
  const labIds = new Set(content.labs.map((lab) => lab.id));

  function checkProof(
    file: string,
    where: string,
    entry: Pick<ArchitectureStatement, "claims" | "sources" | "simplified">,
  ) {
    checkIds(file, where, entry.claims, claimIds, "claim");
    checkIds(file, where, entry.sources, sourceIds, "source");
    const proven = entry.claims.length + entry.sources.length > 0;
    if (!proven && !entry.simplified)
      issues.push({ file, message: `${where}: Needs a claim, a source or "simplified"` });
    if (proven && entry.simplified)
      issues.push({ file, message: `${where}: Simplified, and yet it names evidence` });
    for (const id of entry.claims) {
      if (content.claims.get(id)?.evidence.some((e) => e.level === "unverified"))
        issues.push({ file, message: `${where}: Claim "${id}" is not verified` });
    }
    for (const id of entry.sources) {
      const source = content.sources.get(id);
      if (!source || source.kind === "article") continue;
      const { sourceCommit, docsCommit } = content.version;
      if (source.commit !== sourceCommit && source.commit !== docsCommit)
        issues.push({ file, message: `${where}: Source "${id}" belongs to another release` });
    }
  }

  for (const part of parts.values()) {
    const file = `architecture/parts/${part.group}.yaml`;
    [...part.what, part.why, ...part.how].forEach((statement) =>
      checkProof(file, `${part.id}, "${statement.text.slice(0, 40)}…"`, statement),
    );
    checkIds(file, part.id, part.lessons, lessonIds, "lesson");
    checkIds(file, part.id, part.labs, labIds, "lab");
  }

  const names = links.map(lineName);
  const known = new Set(names);
  if (known.size !== names.length)
    issues.push({ file: "architecture/links.yaml", message: "A link stands twice" });
  for (const link of links) {
    const where = lineName(link);
    checkIds("architecture/links.yaml", where, [link.from, link.to], partIds, "part");
    checkProof("architecture/links.yaml", where, link);
  }

  const mapFile = "architecture/map.yaml";
  const shown = new Set<string>();
  checkIds(
    mapFile,
    "views",
    views.map((view) => view.id),
    new Set(views.map((view) => view.id)),
    "view",
  );
  for (const view of views) {
    const inView = partsOfView(view);
    checkIds(mapFile, view.id, inView, partIds, "part");
    inView.forEach((id) => shown.add(id));
    checkIds(mapFile, view.id, view.lines, known, "link");
    for (const line of view.lines) {
      if (line.split(" > ").some((id) => !inView.includes(id)))
        issues.push({ file: mapFile, message: `${view.id}: "${line}" leads out of the view` });
    }
  }
  for (const id of partIds)
    if (!shown.has(id)) issues.push({ file: mapFile, message: `No view shows the part "${id}"` });
  checkIds(
    mapFile,
    "scale",
    scale.steps.map((step) => step.part),
    partIds,
    "part",
  );

  const flowFile = "architecture/flows.yaml";
  checkIds(
    flowFile,
    "flows",
    flows.map((flow) => flow.id),
    new Set(flows.map((flow) => flow.id)),
    "flow",
  );
  for (const flow of flows) {
    checkIds(flowFile, flow.id, flow.lessons, lessonIds, "lesson");
    const view = views.find((candidate) => candidate.id === flow.view);
    if (!view) {
      issues.push({ file: flowFile, message: `${flow.id}: Unknown view "${flow.view}"` });
      continue;
    }
    const inView = new Set(partsOfView(view));
    flow.steps.forEach((step, index) => {
      const where = `${flow.id}, step ${index + 1}`;
      checkIds(flowFile, where, step.parts, inView, "part of the view");
      checkIds(flowFile, where, step.lines, new Set(view.lines), "line of the view");
      for (const line of step.lines) {
        if (line.split(" > ").some((id) => !step.parts.includes(id)))
          issues.push({ file: flowFile, message: `${where}: "${line}" leads to a part that isn’t lit` });
      }
      checkProof(flowFile, where, step);
    });
  }
  return issues;
}
