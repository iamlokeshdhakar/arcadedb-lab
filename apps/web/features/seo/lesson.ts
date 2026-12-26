import { hrefOf, library, type LessonPlace } from "@/lib/content";
import { levelHref } from "@/lib/links";
import { absolute, pageMetadata, shorten, siteName, siteUrl } from "@/lib/site";
import { plain } from "@/lib/text";

/** The question of the lesson, then what a reader can do after it. */
function describe({ lesson }: LessonPlace): string {
  const outcomes = lesson.outcomes.map((outcome) => outcome.replace(/\.$/, "")).join(". ");
  return plain(`${lesson.question ? `${lesson.question} ` : ""}${outcomes}.`);
}

export const lessonMetadata = (place: LessonPlace) =>
  pageMetadata({
    title: plain(place.lesson.title),
    description: describe(place),
    path: hrefOf(place.node),
    article: true,
  });

export function lessonData(place: LessonPlace): Record<string, unknown> {
  const { lesson, level, node } = place;
  const url = absolute(hrefOf(node));
  const trail = [
    ["Learn", absolute("/learn")],
    [level.title, absolute(levelHref(level.id))],
    [plain(lesson.title), url],
  ];
  return {
    "@graph": [
      {
        "@type": "LearningResource",
        name: plain(lesson.title),
        description: shorten(describe(place)),
        url,
        inLanguage: "en",
        learningResourceType: "Lesson",
        educationalLevel: lesson.audience,
        teaches: lesson.outcomes.map(plain),
        about: { "@type": "SoftwareApplication", name: "ArcadeDB", softwareVersion: library().version.id },
        isPartOf: { "@type": "WebSite", name: siteName, url: siteUrl },
        ...(lesson.lastVerified && { dateModified: lesson.lastVerified }),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: trail.map(([name, item], index) => ({
          "@type": "ListItem",
          position: index + 1,
          name,
          item,
        })),
      },
    ],
  };
}
