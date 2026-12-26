import type { Tone } from "@/components/ui/tone";

/** Each group has a color and a sign, so that nobody depends on the color. */
const groups: Record<string, { tone: Tone; path: string }> = {
  access: { tone: "paper", path: "M2.5 10h9M8 6.5l3.5 3.5L8 13.5M11.5 3.5h6v13h-6" },
  server: { tone: "mist", path: "M3 3.5h14v5H3zM3 11.5h14v5H3zM6 6h2M6 14h2" },
  query: { tone: "lilac", path: "M3.5 5l5 5-5 5M10.5 15.5h6" },
  data: {
    tone: "peach",
    path: "M5.5 8a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM14.5 9.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM8 17a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM7.9 5.9l4.2.7M6.1 8l1.3 4M13 9l-3.4 3.6",
  },
  index: { tone: "leaf", path: "M10 3v5M4.5 12V8h11v4M2.5 12h4v4.5h-4zM13.5 12h4v4.5h-4z" },
  transaction: { tone: "coral", path: "M3 6.5h13M13 3.5l3 3-3 3M17 13.5H4M7 10.5l-3 3 3 3" },
  storage: { tone: "mustard", path: "M3 6l7-3.5L17 6l-7 3.5zM3 10l7 3.5 7-3.5M3 14l7 3.5 7-3.5" },
  cluster: {
    tone: "soft",
    path: "M10 7a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM4.5 17a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM15.5 17a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM8.7 6.6l-3 5.6M11.3 6.6l3 5.6M7 14.5h6",
  },
};

export function toneOf(group: string): Tone {
  return groups[group]?.tone ?? "paper";
}

export function Sign({ group, size = 16 }: { group: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={size > 20 ? 1.2 : 1.6}
      strokeLinecap="square"
      aria-hidden="true"
      focusable="false"
    >
      <path d={groups[group]?.path} />
    </svg>
  );
}
