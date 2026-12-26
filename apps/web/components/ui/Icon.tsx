import type { SVGProps } from "react";

/** Thin strokes with square ends, drawn on a 20 px grid. Always decorative. */
const paths = {
  "arrow-up-right": "M5.5 14.5l9-9M7 5.5h7.5V13",
  "arrow-right": "M3.5 10h13M11 4.5l5.5 5.5-5.5 5.5",
  "arrow-left": "M16.5 10h-13M9 4.5L3.5 10 9 15.5",
  asterisk: "M10 2v16M2 10h16M4.3 4.3l11.4 11.4M15.7 4.3L4.3 15.7",
  search: "M13.5 13.5L17.5 17.5M8.75 15a6.25 6.25 0 100-12.5 6.25 6.25 0 000 12.5z",
  menu: "M3 7.5h14M8 12.5h9",
  plus: "M10 4v12M4 10h12",
  minus: "M4 10h12",
  "arrow-down": "M10 3.5v13M4.5 11l5.5 5.5 5.5-5.5",
  "arrow-up": "M10 16.5v-13M4.5 9L10 3.5 15.5 9",
  sun: "M10 13.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM10 2v1.5M10 16.5V18M2 10h1.5M16.5 10H18M4.3 4.3l1.1 1.1M14.6 14.6l1.1 1.1M15.7 4.3l-1.1 1.1M5.4 14.6l-1.1 1.1",
  moon: "M16.8 12.2A7.2 7.2 0 017.8 3.2 7.2 7.2 0 1016.8 12.2z",
  close: "M4.5 4.5l11 11M15.5 4.5l-11 11",
  check: "M3.5 10.5l4 4 9-9.5",
  chevron: "M5 7.5l5 5 5-5",
  document: "M5 2.5h7l3 3v12H5zM7.5 9h5M7.5 12.5h5",
  code: "M7 5.5L2.5 10 7 14.5M13 5.5l4.5 4.5-4.5 4.5",
  run: "M4 3.5h12v13H4zM8.5 7l4 3-4 3z",
  model: "M10 17.5a7.5 7.5 0 100-15 7.5 7.5 0 000 15zM10 13a3 3 0 100-6 3 3 0 000 6z",
  unknown: "M7 7.5a3 3 0 115 2.2c-1.2.9-2 1.4-2 2.8M10 15.5v1",
  planned: "M10 17.5a7.5 7.5 0 100-15 7.5 7.5 0 000 15zM10 5.5V10l3 2",
  database:
    "M3.5 5c0-1.4 2.9-2.5 6.5-2.5s6.5 1.1 6.5 2.5-2.9 2.5-6.5 2.5S3.5 6.4 3.5 5zM3.5 5v10c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5V5M3.5 10c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5",
  mixed: "M10 2.5v15M10 17.5a7.5 7.5 0 100-15M10 2.5a7.5 7.5 0 000 15",
} as const;

export type IconName = keyof typeof paths;

interface IconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: IconName;
  size?: number;
}

export function Icon({ name, size = 16, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={(1.5 * 20) / Math.max(size, 16)}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path d={paths[name]} />
    </svg>
  );
}
