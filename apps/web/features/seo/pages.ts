import { isOpen } from "@/features/labs/LabPage";
import { scenariosOf } from "@/features/labs/server/scenarios";
import { hrefOf, isReadable, library } from "@/lib/content";
import { levelHref } from "@/lib/links";

export interface SitePage {
  path: string;
  changed?: string;
}

/** Every page that a search engine should know, each one once. */
export function sitePages(): SitePage[] {
  const { curriculum, order, lessons, labs, resolvedPaths } = library();
  const fixed = [
    "/",
    "/learn",
    "/labs",
    "/architecture",
    "/reference",
    "/reference/statements",
    "/reference/evidence",
    "/privacy",
  ];
  return [
    ...fixed.map((path) => ({ path })),
    ...curriculum.map((level) => ({ path: levelHref(level.id) })),
    ...resolvedPaths.map((path) => ({ path: `/learn/paths/${path.id}` })),
    ...order.flatMap((node) => {
      const lesson = lessons.get(node.id);
      if (!lesson || !isReadable(lesson)) return [];
      return [{ path: hrefOf(node), ...(lesson.lastVerified && { changed: lesson.lastVerified }) }];
    }),
    ...labs
      .filter(isOpen)
      .flatMap((lab) => [
        { path: `/labs/${lab.id}` },
        ...scenariosOf(lab.id).map((scenario) => ({ path: `/labs/${lab.id}/${scenario.id}` })),
      ]),
  ];
}
