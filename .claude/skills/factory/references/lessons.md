# Lessons: short rules with their evidence

Not a procedure; it has no loop step. A lesson records a correction so the next session does not repeat
it. The Learn step ([work.md](work.md) section 6) still files the fix as a ticket (a gate or test, a
standards line, a procedure edit); a lesson is the record that points at it, and a lesson whose fix is
built is `promoted` and no longer needed.

## Where they live

| Scope | Folder | Ids | Who may name what |
|---|---|---|---|
| factory | `skill/factory/lessons/` in the factory repo (not installed into projects) | `F-001`, `F-002`, … | generic only: no project, client, host or person |
| project | `.factory/lessons/` | `L-001`, `L-002`, … | anything the project may say |

Ids are never reused, so a lesson keeps its id when it is quoted anywhere: retire a lesson (`Status: retired`), never delete it. Each folder holds:

- `INDEX.md`: a line per topic file with its tags;
- `ai/<topic>.md`: lessons for agents, one topic per file;
- `operator.md`: lessons for the owner.

## A lesson

Every `##` heading in a topic file is a lesson (put nothing else under a `##`; the file's own title is a `#`). A lesson is a heading with an anchor, then one `**Field:**` line each. A value may wrap onto the lines below it
until a blank line.

```
## <a id="F-001"></a>F-001 — A short title

**Date:** 2026-11-25
**Tags:** review, concurrency
**Situation:** What happened, with what it cost, in a line or two.
**Lesson:** The rule, in one or two sentences.
**Evidence:** workflow 13, other-space 04
**Status:** active
**Fix:** workflow 13
```

| Field | Rule |
|---|---|
| `Date` | the day it was learned, `YYYY-MM-DD` |
| `Tags` | comma-separated kebab-case words; the index lists them per topic |
| `Situation` | what happened; no secrets, no names a public file may not carry |
| `Lesson` | at most two sentences; the story goes under Situation |
| `Evidence` | `none`, or a comma-separated list of ticket refs: `<space> <NN>` (a ticket of this repo) or `<project>/<module>/<NN>-<slug>` (the ledger's form, redacted the same way). Each ref counts once. |
| `Status` | `active` (still true), `promoted` (a check or rule enforces it), `retired` (no longer true) |
| `Fix` | the ticket that enforces the lesson; required when `promoted`, and named on an `active` lesson whose fix is still open |

Write a lesson with `factory new lesson <topic> --title … --situation … --lesson …` (`--scope
factory` only works in this pack; the new lesson is always `active`, and nothing is written if it would not pass `check`). Ids are the next number on the current branch, so parallel
branches collide. When a brief starts several workers in one batch, it gives each worker its own range and the
worker runs `factory new lesson � --range 200-299`: the lowest free id inside the range, and a full range is a
misuse error (exit 2) that names the range. `factory check` reports a duplicate id as `LESSON_DUP_ID`. List them with `factory lessons [--json]`: both folders, each lesson with its
scope, id, topic, status and evidence count. `factory check` validates every lessons file; its codes are
in [conventions.md](conventions.md) section 8 (`LESSON_*`). The word scan runs on the factory's lessons
only; a project's lessons may name the project. Both are scanned for secrets.

Agents propose lessons and never decide them: the owner does.
