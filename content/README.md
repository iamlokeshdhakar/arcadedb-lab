# Content

Everything a learner reads lives here, apart from interface text. `pnpm check:content` checks it, and a failed check fails the build.

| Folder          | Holds                                                                  |
| --------------- | ---------------------------------------------------------------------- |
| `version.yaml`  | The one ArcadeDB release that the site teaches                         |
| `curriculum/`   | `index.yaml` sets the order, `levels/` the modules, `paths.yaml` paths |
| `lessons/`      | One folder per lesson: `lesson.yaml`, plus `index.mdx` once written    |
| `labs/`         | One file per lab                                                       |
| `architecture/` | The map: its parts, views, links and step-by-step questions            |
| `claims/`       | One technical claim per file, with its evidence                        |
| `sources/`      | One cited source per file, pinned to a commit                          |
| `examples/`     | Statements that a learner can run                                      |
| `runs/`         | Recorded runs. Only the example harness writes here                    |
| `dev/`          | The template fixture. It is loaded in development only                 |

## Add a lesson

1. Create `lessons/<id>/lesson.yaml`. Copy one and change it.
2. Add `<id>` to a module in `curriculum/levels/<level>.yaml`. The place in the list sets the number.
3. Run `pnpm check:content`.

To write it, add `index.mdx`, set `status: draft` and fill in the question, claims, limits and self-check. `dev/lessons/template-check/` uses every part.

A draft shows in development only. When the sources are checked and the examples have run, set `status: in-review`. The lesson is then open to read and says that its second check is missing.

The second check starts again from the docs, the code and the runs, without the notes of the first one. When its findings are fixed, set `status: published` and fill in `secondReview`: `{ by: ai, on: … }`, or `{ by: person, name: …, on: … }`. The page tells readers which of the two it was.

## Add an example

1. Create `examples/<id>.yaml` with the statement and the expected result. “…” in a result stands for anything.
2. If it needs what another example did, name that one under `after`. Both then run on the same server.
3. For things to do by hand, use `language: steps` and name a script in `tools/example-harness/scripts/` that does the same. `language: java` runs a piece of Java with an open database called `db`.
4. Run `pnpm examples --only <id>`. A passing run gives it the label “Tested”.

If it can't be run here, say why under `notRun`. The page shows the reason.

## In the text of a lesson

`<Claim id>`, `<Example id>`, `<Insight>`, `<LessonLink id>`, `<SourceLink id>`, `<Diagram>` with `<Layers>`, `<Network>` or `<FourModels>`, `<Screenshot name alt caption>` and `<EvidenceLegend>` need no import.

`<SourceLink id="code-page-version">checkPageVersion</SourceLink>` leads to a place in ArcadeDB’s code. The id is that of a file in `sources/`.

Teach how ArcadeDB behaves in this release, and don’t compare it with older ones. Leave out what a learner wouldn’t use.

## Move to a newer release

1. Change `version.yaml`: the number, the date, the two commits and the release file with its checksum.
2. Run `pnpm check:content`. It names every source in the code that is still pinned to the old commit. Read each place again in the new code, and update commit, path and lines. Do the same for the docs.
3. Run `pnpm examples`. It runs every example on the new release. Where a result has changed, correct the example and its lesson.
4. With `LAB_SCREENSHOTS=1`, the pictures of Studio are taken again.
5. Read the release notes for what is new, and check the lessons that it touches.

## Add a module or a level

- **Module:** add an entry with `id`, `title` and `lessons` to a level file.
- **Second lines:** levels, labs and paths may have a `tagline`, the light line under their title. Leave out its full stop.
- **Level:** create `curriculum/levels/<id>.yaml` and add `<id>` to `curriculum/index.yaml`.

## What the check refuses

- a reference to something that does not exist, or prerequisites that form a cycle
- a prerequisite from a later level, or one that is harder than the lesson
- a source without a full commit
- “documented” or “source-verified” evidence without a source and a date
- “tested” evidence without a passing recorded run of the same text
- a recorded run of another release than the one in `version.yaml`
- a measurement without a recorded run
- a disagreement between docs and code that is marked but not described
- a lesson in review or published with a claim that has no evidence
- a published lesson that doesn't say who did its second check
