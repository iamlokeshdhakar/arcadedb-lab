# ArcadeDB Lab

A place to learn how ArcadeDB works, from the first query to the storage engine and the source code.

The site is at <https://arcadedblab.lokeshdhakar.in>. The address is set once, in `apps/web/lib/site.ts`.

Until 15 January 2027, 00:00 in India, the public address shows a countdown and the lab opens by itself after it. The time is in `apps/web/lib/release.ts`. Your own computer and the previews of Vercel always show the lab. Before the release, `/launch` shows the countdown there too.

This repository is private. The steps below are for the team. The site itself never tells visitors to run it.

**State: finished.** It teaches the latest release of ArcadeDB, 26.12.1. All 125 lessons are written, in twelve levels and a source code track. Their examples ran on a real server, except those for Docker and Kubernetes. All eight labs are open. Each lesson was verified twice against the official docs and the code. The page `/reference/evidence` says how, and who did it.

## Run it

You need Node.js 22.18 or later (22, 24 or 26) and pnpm 10.28.0.

```bash
npm install --global pnpm@10.28.0
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

Then open <http://localhost:3000>. Only this computer can open it. To look at it on a phone in your network, stop the labs and start it with `pnpm --filter @lab/web exec next start -H 0.0.0.0`.

While you write, use `pnpm dev`. It also shows the template check at <http://localhost:3000/dev/template-check>, a page that uses every part of a lesson. A normal build leaves that page out.

## Check it

| Command                    | What it does                                                    |
| -------------------------- | --------------------------------------------------------------- |
| `pnpm check`               | Content rules, recorded runs, types, code style and formatting  |
| `pnpm test`                | Unit tests for content rules, progress, search and design rules |
| `pnpm test:build-failures` | Real builds on broken content. Each one must stop               |
| `pnpm test:e2e`            | Browser tests at three window sizes, with accessibility checks  |
| `pnpm check:sources`       | Opens each cited file at its commit. It needs a network         |
| `pnpm check:runs`          | Says whether each example has a passing run of its current text |

The browser tests need Chromium once: `pnpm --filter @lab/web exec playwright install chromium`. To use an installed one, set `LAB_CHROMIUM` to its path. The first run builds the app and starts it on port 3210.

Behind a proxy, `pnpm check:sources` needs `NODE_USE_ENV_PROXY=1`.

## Run the labs

The labs run a real ArcadeDB on your computer. They need Docker.

```bash
pnpm labs:setup   # downloads the official image, once
pnpm labs         # leave this running beside the app
```

Without Docker, and on the online site, the labs show recorded answers. Ctrl+C ends the labs and removes every database. The labs are for your own computer, so don't open them to the internet.

| Command                    | What it does                                            |
| -------------------------- | ------------------------------------------------------- |
| `pnpm labs:record --check` | Plays every scenario. Without `--check` it records      |
| `pnpm labs:test`           | Tests limits, security and cleanup with real containers |

## Run the examples

```bash
pnpm examples
```

This downloads the official release once, checks its checksum, runs every example of the lessons and writes the records to `content/runs/`. It needs Linux, Java 21, `curl`, `tar`, `sha256sum`, `openssl`, `psql`, `redis-cli`, the free ports 2434 to 2437 and 2480 to 2491, and Chromium for the steps in Studio. The server listens on this machine only and is stopped and deleted at the end.

`--only <id>` runs one example with the ones before it. `LAB_SCREENSHOTS=1` also takes the pictures of Studio again.

## Where things are

| Folder                    | Holds                                                      |
| ------------------------- | ---------------------------------------------------------- |
| `apps/web/`               | The Next.js app                                            |
| `packages/content-schema` | The shape of the content and the rules a build enforces    |
| `packages/lab-schema`     | The shape of the lab scenarios and of the answers          |
| `services/lab-runner`     | Starts, limits and removes the databases of the labs       |
| `tools/example-harness`   | Runs the examples against ArcadeDB and records the results |
| `content/`                | Levels, lessons, labs, claims, sources and runs            |
| `design/`                 | The design system, as supplied                             |

To add a level, module or lesson, edit `content/` only. [content/README.md](content/README.md) has the steps.

## Settings

| Variable               | Use                                                          |
| ---------------------- | ------------------------------------------------------------ |
| `CONTENT_DIR`          | Another content folder, for tests                            |
| `LAB_SHOW_DEV_CONTENT` | `1` adds the template check to a production build, for tests |
| `LAB_DIST_DIR`         | Another build folder, so that two builds can run together    |
| `LAB_CHROMIUM`         | An installed Chromium for the browser tests                  |
