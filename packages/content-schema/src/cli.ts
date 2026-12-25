import { resolve } from "node:path";
import { loadArchitecture } from "./architecture.ts";
import { buildCurriculum } from "./curriculum.ts";
import { ContentError, loadContent } from "./load.ts";

const root = resolve(process.argv[2] ?? process.env.CONTENT_DIR ?? "content");

try {
  loadContent(root, { includeDev: true });
  const content = loadContent(root);
  const architecture = loadArchitecture(root, content);
  const curriculum = buildCurriculum(content);
  const modules = curriculum.flatMap((level) => level.modules);
  const lessons = curriculum.flatMap((level) => level.lessons);
  const count = (status: string) => lessons.filter((lesson) => lesson.status === status).length;
  console.log(
    `Content is valid: ${curriculum.length} levels and tracks, ${modules.length} modules, ` +
      `${lessons.length} lessons (${count("published")} published, ${count("in-review")} in review), ${content.labs.length} labs, for ArcadeDB ${content.version.id}.`,
  );
  console.log(
    `Architecture is valid: ${architecture.parts.size} parts, ${architecture.links.length} links, ` +
      `${architecture.views.length} views, ${architecture.flows.length} flows.`,
  );
} catch (error) {
  if (!(error instanceof ContentError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
