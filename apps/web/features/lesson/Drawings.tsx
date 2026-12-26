import { Icon } from "@/components/ui/Icon";
import styles from "./Drawings.module.css";

/** Everything here is drawn inside <Diagram>, which says the same in words. */

interface Box {
  text: string;
  note?: string;
  /** "strong" is the part the text is about. "gone" is what does not exist or was undone. */
  tone?: "strong" | "gone";
}

interface Row {
  label: string;
  boxes: (string | Box)[];
}

/** Boxes in rows, read from top to bottom. An arrow leads from each row to the next. */
export function Layers({ rows, arrows = true }: { rows: Row[]; arrows?: boolean }) {
  return (
    <div className={styles.layers} data-arrows={arrows}>
      {rows.map((row, index) => (
        <div key={row.label}>
          {index > 0 && arrows ? (
            <span className={styles.arrow}>
              <Icon name="arrow-down" size={18} />
            </span>
          ) : null}
          <div className={styles.row}>
            <span className={styles.label}>{row.label}</span>
            <span className={styles.boxes}>
              {row.boxes.map((entry) => {
                const box = typeof entry === "string" ? { text: entry } : entry;
                return (
                  <span key={box.text} className={styles.box} data-tone={box.tone}>
                    {box.text}
                    {box.note ? <small>{box.note}</small> : null}
                  </span>
                );
              })}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

/** The same small trip in four models. */
export function FourModels() {
  return (
    <div className={styles.models}>
      <div>
        <span className={styles.label}>Relational</span>
        <span className={styles.grid}>
          <b>trip</b>
          <b>traveller</b>
          <span>1</span>
          <span>Asha</span>
        </span>
        <span className={styles.grid}>
          <b>trip</b>
          <b>city</b>
          <span>1</span>
          <span>Pune</span>
          <span>1</span>
          <span>Goa</span>
        </span>
      </div>
      <div>
        <span className={styles.label}>Document</span>
        <span className={styles.document}>
          <span>traveller: Asha</span>
          <span>stops:</span>
          <span className={styles.nested}>
            <span>city: Pune</span>
          </span>
          <span className={styles.nested}>
            <span>city: Goa</span>
          </span>
        </span>
      </div>
      <div>
        <span className={styles.label}>Graph</span>
        <svg viewBox="0 0 220 140" className={styles.graph}>
          <path d="M62 60L158 28M62 74L158 108" />
          <circle cx="36" cy="67" r="28" />
          <circle cx="184" cy="26" r="24" />
          <circle cx="184" cy="112" r="24" />
          <text x="36" y="71">
            Asha
          </text>
          <text x="184" y="30">
            Pune
          </text>
          <text x="184" y="116">
            Goa
          </text>
          <text x="108" y="72">
            Visited
          </text>
        </svg>
      </div>
      <div>
        <span className={styles.label}>Key-value</span>
        <span className={styles.pair}>
          <span className={styles.box}>asha:last-city</span>
          <Icon name="arrow-right" size={18} />
          <span className={styles.box}>Goa</span>
        </span>
      </div>
    </div>
  );
}

interface NetworkNode {
  id: string;
  text: string;
  /** The middle of the box, in a drawing that is 320 wide. */
  x: number;
  y: number;
  tone?: "strong" | "gone";
}

interface NetworkEdge {
  from: string;
  to: string;
  text?: string;
  tone?: "strong" | "gone";
}

const half = { width: 42, height: 19 };

/** Where the line from the middle of a box to another point leaves the box. */
function border(from: NetworkNode, to: NetworkNode) {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const scale = 1 / Math.max(Math.abs(dx) / (half.width + 3), Math.abs(dy) / (half.height + 3), 1);
  return { x: from.x + dx * scale, y: from.y + dy * scale };
}

/** Vertices as boxes and edges as arrows. The labels sit on the first third of an edge, where edges rarely cross. */
export function Network({
  nodes,
  edges,
  height = 200,
}: {
  nodes: NetworkNode[];
  edges: NetworkEdge[];
  height?: number;
}) {
  const find = (id: string) => {
    const node = nodes.find((candidate) => candidate.id === id);
    if (!node) throw new Error(`The drawing has no box "${id}"`);
    return node;
  };
  return (
    <svg viewBox={`0 0 320 ${height}`} className={styles.network}>
      {edges.map((edge) => {
        const [a, b] = [find(edge.from), find(edge.to)];
        const [start, end] = [border(a, b), border(b, a)];
        const angle = Math.atan2(end.y - start.y, end.x - start.x);
        const wing = (turn: number) =>
          `${(end.x - 8 * Math.cos(angle + turn)).toFixed(1)} ${(end.y - 8 * Math.sin(angle + turn)).toFixed(1)}`;
        const at = { x: start.x + (end.x - start.x) * 0.36, y: start.y + (end.y - start.y) * 0.36 };
        return (
          <g key={`${edge.from}-${edge.to}-${edge.text ?? ""}`} data-tone={edge.tone}>
            <path
              d={`M${start.x} ${start.y}L${end.x} ${end.y}M${wing(0.45)}L${end.x} ${end.y}L${wing(-0.45)}`}
            />
            {edge.text ? (
              <text x={at.x} y={at.y + 4}>
                {edge.text}
              </text>
            ) : null}
          </g>
        );
      })}
      {nodes.map((node) => (
        <g key={node.id} data-tone={node.tone} className={styles.node}>
          <rect
            x={node.x - half.width}
            y={node.y - half.height}
            width={half.width * 2}
            height={half.height * 2}
            rx={6}
          />
          <text x={node.x} y={node.y + 4}>
            {node.text}
          </text>
        </g>
      ))}
    </svg>
  );
}
