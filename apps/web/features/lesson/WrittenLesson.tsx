import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { TextLink } from "@/components/ui/Actions";
import { Art } from "@/components/ui/Art";
import { audienceLabel, ModePill, Pill, StatusPill } from "@/components/ui/Pill";
import { Hero } from "@/components/ui/Section";
import { RichText } from "@/components/ui/Text";
import type { Tone } from "@/components/ui/tone";
import { UpNext } from "@/components/ui/UpNext";
import { artOf, tintAt } from "@/features/curriculum/look";
import { EvidenceSummary } from "@/features/evidence/EvidenceSummary";
import { SourceList } from "@/features/evidence/SourceList";
import { LessonTracker } from "@/features/progress/LessonTracker";
import { CompleteLesson } from "@/features/progress/ProgressMarks";
import { hrefOf, library, type LessonPlace } from "@/lib/content";
import { formatDate, plain, twoDigits } from "@/lib/text";
import { isOnShow } from "@lab/content-schema";
import { lessonSources, type LoadedLesson } from "@lab/content-schema/node";
import { compileLesson } from "./compile";
import { GoodToKnow, LessonLinks, LevelDisclosure, Outcomes } from "./LessonParts";
import { LessonPlayer, ReadingChoice } from "./LessonPlayer";
import styles from "./Lesson.module.css";
import { lessonComponents } from "./mdx";
import { SelfCheck } from "./SelfCheck";
import { Step, StepFrame } from "./Step";

interface Part {
  label: string;
  id: string;
  title: string;
  tone?: Tone;
  content: ReactNode;
}

/** The lesson template. The order of the parts is the same in every lesson. */
export async function WrittenLesson({ lesson, place }: { lesson: LoadedLesson; place?: LessonPlace }) {
  const content = library();
  const { curriculum } = content;
  const claims = lesson.claims.flatMap((id) => content.claims.get(id) ?? []);
  const sources = lessonSources(lesson, content).flatMap((id) => content.sources.get(id) ?? []);
  const { Body, headings } = await compileLesson(lesson.body ?? "");
  const labs = lesson.labs.flatMap((entry) => {
    const lab = content.labs.find((candidate) => candidate.id === entry.lab);
    return lab ? [{ lab, scenario: entry.scenario }] : [];
  });
  const href = place ? hrefOf(place.node) : `/dev/${lesson.id}`;
  const title = plain(lesson.title);
  const number = place?.node.number ?? "0";

  const parts: Part[] = [];
  if (lesson.limits.length > 0) {
    parts.push({
      label: "Limits",
      id: "limits",
      title: "Limits and trade-offs",
      tone: "soft",
      content: (
        <ul>
          {lesson.limits.map((limit) => (
            <li key={limit}>
              <RichText>{limit}</RichText>
            </li>
          ))}
        </ul>
      ),
    });
  }
  if (labs.length > 0) {
    parts.push({
      label: "Lab",
      id: "lab",
      title: "Try it",
      tone: "night",
      content: labs.map(({ lab, scenario }) => (
        <div key={lab.id} className={styles.lab}>
          <p>
            <strong>{lab.title}.</strong> {lab.teaches}.
          </p>
          {lab.status === "available" ? (
            <>
              <ModePill mode={lab.mode} />
              <TextLink href={`/labs/${lab.id}${scenario ? `/${scenario}` : ""}`}>Open the lab</TextLink>
            </>
          ) : (
            <Pill icon="planned" open>
              This lab isn’t open yet
            </Pill>
          )}
        </div>
      )),
    });
  }
  if (lesson.selfCheck.length > 0) {
    parts.push({
      label: "Self-check",
      id: "self-check",
      title: "Check yourself",
      tone: "mist",
      content: <SelfCheck questions={lesson.selfCheck} />,
    });
  }
  parts.push({
    label: "Sources",
    id: "sources",
    title: "Sources and further reading",
    tone: "soft",
    content: <SourceList sources={sources} />,
  });

  const steps = [
    { id: "start", title },
    ...headings,
    ...parts.map((part) => ({ id: part.id, title: part.title })),
    { id: "finish", title: "End of the lesson" },
  ];
  const note = place ? `${number} ${title}` : title;
  /** Every main heading of the text becomes a step in the same frame as the other parts. */
  const TextStep = ({ children, ...rest }: ComponentProps<"section"> & { "data-step"?: string }) => (
    <StepFrame id={rest["data-step"] ?? ""} label="01 / Explanation" note={note}>
      {children}
    </StepFrame>
  );

  return (
    <article className={styles.lesson}>
      <LessonTracker lesson={{ id: lesson.id, href, number, title }} />
      <div id="start" data-step="start" tabIndex={-1} className={styles.start}>
        <Hero
          compact
          tone={tintAt(place ? curriculum.indexOf(place.level) : 0)}
          label={place ? `${number} / ${place.moduleTitle}` : "Development only"}
          note={lesson.lastVerified ? `Last verified ${formatDate(lesson.lastVerified)}` : "Not reviewed yet"}
          title={title}
          lead={lesson.question}
          art={<Art name={place ? artOf(place.level.id) : "code"} size={200} />}
        >
          {lesson.status === "in-review" ? (
            <p className={styles.review}>
              <strong>Awaiting second check.</strong> The statements were checked once against their sources,
              and every example marked “Tested” was run.
            </p>
          ) : null}
          {lesson.secondReview ? (
            <p className={styles.review}>
              {lesson.secondReview.by === "ai" ? (
                <>
                  <strong>Verified against the docs and the source code.</strong> Every source is linked in{" "}
                  <a href="#sources">Sources and further reading</a>, and{" "}
                  <Link href="/reference/evidence#checks">How we check</Link> says more.
                </>
              ) : (
                <>
                  <strong>Reviewed by {lesson.secondReview.name}</strong> on{" "}
                  {formatDate(lesson.secondReview.on)}, after a first check against the sources.
                </>
              )}
            </p>
          ) : null}
          <ReadingChoice />
          <div className={styles.opening}>
            <Outcomes outcomes={lesson.outcomes} />
            <GoodToKnow
              items={[
                {
                  term: "For",
                  content: (
                    <>
                      <Pill>{audienceLabel(lesson.audience)}</Pill> <StatusPill status={lesson.status} />
                    </>
                  ),
                },
                { term: "Builds on", content: <LessonLinks ids={lesson.prerequisites} none="Nothing." /> },
                {
                  term: "Evidence",
                  content: <EvidenceSummary claims={claims} />,
                },
              ]}
            />
          </div>
        </Hero>
      </div>
      <Body
        components={{
          ...lessonComponents,
          section: TextStep,
          h2: (props: ComponentProps<"h2">) => <h2 {...props} className={styles.stepTitle} tabIndex={-1} />,
          div: ({
            "data-step-text": text,
            ...props
          }: ComponentProps<"div"> & { "data-step-text"?: string }) => (
            <div {...props} className={text === undefined ? props.className : styles.prose} />
          ),
        }}
      />
      {parts.map((part, index) => (
        <Step
          key={part.id}
          id={part.id}
          label={`${twoDigits(index + 2)} / ${part.label}`}
          note={note}
          tone={part.tone}
          title={part.title}
        >
          {part.content}
        </Step>
      ))}
      <Step
        id="finish"
        label={`${twoDigits(parts.length + 2)} / Finish`}
        note={note}
        tone="night"
        title="End of the lesson"
        light="Keep it, or read it again"
      >
        {isOnShow(lesson.status) || lesson.dev ? (
          <CompleteLesson id={lesson.id} revision={lesson.revision} />
        ) : null}
      </Step>
      {place ? (
        <div data-step="finish">
          <LevelDisclosure place={place} />
          {place.next ? (
            <UpNext
              href={hrefOf(place.next)}
              label={`Next lesson / ${place.next.number}`}
              title={plain(place.next.title)}
            />
          ) : null}
        </div>
      ) : null}
      <LessonPlayer steps={steps} lesson={{ id: lesson.id, href, number, title }} />
    </article>
  );
}
