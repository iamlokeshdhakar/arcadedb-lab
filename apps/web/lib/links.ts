/** The source-code track has its own address. Everything else lives under /learn. */
export const sourceTrack = "source-code";

export function levelHref(levelId: string): string {
  return levelId === sourceTrack ? "/source" : `/learn/${levelId}`;
}

export function lessonHref(levelId: string, lessonId: string): string {
  return `${levelHref(levelId)}/${lessonId}`;
}

export const mainSections = [
  { href: "/", label: "Home" },
  { href: "/learn", label: "Learn" },
  { href: "/labs", label: "Labs" },
  { href: "/architecture", label: "Architecture" },
  { href: "/source", label: "Source" },
  { href: "/reference", label: "Reference" },
] as const;

/** Lessons have a bar of their own in place of the main one. */
export function isLessonPage(pathname: string): boolean {
  return /^\/(learn\/(?!paths\/)[^/]+|source|dev)\/[^/]+$/.test(pathname);
}

export function isCurrentSection(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
