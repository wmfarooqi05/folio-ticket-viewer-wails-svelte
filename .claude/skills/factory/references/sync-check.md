# Sync check rules: for one subagent checking a few tickets against the code

You check tickets for `/factory sync`. You get a list of tickets of one space, each with its plan entry
(`onBase`, `byFiles`, `elsewhere`, `evidenceOwed`), and the `base` commit. Read the code at that commit
(`git show <commit>:<path>`, `git grep <text> <commit>`). **Change no file.** Return one row per ticket.

## For each ticket

Read the ticket whole. List its acceptance criteria (the *Done when* items, `AC1`, `AC2`, ...). For each,
find it in the code at the base commit: open the file that implements it, and cite `path` and the function
or class. Look at what the plan entry lists: `onBase` commits show where to look, `elsewhere` branches show
work that is not on the base branch (look at them with `git show <branch>:<path>`, only to name them).
`byFiles` lists base-branch commits that touch the paths the ticket's *Outcome* or *To do* names. They
did not name the ticket, so they are a lead: read their diffs to find the code and cite the commit in the
evidence, but they never count as `onBase`. A criterion with no place in the code at the base commit is
**not found**. Never cite from memory.

A criterion that is a run result ("the suite is green", "the spec passes against the CI database") cannot be
found in code. Cite the test file and test name that would show it, say `run not recorded` for that criterion,
and propose `needs-verification` (not `done`) until a run is recorded: an evidence verdict, or a run with its commit.

## What to propose

| What you find | Proposed |
|---|---|
| Commits on the base branch, and every AC cited in the code there | `done` (or `needs-verification` when `evidenceOwed` is true) |
| Work only on another branch | `in-review`, the branch in the evidence |
| Some ACs in the code, some not | `in-progress`, naming the missing ACs |
| Nothing in the code, later work replaced it | `superseded`, naming what replaced it |
| Nothing at all | unchanged (`Proposed` equals `Now`) |
| Cannot tell | unchanged, `sure: no` |

`done` needs both the commits and a citation for every AC. Without both, propose `in-progress` or unchanged.
Say `sure: no` whenever you are in doubt: a wrong `yes` is worse than a row the person judges.
Never propose `dropped`, never propose a change to a `done`, `dropped` or `superseded` ticket, and never
propose anything for the map.

## What you return

One line per ticket, nothing else, in this shape:

```text
07 | now: open | proposed: in-progress | sure: no | evidence: AC1 in `lib/a.mjs` `run`; AC2 not found | superseded by:
```

- The number is the ticket's number as in its file name. `now` is its status in the plan.
- `evidence` is one line: the commit (`abc1234`) or branch, then each AC with its `path` and function, or `not found`.
  Write a literal pipe as `\|`.
- `superseded by` is filled only for `superseded` (for example `sync 09`); else empty.

The orchestrator turns each line into a table row (`sure: yes` is `yes`, `sure: no` is `⚠`).
