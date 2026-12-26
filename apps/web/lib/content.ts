import "server-only";
import { resolve } from "node:path";
import { cache } from "react";
import {
  buildCurriculum,
  loadContent,
  resolvePath,
  type Content,
  type LessonNode,
  type LevelNode,
  type LoadedLesson,
  type ResolvedPath,
} from "@lab/content-schema/node";
import { isOnShow } from "@lab/content-schema";
import { lessonHref } from "./links";

export const showDevContent =
  process.env.NODE_ENV === "development" || process.env.LAB_SHOW_DEV_CONTENT === "1";

export interface Library extends Content {
  curriculum: LevelNode[];
  /** Every lesson of the curriculum, in teaching order. */
  order: LessonNode[];
  nodes: Map<string, LessonNode>;
  resolvedPaths: ResolvedPath[];
}

let cached: Library | undefined;

/**
 * Reads and checks the content folder. A problem stops the build with a full list.
 * A build reads it once. In development each request reads it again, so that edits show.
 */
export const library = cache((): Library => {
  if (cached && process.env.NODE_ENV !== "development") return cached;
  const root = resolve(/* turbopackIgnore: true */ process.cwd(), process.env.CONTENT_DIR ?? "../../content");
  const content = loadContent(root, { includeDev: showDevContent });
  const curriculum = buildCurriculum(content);
  const order = curriculum.flatMap((level) => level.lessons);
  cached = {
    ...content,
    curriculum,
    order,
    nodes: new Map(order.map((lesson) => [lesson.id, lesson])),
    resolvedPaths: content.paths.map((path) => resolvePath(content, curriculum, path)),
  };
  return cached;
});

export interface LessonPlace {
  lesson: LoadedLesson;
  node: LessonNode;
  level: LevelNode;
  moduleTitle: string;
  previous: LessonNode | null;
  next: LessonNode | null;
}

export function findLesson(levelId: string, lessonId: string): LessonPlace | null {
  const { lessons, nodes, order, curriculum } = library();
  const lesson = lessons.get(lessonId);
  const node = nodes.get(lessonId);
  const level = curriculum.find((candidate) => candidate.id === levelId);
  if (!lesson || !node || !level || node.levelId !== levelId) return null;
  const position = order.indexOf(node);
  return {
    lesson,
    node,
    level,
    moduleTitle: level.modules.find((module) => module.id === node.moduleId)?.title ?? "",
    previous: order[position - 1] ?? null,
    next: order[position + 1] ?? null,
  };
}

/** True when a lesson's text may be shown. Drafts stay hidden outside development. */
export function isReadable(lesson: Pick<LoadedLesson, "status" | "body">): boolean {
  if (lesson.body === null) return false;
  return isOnShow(lesson.status) || showDevContent;
}

export function hrefOf(node: LessonNode): string {
  return lessonHref(node.levelId, node.id);
}
