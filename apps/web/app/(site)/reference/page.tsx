import { Row, Rows } from "@/components/ui/Rows";
import { Hero, Section } from "@/components/ui/Section";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "ArcadeDB reference",
  description:
    "Statements to copy, the parts of ArcadeDB on one map, and what the evidence labels of the lessons mean.",
  path: "/reference",
});

export default function ReferencePage() {
  return (
    <>
      <Hero
        label="The reference"
        note="For every lesson"
        title="Look it up"
        light="Then carry on"
        lead="What you come back for: statements to copy, the parts of ArcadeDB, and what our labels mean."
      />
      <Section id="pages" tone="soft" label="01 / Pages" title="Three places to look">
        <Rows label="Reference pages">
          <Row
            large
            href="/reference/statements"
            number="01"
            title="Statements to copy"
            text="Create, read, change, connect, check. Each one with the lesson that explains it."
          />
          <Row
            large
            href="/architecture"
            number="02"
            title="The parts of ArcadeDB"
            text="What each part is, what it does and what it works with, on one map."
          />
          <Row
            large
            href="/reference/evidence"
            number="03"
            title="Evidence labels"
            text="What “Documented”, “Source verified” and “Tested” mean here."
          />
        </Rows>
      </Section>
    </>
  );
}
