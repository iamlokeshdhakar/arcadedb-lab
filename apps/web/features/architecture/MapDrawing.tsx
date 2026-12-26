import { planMap } from "./geometry";
import styles from "./Home.module.css";
import type { ArchitectureData } from "./types";

/** The first view of the map without its words. A picture for the home page, and nothing more. */
export function MapDrawing({ data }: { data: ArchitectureData }) {
  const view = data.views[0];
  if (!view) return null;
  const plan = planMap(view, 900);
  return (
    <svg
      viewBox={`0 0 ${plan.width} ${plan.height}`}
      className={styles.drawing}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
      focusable="false"
    >
      {plan.lines.map((line) => (
        <path key={line.name} d={line.path} />
      ))}
      {plan.nodes.map((node, index) => (
        <rect
          key={node.id}
          x={node.x}
          y={node.y}
          width={node.width}
          height={node.height}
          rx="10"
          className={index % 5 === 2 ? styles.full : undefined}
        />
      ))}
    </svg>
  );
}
