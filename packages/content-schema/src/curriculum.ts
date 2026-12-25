import type { Content, LoadedLesson } from "./load.ts";
import type { LearningPath, LessonStatus } from "./schemas.ts";

export interface LessonNode {
  id: string;
  /** Display number such as "4.3.1". It comes from the position and may change. */
  number: string;
  title: string;
  status: LessonStatus;
  audience: LoadedLesson["audience"];
  levelId: string;
  moduleId: string;
}

export interface ModuleNode {
  id: string;
  number: string;
  title: string;
  lessons: LessonNode[];
}

export interface LevelNode {
  id: string;
  number: string;
  kind: "level" | "track";
  title: string;
  outcome: string;
  tagline?: string | undefined;
  completionCheck: string;
  buildsOn: string[];
  modules: ModuleNode[];
  lessons: LessonNode[];
}

/** Turns the content files into an ordered, numbered tree. */
export function buildCurriculum(content: Content): LevelNode[] {
  const entries = [
    ...content.index.levels.map((id, position) => ({
      id,
      number: String(position + 1),
      kind: "level" as const,
    })),
    ...content.index.tracks.map((track) => ({
      id: track.id,
      number: track.letter,
      kind: "track" as const,
    })),
  ];
  return entries.flatMap((entry) => {
    const level = content.levels.get(entry.id);
    if (!level) return [];
    const modules = level.modules.map((module, moduleIndex): ModuleNode => {
      const moduleNumber = `${entry.number}.${moduleIndex + 1}`;
      return {
        id: module.id,
        number: moduleNumber,
        title: module.title,
        lessons: module.lessons.flatMap((id, lessonIndex) => {
          const lesson = content.lessons.get(id);
          if (!lesson) return [];
          return [
            {
              id,
              number: `${moduleNumber}.${lessonIndex + 1}`,
              title: lesson.title,
              status: lesson.status,
              audience: lesson.audience,
              levelId: level.id,
              moduleId: module.id,
            },
          ];
        }),
      };
    });
    return [
      {
        ...entry,
        title: level.title,
        tagline: level.tagline,
        outcome: level.outcome,
        completionCheck: level.completionCheck,
        buildsOn: level.buildsOn,
        modules,
        lessons: modules.flatMap((module) => module.lessons),
      },
    ];
  });
}

export interface ResolvedPath extends LearningPath {
  lessons: LessonNode[];
  /** Lessons that this path builds on but does not contain. */
  skipped: LessonNode[];
}

export function resolvePath(content: Content, curriculum: LevelNode[], path: LearningPath): ResolvedPath {
  const all = curriculum.flatMap((level) => level.lessons);
  const lessons = path.route.flatMap((step) => {
    if ("level" in step) return all.filter((lesson) => lesson.levelId === step.level);
    if ("module" in step) {
      return all.filter((lesson) => `${lesson.levelId}/${lesson.moduleId}` === step.module);
    }
    return all.filter((lesson) => lesson.id === step.lesson);
  });
  const included = new Set(lessons.map((lesson) => lesson.id));
  const needed = new Set(lessons.flatMap((lesson) => content.lessons.get(lesson.id)?.prerequisites ?? []));
  return {
    ...path,
    lessons,
    skipped: all.filter((lesson) => needed.has(lesson.id) && !included.has(lesson.id)),
  };
}
