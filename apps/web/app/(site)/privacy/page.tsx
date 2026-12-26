import { TextLink } from "@/components/ui/Actions";
import { Hero, Section } from "@/components/ui/Section";
import styles from "../reference/evidence/evidence.module.css";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Privacy",
  description:
    "What ArcadeDB Lab saves in your browser, how visits are counted, and how the lessons are made.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <>
      <Hero
        compact
        label="Privacy"
        note="No account needed"
        title="What we keep"
        light="And what we don’t"
        lead="You can use every page without an account, and we never ask for your name."
      />
      <Section id="device" label="01 / Your browser" title="On your device" light="It stays there">
        <ul className={styles.rules}>
          <li>Your progress and your display settings are saved in this browser only.</li>
          <li>Clear the data of this site in your browser, and both are gone.</li>
        </ul>
      </Section>
      <Section
        id="visits"
        tone="soft"
        label="02 / Visits"
        title="Counting visits"
        light="Without cookies"
        aside={
          <TextLink href="https://vercel.com/docs/analytics/privacy-policy">Vercel’s privacy notes</TextLink>
        }
      >
        <ul className={styles.rules}>
          <li>This site uses Vercel Web Analytics to see which pages people read.</li>
          <li>
            It records the page, the time, the site you came from, your rough location, and your kind of
            device, system and browser.
          </li>
          <li>It uses no third-party cookies, and Vercel says the records aren’t tied to a person.</li>
        </ul>
      </Section>
      <Section
        id="lessons"
        label="03 / Content"
        title="How the lessons are made"
        light="With sources"
        aside={<TextLink href="/reference/evidence#checks">How we check</TextLink>}
      >
        <ul className={styles.rules}>
          <li>The lessons are verified against the official ArcadeDB docs and the source code.</li>
          <li>They were written and checked with the help of AI. Each lesson links its sources.</li>
        </ul>
      </Section>
    </>
  );
}
