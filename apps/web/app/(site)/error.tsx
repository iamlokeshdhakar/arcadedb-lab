"use client";

import { PrimaryButton } from "@/components/ui/Actions";
import { Hero } from "@/components/ui/Section";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <Hero
      label="Something broke"
      title="This page didn’t load"
      light="Your progress is safe"
      lead="It is kept in this browser. Try the page again."
    >
      <PrimaryButton onClick={reset}>Try again</PrimaryButton>
    </Hero>
  );
}
