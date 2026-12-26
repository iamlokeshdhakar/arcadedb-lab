import type { Metadata } from "next";
import { PrimaryLink } from "@/components/ui/Actions";
import { Hero } from "@/components/ui/Section";
import { AppShell } from "@/features/shell/AppShell";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <AppShell>
      <Hero
        label="Page not found"
        title="This page isn’t here"
        light="The levels are"
        lead="The address may have changed. The search finds every lesson by its title."
      >
        <PrimaryLink href="/learn">Browse the levels</PrimaryLink>
      </Hero>
    </AppShell>
  );
}
