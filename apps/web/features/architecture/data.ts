import "server-only";
import { resolve } from "node:path";
import { claimLevels, evidenceOrder, sourceUrl, type Claim, type Source } from "@lab/content-schema";
import {
  loadArchitecture,
  type Architecture,
  type ArchitectureStatement,
  type Content,
} from "@lab/content-schema/node";
import { hrefOf, library } from "@/lib/content";
import { plain } from "@/lib/text";
import type { Address, ArchitectureData, PartData, Proof } from "./types";

let cached: ArchitectureData | undefined;

/** The section "Architecture", ready for the page. Like the lessons, a build reads it once. */
export function architecture(): ArchitectureData {
  if (cached && process.env.NODE_ENV !== "development") return cached;
  const root = resolve(/* turbopackIgnore: true */ process.cwd(), process.env.CONTENT_DIR ?? "../../content");
  cached = prepare(loadArchitecture(root, library()));
  return cached;
}

function prepare(source: Architecture): ArchitectureData {
  const content = library();
  /** The place of each source in the shared list. */
  const places = new Map<string, number>();
  const place = (item: Source) => {
    if (!places.has(item.id)) places.set(item.id, places.size);
    return places.get(item.id) ?? 0;
  };
  const lesson = (id: string): Address => {
    const node = content.nodes.get(id);
    if (!node) throw new Error(`Unknown lesson "${id}"`);
    return { href: hrefOf(node), number: node.number, title: plain(node.title) };
  };
  const lab = (id: string): Address => {
    const found = content.labs.find((candidate) => candidate.id === id);
    if (!found) throw new Error(`Unknown lab "${id}"`);
    return { href: `/labs/${found.id}`, number: found.letter, title: found.title };
  };
  const statement = (entry: ArchitectureStatement) => ({
    text: entry.text,
    proof: proofOf(content, place, [entry]),
  });

  const parts = [...source.parts.values()].map((part): PartData => {
    const links = source.links.filter((link) => link.from === part.id || link.to === part.id);
    return {
      id: part.id,
      group: part.group,
      name: part.name,
      label: part.label ?? part.name,
      short: part.short,
      what: part.what.map(statement),
      why: statement(part.why),
      how: part.how.map(statement),
      works: links.map((link) => ({ part: link.from === part.id ? link.to : link.from, text: link.text })),
      worksProof: proofOf(content, place, links),
      lessons: part.lessons.map(lesson),
      labs: part.labs.map(lab),
    };
  });
  const flows = source.flows.map((flow) => ({
    ...flow,
    steps: flow.steps.map(({ title, text, parts: lit, lines, ...entry }) => ({
      title,
      text,
      parts: lit,
      lines,
      proof: proofOf(content, place, [entry]),
    })),
    lessons: flow.lessons.map(lesson),
  }));
  return {
    groups: source.groups,
    parts,
    views: source.views,
    flows,
    scale: source.scale,
    limits: source.limits,
    sources: [...places.keys()].flatMap((id) => {
      const found = content.sources.get(id);
      return found ? [{ title: found.title, href: sourceUrl(found) }] : [];
    }),
  };
}

/** What stands behind one or more sentences: labels, links, and whether we simplified. */
export function proofOf(
  content: Pick<Content, "claims" | "sources" | "runs" | "examples">,
  place: (source: Source) => number,
  entries: Pick<ArchitectureStatement, "claims" | "sources" | "simplified">[],
): Proof {
  const claims = entries
    .flatMap((entry) => entry.claims)
    .flatMap((id): Claim[] => {
      const claim = content.claims.get(id);
      return claim ? [claim] : [];
    });
  const evidence = claims.flatMap((claim) => claim.evidence);
  const sources = [
    ...entries.flatMap((entry) => entry.sources),
    ...evidence.flatMap((entry) => entry.source ?? []),
  ].flatMap((id): Source[] => {
    const found = content.sources.get(id);
    return found ? [found] : [];
  });
  const levels = new Set(claims.flatMap(claimLevels));
  for (const source of sources) {
    if (source.kind === "source-code" || source.kind === "test") levels.add("source-verified");
    if (source.kind === "docs" || source.kind === "release-note") levels.add("documented");
  }
  const runs = evidence.flatMap((entry) => {
    const run = entry.run ? content.runs.get(entry.run) : undefined;
    return run ? [content.examples.get(run.example)?.title ?? run.example] : [];
  });
  return {
    levels: evidenceOrder.filter((level) => levels.has(level)),
    simplified: entries.some((entry) => entry.simplified),
    links: [...new Set(sources.map(place))],
    runs: [...new Set(runs)],
  };
}
