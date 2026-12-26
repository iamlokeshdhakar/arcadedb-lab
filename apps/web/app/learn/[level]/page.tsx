import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LevelView } from "@/features/curriculum/LevelView";
import { library } from "@/lib/content";

type Props = PageProps<"/learn/[level]">;

export const dynamicParams = false;

export function generateStaticParams() {
  return library()
    .curriculum.filter((level) => level.kind === "level")
    .map((level) => ({ level: level.id }));
}

const find = async (params: Props["params"]) => {
  const { level: id } = await params;
  return library().curriculum.find((level) => level.id === id && level.kind === "level");
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const level = await find(params);
  return level ? { title: `Level ${level.number}: ${level.title}`, description: level.outcome } : {};
}

export default async function LevelPage({ params }: Props) {
  const level = await find(params);
  if (!level) notFound();
  return <LevelView level={level} />;
}
