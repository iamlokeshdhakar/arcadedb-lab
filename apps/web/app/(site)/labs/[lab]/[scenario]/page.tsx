import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isOpen, LabPage } from "@/features/labs/LabPage";
import { scenariosOf } from "@/features/labs/server/scenarios";
import { library } from "@/lib/content";
import { pageMetadata } from "@/lib/site";

type Props = PageProps<"/labs/[lab]/[scenario]">;

export const dynamicParams = false;

export function generateStaticParams() {
  return library()
    .labs.filter(isOpen)
    .flatMap((lab) => scenariosOf(lab.id).map((scenario) => ({ lab: lab.id, scenario: scenario.id })));
}

const find = async (params: Props["params"]) => {
  const { lab: id, scenario: name } = await params;
  const lab = library().labs.find((candidate) => candidate.id === id);
  const scenario = scenariosOf(id).find((candidate) => candidate.id === name);
  return lab && scenario ? { lab, scenario } : null;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await find(params);
  return found
    ? pageMetadata({
        title: `${found.scenario.title}, ${found.lab.title}`,
        description: found.scenario.goal,
        path: `/labs/${found.lab.id}/${found.scenario.id}`,
      })
    : {};
}

/** The same lab, opened at one scenario. Lessons link here. */
export default async function ScenarioPage({ params }: Props) {
  const found = await find(params);
  if (!found) notFound();
  return <LabPage lab={found.lab} first={found.scenario.id} />;
}
