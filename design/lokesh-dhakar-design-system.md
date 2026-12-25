# Lokesh Dhakar design system

The rules behind https://lokeshdhakar.in/, written so that any new product can be built to look and sound like it.
Version 1.0, 22 December 2026.

**How to use it.** Read sections 1 and 2 first. Paste the CSS from section 3 into the project. Build with sections 4 to 9. Before you ship, run the checklist in section 11. If you hand this file to a developer or an AI tool, tell it: "Follow this file. Where it is silent, choose the quieter option."

**How the values were found.** The site's stylesheet could not be read, so nothing here is copied from its code. Values come from the live pages and carry one of three marks:

| Mark | Meaning | Trust |
|---|---|---|
| **M** | Measured from lossless screenshots at a 1440 px wide window. Fonts were identified by overlaying the real font files on the screenshots. | Colors exact to within 1 or 2 steps per channel, sizes to within about 1 px |
| **E** | Judged by eye from the live pages | Close, may be a little off |
| **R** | My recommendation, where the site is inconsistent or has no answer | Change it if you disagree |

---

## 1. The brand

**In one line:** calm, curious and precise. Big plain words, a lot of space, one square blue full stop.

**Personality**

| It is | It is not |
|---|---|
| Curious: opens with an idea or a question | Salesy: no superlatives, no "world-class" |
| Confident: says it once, very large | Loud: no exclamation marks, no emoji |
| Honest: states limits next to claims | Vague: numbers come with their context |
| Warm: "Good things start with a hello" | Corporate: no "solutions", no "leverage" |

**The name.** Always "Lokesh Dhakar". The display form is **Lokesh.** with the square blue stop.

### Voice

The signature sentence is a **pair**: two short statements, each with its own full stop. The second one turns, answers or softens the first.

- "A little curiosity. A lot of possibility."
- "Good ideas. Made real."
- "Curious mind. Builder at heart."
- "Many tools. One purpose."
- "Good decisions. Clear reasons."
- "Change the graph. Keep the trust."
- "The project stopped. The questions didn't."

Rules:

1. Headings are 2 to 6 words a line, in sentence case, and end with a full stop. Even a product name does: "Scope Seeker."
2. Body copy is first person, in short sentences and plain verbs: built, shipped, fixed, learned.
3. Say what is unfinished: "Values and timings below are illustrative", "NOT YET SHIPPED", "PAUSED / INCOMPLETE".
4. Small labels may be playful. Headings and body stay straight: "GOOD WORK IS A TEAM SPORT", "THE WORK BEHIND THE WORK".

**Microcopy for products** (R, written in the same voice):

| Moment | Write | Avoid |
|---|---|---|
| Primary action | "Let's talk", "Start a project", "Save changes" | "Submit", "Click here" |
| Empty state | "Nothing here yet. Start with one idea." | "No data found" |
| Loading | "Getting things ready." | "Please wait..." |
| Success | "Saved. You're good to go." | "Success!" |
| Error | "That didn't save. Check your connection and try again." | "Error 500" |
| Delete | "Delete this project? This can't be undone." | "Are you sure?" |
| Sign in | "Good to see you again." | "Welcome back, valued user!" |

---

## 2. Signature elements

These nine things make it recognisable. The first four are required in every product.

1. **The square stop.** A square full stop in cobalt on light, violet on dark. It ends the logo, the hero and the most important heading on a screen. Use one or two colored stops per screen. Other headings end in a stop of their own text color.
2. **The bold and light pair.** Two lines, same size. Line one is Manrope 700, line two says the turn in Manrope 400. The emphasis comes from the *weight change*, not from italics. The light line may also take the accent color.
3. **Numbered labels.** `01 / SELECTED WORK` in small spaced capitals at the left edge, and a quiet counter-label at the right edge: `A FEW THINGS I'VE BUILT`.
4. **Warm paper and warm black.** Never pure white or pure black as a page color.
5. **The diagonal arrow ↗.** On every link and action that leads somewhere. `↓` for scroll, `←` for back, `→` for flow and for hover on circle buttons.
6. **The circle arrow.** A thin outlined circle with one arrow in it, at the bottom right of cards, heroes and closing panels.
7. **The eight-arm asterisk ✳.** Drawn with thin strokes. It marks an idea or an insight.
8. **Hairlines.** Structure comes from 1 px lines and space, not from boxes and shadows.
9. **A slightly tilted object.** One playful card per page, rotated 3 to 12 degrees.

### Logo

- **Mark:** `ld.` in Manrope 800, lowercase, letter-spacing -0.09em, with a square stop. (M)
- **Size:** 34 px type in the header, 40 px in the footer. Minimum 24 px. (M, minimum is R)
- **Stop color:** cobalt on cream, stone, lilac and coral. Violet `#A89FF1` or pale lilac on dark. On a full cobalt background the stop is a light tint of the letters. (M)
- **Clear space:** at least the height of the "l" on every side. (R)
- **App icon:** `ld.` in cream on ink `#22221F`, or in ink on lilac `#C5C0ED`, with a 22% corner radius. (R)
- **Product names** follow the same recipe: lowercase, heavy, tight, square stop. The site already does this with "scope." and "easy task."
- Never stretch it, outline it, add an effect, or make the stop round.

---

## 3. Design tokens

Copy this block as it is.

```css
:root {
  /* Surfaces */
  --cream: #F2EEE7;          /* default page */
  --stone: #E8E6E0;          /* second light section */
  --paper: #FBFAF7;          /* floating nav, raised light surfaces */
  --night: #20201F;          /* dark section */
  --night-2: #292927;        /* panel on dark */
  --night-3: #2D2D2A;        /* tile on dark */
  --aubergine: #24232D;      /* primary button */
  --navy: #252845;           /* writing and notes, deep panels */

  /* Text on light */
  --ink: #22221F;
  --ink-2: #5E5D58;          /* body copy */
  --ink-3: #66625C;          /* small meta text */

  /* Text on dark */
  --on-dark: #F2EEE7;
  --on-dark-2: #C7C4BC;      /* body copy */
  --on-dark-3: #A19E97;      /* small meta text */

  /* Accents */
  --cobalt: #3149D8;         /* the brand accent, on light */
  --cobalt-deep: #2734A2;
  --violet: #A89FF1;         /* the same accent, on dark */
  --lilac: #C5C0ED;          /* large soft fills */
  --lilac-pale: #D6D1EF;     /* arrow circle inside the button */
  --mist: #DADBF1;           /* pale lavender section */

  /* Project colors: one per project, never two together */
  --coral: #FFAB95;
  --leaf: #C8DB9B;
  --mustard: #E9CB87;
  --plum: #7D5669;
  --peach: #F3C7AA;
  --ember: #E66545;          /* stop on mustard only */

  /* Lines */
  --line: #C9C4BC;           /* on cream and stone */
  --line-dark: #52524C;      /* on night */
  --line-mist: #9C9DB3;      /* on mist */
  --line-field: #8A857D;     /* form fields, 3:1 on cream */

  /* Status: not on the site, chosen to fit it */
  --ok: #4E6A1F;      --ok-bg: #C8DB9B;
  --warn: #7A5A10;    --warn-bg: #E9CB87;
  --error: #A93A1C;   --error-bg: #FFAB95;

  /* Type */
  --font-display: "Manrope", "Helvetica Neue", Arial, sans-serif;
  --font-text: "DM Sans", "Helvetica Neue", Arial, sans-serif;
  --font-serif: Georgia, "Times New Roman", serif;   /* long-form writing only */

  --size-wordmark: clamp(108px, 23.4vw, 380px);
  --size-hero: clamp(58px, 10vw, 160px);
  --size-section: clamp(60px, 9.6vw, 150px);
  --size-heading: clamp(44px, 6.5vw, 104px);
  --size-card: clamp(32px, 3.2vw, 48px);
  --size-lead: clamp(24px, 2.4vw, 36px);
  --size-tile: 22px;
  --size-body-l: 18px;
  --size-body: 16px;
  --size-ui: 13px;
  --size-label: 11px;

  --track-wordmark: -0.105em;
  --track-display: -0.075em;
  --track-heading: -0.067em;
  --track-card: -0.06em;
  --track-lead: -0.05em;
  --track-tile: -0.03em;
  --track-label: 0.08em;

  /* Space */
  --gutter: clamp(24px, 4vw, 72px);
  --section: clamp(80px, 9vw, 144px);
  --s-1: 4px;  --s-2: 8px;  --s-3: 12px; --s-4: 16px;
  --s-5: 24px; --s-6: 32px; --s-7: 48px; --s-8: 64px;
  --s-9: 96px; --s-10: 128px;

  /* Shape */
  --r-field: 6px;
  --r-tile: 12px;
  --r-card: 20px;
  --r-panel: 24px;
  --r-pill: 999px;

  /* Shadow: floating things only */
  --shadow-nav: 0 10px 30px rgb(34 34 31 / 0.07);
  --shadow-object: 0 24px 60px rgb(34 34 31 / 0.16);

  /* Motion */
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --t-fast: 200ms;
  --t-base: 350ms;
  --t-reveal: 800ms;
}
```

### Where the tokens come from

- **M:** all surfaces, text on dark, accents, project colors, `--line`, `--line-dark`, `--line-mist`, `--ink`, `--ink-2`, radii, type sizes at 1440 px and at phone width, letter-spacing.
- **E:** shadows, easing and durations.
- **R:** `--ink-3` (the site's smallest grey is lighter, see section 9), `--line-field`, status colors, the upper limits inside `clamp()` (windows wider than 1440 px were not checked), and the 4 px spacing steps, which round what the site uses.

### How to use color

- **Ratio per screen:** about 70% cream or stone, 20% ink or night, 10% color.
- **One accent.** Cobalt on light, violet on dark. They are the same role, so never show both in one section.
- **One project color.** A project or product may own one of lilac, cobalt, coral, leaf, mustard or plum. It fills the hero, the active state and one soft section, then stops.
- **Sections alternate.** Light, light, dark, light. A dark section works as a pause, so never stack more than two.
- **Text on color is always ink**, except on cobalt, navy, plum and night, where it is cream.

### Gradients

Used on two kinds of large panel only, never on buttons or text. These are my reconstruction from sampled colors, not the site's own code. The cobalt one lands within about 2% of the live panel on average. (M for the colors, E for the shape)

```css
.grad-cobalt {
  background:
    radial-gradient(ellipse 42% 58% at 12% 102%, #DDAFB1 0%, rgb(144 126 188 / 0.75) 45%, transparent 100%),
    radial-gradient(ellipse 45% 50% at 78% 78%, #3551DC 0%, transparent 100%),
    linear-gradient(115deg, #1A296C 0%, #2137C0 52%, #2A3EA2 100%);
}
.grad-plum { background: linear-gradient(145deg, #7D5669 0%, #C08F9A 100%); }
```

---

## 4. Typography

| Family | Role | Weights |
|---|---|---|
| **Manrope** | Logo, headings, titles, lead paragraphs, big numbers | 800 logo and wordmark, 700 headings, 400 the light line and leads |
| **DM Sans** | Body, labels, navigation, buttons, forms, tables | 400 text, 500 small emphasis, 600 section labels |
| **Serif italic** | Accent words and intros in long-form writing only | 400 italic |

Manrope's own full stop is square, so the signature stop comes free with the font. DM Sans has a round one, which is why headings should stay in Manrope.

**License.** Manrope and DM Sans are both under the SIL Open Font License 1.1: free for commercial products, and fine to self-host. (Confirmed in the license files that ship with both fonts.)

```js
// Next.js
import { Manrope, DM_Sans } from "next/font/google";
export const display = Manrope({ subsets: ["latin"], variable: "--font-manrope" });
export const text = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" });
// then set --font-display: var(--font-manrope) and --font-text: var(--font-dm-sans)
```

### Scale

| Style | Font | At 1440 px | On a phone | Line height | Letter-spacing | Mark |
|---|---|---|---|---|---|---|
| Wordmark | Manrope 800 | 334 px | 110 px | 0.8 | -0.105em | M |
| Case-study title | Manrope 700 + 400 | 137 to 143 px | 58 px | 0.98 | -0.075em | M |
| Section heading | Manrope 700 + 400 | 137 px | 60 px | 0.98 | -0.075em | M |
| Closing heading | Manrope 700 + 400 | 160 px | 66 px | 0.97 | -0.08em | M |
| Sub-section heading | Manrope 700 | 86 to 93 px | 48 px (R) | 1.0 | -0.067em | M |
| Experience name | Manrope 700 | 80 px | 48 px (R) | 1.0 | -0.075em | M |
| Card title | Manrope 700 | 46 px | 38 px | 1.08 | -0.06em | M |
| Statement | Manrope 400 | 46 px | 28 px | 1.15 | -0.055em | M |
| Lead | Manrope 400 | 34 px | 24 px (R) | 1.3 | -0.05em | M |
| Panel title | Manrope 700 | 35 px | 28 px (R) | 1.15 | -0.06em | M |
| Tile title | Manrope 700 | 21 to 25 px | 20 px (R) | 1.2 | -0.03 to -0.055em | M |
| Article text | DM Sans 400 | 18 px | 17 px (R) | 1.8 | 0 | M |
| Body | DM Sans 400 | 16 to 17 px | 16 px | 1.6 to 1.7 | 0 | M |
| Navigation, links, buttons | DM Sans 400 | 13 px | 13 to 16 px | 1.4 | 0 | M |
| Section label | DM Sans 600, capitals | 11 px | 10 px | 1.4 | 0.08em | M |
| Meta label | DM Sans 400, capitals | 10 to 11 px | 10 px | 1.6 | 0.07 to 0.1em | M |

**For apps and dashboards (R).** Billboard sizes belong on landing pages. Inside a product, use: page title 40 px, section title 28 px, card title 20 px, body 15 or 16 px, table text 14 px, label 12 px. Keep the weights and the full stop. Loosen the tracking as type gets smaller: -0.05em at 40 px, -0.03em at 20 px, 0 at 16 px and below.

Rules:

- The bigger the type, the tighter the tracking. Never track body text.
- Left-align everything. Center only the wordmark hero and the cobalt panel.
- Keep body lines between 45 and 75 characters.
- Capitals are for labels under 13 px only.

---

## 5. Layout and grid

**Page frame**

- Side margins are 4% of the width (57 px at 1440), 5% on tablets and 24 px on phones. (M)
- The home page's floating header sits a little further out, at 3.2%. (M) For new products, align the header to the content. (R)
- Use a 12-column grid with a 32 px gap for large blocks and 16 px for cards. (R, matches every layout seen)

**Section rhythm** (at 1440 px, M)

1. Section starts.
2. 128 px down: the label row, left and right.
3. About 130 px below: the heading, with its supporting text at the right, aligned to the heading's last line.
4. About 110 px below: the content.
5. 128 px, then the next section.

On phones the same steps are about 80, 110 and 60 px. (E)

**Patterns that repeat**

- **Work grid:** 2 columns, 640 px each, 32 px gap. The right column starts 128 px lower. One column on phones, with no offset.
- **Experience row:** three columns. Index at the left edge, content starting 27% across, dates right-aligned.
- **Steps row:** number at the left edge, title 12% across, text from the middle. Hairline above each row.
- **Fact row:** 3 equal columns under one hairline, label above value.
- **Article:** a left aside of about 280 px that stays in view, and a text column of about 820 px.
- **Inset panel:** a full-width panel held 10 px off the window edge, radius 24 px.

**Breakpoints.** The full header shows at 915 px and the menu button at 835 px, so the switch is somewhere between them. Use 900 px. Go to one column below 768 px. (R)

**Density in products (R).** Keep the generous outer space and tighten the inside: 32 px between cards, 24 px inside cards, 48 px between groups, table rows 52 px.

---

## 6. Components

Copy-paste base, then the details.

```css
body { margin: 0; background: var(--cream); color: var(--ink); font: 400 var(--size-body)/1.65 var(--font-text); }
.container { padding-inline: var(--gutter); }
.section { padding-block: var(--section); }
.section--stone { background: var(--stone); }
.section--dark { background: var(--night); color: var(--on-dark); }

/* Label row: 01 / SELECTED WORK ........ A FEW THINGS I'VE BUILT */
.label-row { display: flex; justify-content: space-between; gap: 24px; }
.label { font: 600 var(--size-label)/1.4 var(--font-text); letter-spacing: var(--track-label); text-transform: uppercase; }
.meta { font: 400 var(--size-label)/1.6 var(--font-text); letter-spacing: var(--track-label); text-transform: uppercase; color: var(--ink-3); }
.section--dark .meta { color: var(--on-dark-3); }

/* The bold and light pair */
.pair { margin: 0; font: 700 var(--size-section)/0.98 var(--font-display); letter-spacing: var(--track-display); }
.pair > span { display: block; font-weight: 400; }
.pair > .accent { color: var(--cobalt); }
.section--dark .pair > .accent { color: var(--violet); }

/* The square stop */
.stop { color: var(--cobalt); }
.section--dark .stop { color: var(--violet); }

/* Logo */
.logo { font: 800 34px/1 var(--font-display); letter-spacing: -0.09em; color: inherit; text-decoration: none; }

/* Buttons */
.btn { display: inline-flex; align-items: center; gap: 20px; min-height: 46px; box-sizing: border-box; padding: 6px 6px 6px 18px; border: 0; border-radius: var(--r-pill); background: var(--aubergine); color: #fff; font: 400 var(--size-ui)/1 var(--font-text); white-space: nowrap; text-decoration: none; transition: background var(--t-base) var(--ease), transform var(--t-base) var(--ease); }
.btn > i { flex: none; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: var(--lilac-pale); color: var(--aubergine); font-style: normal; transition: transform var(--t-base) var(--ease); }
.btn:hover { background: var(--cobalt); transform: translateY(-2px); }
.btn:hover > i { transform: rotate(45deg); }
.section--dark .btn { background: var(--lilac); color: var(--aubergine); }
.btn--outline { padding: 0 18px; background: none; border: 1px solid currentColor; color: inherit; }

/* Text link */
.link { display: inline-flex; align-self: flex-start; gap: 12px; white-space: nowrap; padding-bottom: 7px; border-bottom: 1px solid currentColor; color: inherit; font: 400 var(--size-ui)/1.3 var(--font-text); text-decoration: none; }
.link > i { font-style: normal; transition: transform var(--t-base) var(--ease); }
.link:hover > i { transform: translate(2px, -2px); }

/* Circle arrow */
.circle { display: grid; place-items: center; box-sizing: border-box; width: 44px; height: 44px; border: 1px solid currentColor; border-radius: 50%; color: inherit; text-decoration: none; transition: background var(--t-base) var(--ease), color var(--t-base) var(--ease); }
.circle:hover { background: var(--ink); color: var(--cream); }

/* Pills */
.pill { display: inline-block; padding: 8px 13px; border: 1px solid var(--line); border-radius: var(--r-pill); font: 400 12px/1.3 var(--font-text); }
.section--dark .pill { border-color: var(--line-dark); color: var(--on-dark-2); }
.pill[aria-pressed="true"] { background: var(--navy); border-color: var(--navy); color: var(--cream); }

/* Cards */
.card-art { position: relative; border-radius: var(--r-card); overflow: hidden; }
.card { border: 1px solid var(--line); border-radius: var(--r-card); padding: 32px; }
.section--dark .card { border-color: var(--line-dark); background: var(--night-2); }
.card-title { margin: 0; font: 700 var(--size-card)/1.08 var(--font-display); letter-spacing: var(--track-card); }

/* Fields */
.field { width: 100%; box-sizing: border-box; min-height: 48px; padding: 0 16px; border: 1px solid var(--line-field); border-radius: var(--r-field); background: #fff; color: var(--ink); font: 400 16px/1.4 var(--font-text); }

/* Focus */
:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
.section--dark :focus-visible { outline-color: var(--cream); }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
}
```

### Navigation

- **Floating pill, desktop:** centered, 523 × 52 px, 22 px from the top, `--paper` at about 70% opacity with background blur and `--shadow-nav`. Links are 13 px, about 35 px apart. Logo at the left, "Let's talk" at the right. (M, opacity E)
- **Menu, phone:** two uneven lines as the icon, turning into a cross. It opens a cream card, radius 20 px, 15 px from the edges, with the label "FIND YOUR WAY". Links are Manrope 400 at 22 px, each with its number at the right (`01`, `02`) and a hairline below. A full-width button closes the list. (M)
- **Inner pages:** logo, an outlined back pill ("← Back to selected work") and the button.
- **App navigation (R):** a left sidebar on cream with the logo on top, 14 px links and a hairline at the right edge. The active link gets a `--stone` pill and a small cobalt square before it.

### Buttons and links

| Kind | Use | Look |
|---|---|---|
| Primary | One per view | Aubergine pill, white 13 px label, lilac circle with ↗ |
| Compact primary | Tight rows and forms | The same pill, 42 to 44 px high, arrow without the circle |
| Outline | Secondary action, back | 1 px line in the text color, 40 to 44 px high |
| Text link | Inside cards and copy | 13 px label, ↗, 1 px underline 7 px below |
| Circle arrow | The whole card or panel is the link | 44 px on cards, 64 in heroes, 88 on "Up next", 130 in the closing section |
| Danger (R) | Delete | Outline pill in `--error`, no arrow |

Disabled (R): `--stone` fill, `--ink-3` text, no arrow. Loading (R): keep the label, and let the ✳ turn slowly in place of the arrow.

### Work card

From top to bottom: a colored picture block (640 × 605 px, radius 20 px) with a circle arrow at its bottom right, 20 px, a hairline, a meta row (`01 / PRODUCT ENGINEERING · AXY` left, the discipline right), the title with a full stop, one or two sentences at most 500 px wide, then one to three text links.

The picture block is never a raw screenshot. Redraw the project as a simple poster in its own color, using this system's type.

### Other components

- **Outlined card:** 1 px line, radius 16 to 20 px, 32 px padding, numbered label, title, body. No shadow, no fill.
- **Filled card on a tint:** cream fill, no line.
- **Stat (M):** label in capitals, number in Manrope 700 at 40 to 46 px, note in 13 px. Separate stats with vertical hairlines, not boxes.
- **Step explorer (M):** dark panel, tiles 198 × 168 px with 12 px gaps, radius 12 px. Number at the top left, ↗ at the top right, title at the bottom left. The active tile fills with the project color. A cream detail panel opens below.
- **Comparison (M):** 3 cells in a row, label, value, one line of explanation, then a result line starting with `↳`.
- **Flow (M):** outlined pills joined with `→`.
- **Tags:** outlined pills, 34 to 40 px high, 8 px apart. **Filters:** 44 px high, and the active one is filled navy.
- **Heatmap scale (M), low to high on dark:** `#41413E`, `#635E89`, `#8278BD`, `#A49AE4`, `#D0C8FF`. Cells 13 px, radius 3 px, 5 px gap.

### Product parts the site doesn't have (R)

- **Forms:** label above in 13 px DM Sans 500, white field, radius 6 px. On focus the border turns cobalt. The error text sits below in `--error`, with words and never color alone.
- **Tables:** no outer box and no zebra stripes. Header row in label style, hairline between rows, numbers right-aligned in Manrope 500, row hover `--stone`.
- **Modal:** cream, radius 24 px, 40 px padding, heading with a full stop, one primary button. Backdrop is ink at 50%.
- **Toast:** aubergine pill at the bottom center with a ✳ before the text.
- **Tabs:** text only, with a 2 px ink line under the active one.
- **Badge:** pill with a status background and ink text.
- **Charts:** hairline grid, no fills under lines, direct labels. Order of colors: cobalt, coral, leaf, mustard, plum. Use the heatmap scale for intensity.

### Page patterns

**Landing or home page:** wordmark hero, one cobalt gradient panel, about (cream), work (stone), experience (night), toolkit (cream), one lilac card, writing (mist), closing (night).

**Case study or feature page**

1. Hero filled with the project color: three labels, eyebrow, two-line title, lead, circle ↓. Then a hairline with a three-word process (`PROPOSE — REVIEW — MERGE`) and a ✳.
2. `01 / THE CONTEXT` on cream: problem, then a fact row.
3. `02 / THE DECISION` on night: one big idea next to a large ✳.
4. `03 / HOW IT WORKS` on night: step explorer.
5. `04 / THE TRADEOFFS` on stone: two-column outlined cards.
6. `05 /` on a pale tint of the project color: evidence and details.
7. `06 / THE OUTCOME` on cream: three results, an honest limit in small text, tags.
8. `UP NEXT / 02` on night: the next title, 88 px circle.

**Article:** eyebrow (`FIELD NOTES / 27`), large title, italic serif intro, byline row between hairlines, aside plus text, then a navy "Keep reading" panel.

**Closing section and footer:** night background, the question "Have an idea in mind?", a three-line heading ("Let's make / something / matter.") with a violet stop, a 130 px circle arrow, underlined links with ↗, a hairline, then the logo, name and role, and "BACK TO TOP ↑".

---

## 7. Motion

Motion is quiet: things arrive once, then stay still. All timings are by eye. (E)

| Moment | What happens |
|---|---|
| Hero, first load | The blue stop drops in, squashes, stretches and settles as a square. This is the brand's one showpiece, so use it once per product, for example on a splash or a finished setup. |
| Section enters | Fades from 0 to 100% while rising about 30 px, over roughly 800 ms, once. Siblings follow 80 ms apart. |
| Primary button hover | Turns cobalt, lifts 2 px, and the arrow turns from ↗ to → |
| Work card hover | The art grows to about 103% inside its frame, the circle fills with ink, and the arrow turns to → |
| Text link hover | The arrow moves 2 px up and to the right |
| Large circle hover | Fills with lilac |

In products (R): 200 ms for hovers and toggles, 350 ms for panels. No parallax, no bouncing beyond the stop, nothing that loops except loading. With reduced motion switched on, show everything at once. Whether the site itself honors that setting was not checked.

---

## 8. Imagery and icons

- **Draw, don't photograph.** The portfolio itself uses no photos or stock art. Pictures are made of circles, thin lines, mock interface cards and big type.
- **Shapes to use:** circles with labels, joined by hairlines; concentric rings bleeding off the corner of a hero at 5 to 10% opacity; a single large circle, like a sun; an interface card with a soft shadow.
- **Tilt:** one card at a time. Use -5, +3 or +12 degrees. (E)
- **If a product needs photos (R):** one large picture, warm and natural, radius 20 px, on a project color. No collages and no text over faces.
- **Icons (R):** thin strokes of 1.5 px at 20 px, square ends, no fills. Lucide or Phosphor Light fit. Use text arrows for direction.
- **✳ sizes:** 16 px inline, 24 px in strips, 80 px or more as a feature. One feature-size ✳ per section.
- No emoji, 3D art, glass effects on content, or drop shadows on flat cards.

---

## 9. Accessibility

What the site does well: a "Skip to content" link, visible focus outlines, labelled navigation and arrow-key support in the contribution calendar. Keep all of it.

**Contrast, calculated from the measured colors.** Normal text needs 4.5:1, large text and controls need 3:1.

| Pair | Ratio | Use |
|---|---|---|
| Ink on cream / on stone | 13.8 / 12.8 | Anything |
| `--ink-2` on cream / on stone | 5.7 / 5.3 | Body |
| `--ink-3` on cream / on stone | 5.2 / 4.9 | Small meta text |
| Cobalt on cream / on stone | 5.9 / 5.5 | Links, accents |
| Cream on cobalt | 5.9 | Anything |
| Cream on night / on navy | 14.1 / 12.4 | Anything |
| Violet on night | 6.9 | Accents on dark |
| Ink on lilac / coral / leaf / mustard | 9.2 / 8.7 / 10.7 / 10.1 | Anything |
| Cobalt on lilac / on coral | 4.0 / 3.7 | Large type and the stop only |
| **Violet on cream** | **2.0** | **Never for text** |

**Fix these in new products**

1. The site's smallest grey text is about `#787570`, which gives 3.7 on stone. Use `--ink-3`.
2. Labels on the site are 10 to 11 px. In products use 12 px or more.
3. The dark "Let's talk" button almost disappears on night (1.05). On dark, use the lilac button from section 6.
4. Touch targets are at least 44 px. The 13 px text links need extra padding on phones.
5. Status needs a word or an icon as well as a color.

---

## 10. One rule where the site has several

| The site does | Use this |
|---|---|
| Emphasis by light weight on most pages, by serif italic in Field Notes | Light weight in all products. Serif italic only in long-form writing. |
| Manrope headings with square stops, but DM Sans headings with round stops in Field Notes | Manrope everywhere |
| Two creams, `#F2EEE7` and `#F1EEE7` | `--cream` |
| Two lilacs, `#C5C0ED` for heroes and panels and `#B9B5EC` on the first work card | `--lilac` |
| Two near-blacks for sections, `#20201F` and `#232320` | `--night` |
| Five pale lavenders: `#DADBF1`, `#DCD9EC`, `#DFE2F3`, `#E0E2F1`, `#E2E0ED` | `--mist` |
| Navy, aubergine and `#2A283D` for deep panels | `--navy` for panels, `--aubergine` for buttons |
| Primary button with and without the lilac circle | With the circle in heroes and headers, without it in tight rows |
| Three different headers | Floating pill on landing pages, sidebar in apps, simple back link on inner pages |
| Square corners on the notes banner, rounded elsewhere | Rounded |
| The logo overlaps headings while scrolling on the home page | Give the header a cream background once the page scrolls, or let it scroll away |

The serif is probably a system fallback, so its exact look depends on the visitor's device. If you keep it for writing, pick one font on purpose. Newsreader Italic or Source Serif Italic would suit. (R)

**The linked projects are not part of the system.** Scope Seeker (white and bright blue), Easy Task (red and cyan with stock 3D art), Medianeeti (navy and yellow) and Cameras Inside (yellow with script lettering) each have their own look. Apart from some pill-shaped buttons they share nothing with the portfolio, so nothing here comes from them.

---

## 11. Do, don't and final check

| Do | Don't |
|---|---|
| Say it in two short lines | Write a paragraph as a heading |
| Let one thing be huge | Make everything medium |
| Use lines and space to separate | Put every item in a shadowed box |
| Use one project color at a time | Mix coral, leaf and mustard on one screen |
| End headings with a full stop | Use exclamation marks |
| Keep pages warm | Use `#FFFFFF` or `#000000` as a page color |
| Show the limit next to the result | Round up or oversell |
| Tilt one object | Tilt text blocks or whole sections |

### Is it unmistakably Lokesh?

**Every product**

- [ ] The logo ends in a square stop, cobalt on light or violet on dark.
- [ ] The main heading is in Manrope, tight, and ends with a full stop.
- [ ] At least one bold and light pair is on the main screen.
- [ ] Sections or groups carry `01 / NAME` labels.
- [ ] The page is cream, and the text is warm ink.
- [ ] Only one accent and at most one project color are visible.
- [ ] Actions that lead somewhere carry ↗.
- [ ] Hairlines and space do the separating.
- [ ] The copy is short, honest and free of hype.
- [ ] Text contrast passes, and focus is visible.

**Landing page:** also a very large first line, one full cobalt or project-color panel, one tilted object, and a dark closing section with a circle arrow.

**Dashboard:** also a page title with a stop ("Overview."), stats split by hairlines, at most one dark or lilac panel, and tables without boxes. Keep the billboard type out.

**Mobile app:** also 24 px side margins, a numbered menu, an aubergine primary button, and the dropping stop on the splash screen.

**The cover test:** hide the logo. If the square stop, the weight change and the warm paper still say whose it is, it's ready.

---

## 12. What was looked at

Viewed on 22 December 2026 in a cloud browser at 1440, 1100, 915, 835, 780 and 500 px wide. 500 px was the narrowest possible, so check real phones at 360 to 390 px.

- **Portfolio:** the home page, all three case studies (knowledge graph, hybrid retrieval, Scope Seeker), the notes index and the two notes linked from the home page. The index lists 27 notes, and the other 25 were not opened.
- **Linked projects:** the front pages of Scope Seeker, Easy Task, Medianeeti and Cameras Inside.
- **Not checked:** windows wider than 1440 px, exact animation timings, reduced-motion behavior, and the site's source code.
