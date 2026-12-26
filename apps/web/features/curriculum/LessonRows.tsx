import { audienceLabel, Pill, StatusPill } from "@/components/ui/Pill";
import { Row, Rows } from "@/components/ui/Rows";
import { RichText } from "@/components/ui/Text";
import { LessonMark } from "@/features/progress/ProgressMarks";
import { hrefOf, library } from "@/lib/content";
import { plain } from "@/lib/text";
import type { LessonNode } from "@lab/content-schema/node";

export function LessonRows({ nodes, label }: { nodes: LessonNode[]; label: string }) {
  const { lessons } = library();
  return (
    <Rows label={label}>
      {nodes.map((node) => {
        const lesson = lessons.get(node.id);
        return (
          <Row
            key={node.id}
            large
            href={hrefOf(node)}
            number={node.number}
            title={plain(node.title)}
            text={<RichText>{`${lesson?.outcomes[0] ?? ""}.`}</RichText>}
            aside={
              <>
                <LessonMark id={node.id} revision={lesson?.revision ?? 1} />
                <Pill>{audienceLabel(node.audience)}</Pill>
                <StatusPill status={node.status} />
              </>
            }
          />
        );
      })}
    </Rows>
  );
}
