import "server-only";
import * as runtime from "react/jsx-runtime";
import { evaluate } from "@mdx-js/mdx";
import type { MDXContent } from "mdx/types";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";

export interface Heading {
  id: string;
  title: string;
}

interface HastNode {
  type: string;
  tagName?: string;
  /** Set on components in the text. */
  name?: string | null;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

const textOf = (node: HastNode): string => node.value ?? (node.children ?? []).map(textOf).join("");

/** Components that draw a block. HTML does not allow one inside a paragraph. */
const blocks = new Set(["Claim", "Example", "Diagram", "Insight", "Screenshot", "EvidenceLegend"]);

/** A block written in the middle of a sentence turns its paragraph into a plain container. */
function unwrapBlocks(node: HastNode) {
  for (const child of node.children ?? []) unwrapBlocks(child);
  if (node.tagName === "p" && node.children?.some((child) => child.name && blocks.has(child.name))) {
    node.tagName = "div";
  }
}

const element = (tagName: string, properties: HastNode["properties"], children: HastNode[]): HastNode => ({
  type: "element",
  tagName,
  properties: properties ?? {},
  children,
});

/** Each main heading and the text below it become one step. Text before the first joins that one. */
function groupSteps(nodes: HastNode[]): HastNode[] {
  const steps: { heading: HastNode; content: HastNode[] }[] = [];
  const before: HastNode[] = [];
  for (const node of nodes) {
    if (node.type === "mdxjsEsm") continue;
    if (node.tagName === "h2") steps.push({ heading: node, content: [] });
    else (steps.at(-1)?.content ?? before).push(node);
  }
  steps[0]?.content.unshift(...before);
  if (steps.length === 0) {
    const heading = element("h2", { id: "explanation" }, [{ type: "text", value: "Explanation" }]);
    steps.push({ heading, content: before });
  }
  return steps.map(({ heading, content }) =>
    element("section", { dataStep: heading.properties?.id }, [
      heading,
      element("div", { dataStepText: "" }, content),
    ]),
  );
}

/**
 * Turns the text of a lesson into a component, together with its main headings.
 * It runs while pages are built, so readers never download the compiler.
 */
export async function compileLesson(source: string): Promise<{ Body: MDXContent; headings: Heading[] }> {
  const headings: Heading[] = [];
  const collect = () => (tree: HastNode) => {
    unwrapBlocks(tree);
    const steps = groupSteps(tree.children ?? []);
    // Imports and exports are only allowed at the top.
    tree.children = [...(tree.children ?? []).filter((node) => node.type === "mdxjsEsm"), ...steps];
    for (const { children: [heading] = [] } of steps) {
      if (heading)
        headings.push({ id: String(heading.properties?.id), title: textOf(heading).replace(/\.$/, "") });
    }
  };
  const { default: Body } = await evaluate(source, {
    ...runtime,
    remarkPlugins: [remarkGfm],
    rehypePlugins: [rehypeSlug, collect],
  });
  return { Body, headings };
}
