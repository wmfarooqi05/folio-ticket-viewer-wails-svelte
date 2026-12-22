# /factory sync <space>

**Outside the loop.** It tidies one space's ticket statuses; it covers no step.

Bring one space's tickets into today's shape, check each against the code on the base branch, and set
the statuses the code proves. Agents propose, the person decides, the CLI applies. **Never commit.**
`factory sync --plan` and `--apply` are plain code; the judgment is in steps 2, 4 and 6.

## 1. One space

Take exactly one space. With no space, or more than one (or "all"), refuse and say which one to name.
Ask for a **clean working tree**: the reshape and the plan read the files as committed.

## 2. Reshape

1. Run `factory migrate <space>` and show its diff. Run `factory migrate <space> --write` only after the person
   has said yes to that diff (asked with 2.2, or 2.6 on frontmatter only).
   `migrate` takes ticket refs written as Markdown links to a ticket file of the same space into `blocked_by`
   (leftover words stay in `blocked_note`), and writes each H1 as `# NN — Title`.
2. Ask the person once: reshape each body, or **frontmatter only**? Offer frontmatter only when a
   `/factory retire <space>` follows: retire deletes the bodies and git keeps them. Reshaping is the default.
   On frontmatter only, skip 2.3 to 2.5 and go to 2.6.
3. For each ticket whose body is not in the template's sections, move every line into the right
   section (*Why*, *To do*, *Done when*, *Decisions*, *Outcome*). Invent nothing, drop nothing.
   This is copying, not reasoning: run it on the `worker` tier, one subagent per about five
   tickets, all at once. Give each its file paths and this rule, and have it change no other file.
4. Run `factory distill-check <file>` on each reshaped file. It is the gate: it must list nothing lost, and a
   file it flags goes back to its agent.
5. Show the person the reshape diff **on its own**, and **wait for a yes**. Commit nothing.
6. Frontmatter only: the `migrate` diff from 2.1 is the thing to approve; the person's yes comes before `--write` (2.1), not after.

## 3. Plan

Run `factory sync --plan <space> --json` (the JSON is below). Keep `base` (name, ref, shown), every
ticket's `onBase`, `byFiles`, `elsewhere`, `evidenceOwed` and `person` entries. If `base` is null, stop and say so.

## 4. Check: one agent per about five tickets, in parallel

Take the base commit once: `git rev-parse <base.ref>`. Split the tickets (not the ones marked `person`,
and not `done`, `dropped` or `superseded`) into groups of about five. Start one subagent per group, all
at once. Give each its ticket paths, their plan entries (with `byFiles`), the base commit, and this brief: *read
`references/sync-check.md` in the factory skill folder and follow it; return the rows in the shape it
names; change no file.* Every ticket must come back with a row. One that did not is sent back.

## 5. Propose

Write `.factory/runs/sync/<space>/proposals.md` in the format of the section below. `Base:` is
`base.shown` and the commit from step 4. Put the `⚠` rows first, then the rest in ticket order. Fill
*For the person* with one line per plan entry marked `person`, giving its `personWhy`; sync sets none of them.
`Reviewed:` stays blank.

| What the agent finds | Proposed |
|---|---|
| Commits on the base branch, and every AC cited in the code there | `done` (or `needs-verification` when the plan says evidence is owed) |
| Work only on another branch | `in-review`, the branch in the evidence |
| Some ACs in the code, some not | `in-progress`, naming the missing ACs |
| Nothing in the code, later work replaced it | `superseded`, naming what replaced it |
| Nothing at all | unchanged |
| Cannot tell | unchanged, `⚠` |

`done` needs both: commits on the base branch **and** a code citation (`path` and function) for every
acceptance criterion. One without the other is never `done`. `byFiles` commits are a lead to the code, not
commits that name the ticket: they never make a ticket `done` alone.

An acceptance criterion that is a run result ("the suite is green", "the spec passes against the CI database")
cannot be cited in code. The agent cites the test file and test name that would show it, and the ticket is
proposed `needs-verification` until a run is recorded (an evidence verdict, or a run with its commit).

## 6. Review

Show the file. The person changes the rows they disagree with and writes their name and the date after
`Reviewed:`. Never fill `Reviewed:` yourself. Wait for it.

## 7. Apply

Run `factory sync --apply <space> --json`. On a finding it changes nothing: show it, fix the file with
the person, run it again; `SYNC_STALE` means plan again. Then run `factory check` and report: the
tickets changed (from, to), the rows left unchanged, the `person` tickets, and what was not verified.

Never reopen a `done`, `dropped` or `superseded` ticket, never set a ticket a person settles, and never
close the map (closing it is the person's call: `factory status <space> closed`, which refuses while a
ticket is unfinished).

**The one commit.** "Never commit" holds for everything else, but a retire that follows the sync cannot
start from a dirty tree: its gate (`RETIRE_FACTS_STALE`, and `--write`) compares the ticket files with a
commit, and the tombstone's rows name the commit that holds each ticket's text. So the sync's changes get
**one local commit (no push)** before any retire gather. At the end of the sync, **ask the person for that
commit** and make it only when they say yes; if they say no, tell them a retire needs it first.

## What the plan reports

`factory sync --plan <space> [--json]` reports, per ticket of one space, what git and the ticket files say.
It reads git only (no network, no forge), writes nothing, and takes exactly one space: no space, two spaces
or `--all` exit 2. It prints which ref it took as the base branch: `origin/<baseBranch>` when that ref exists,
else the local `<baseBranch>`, with `baseBranch` from `.factory/config.json`. It never assumes `main`.

## The plan's JSON

`{ "command": "sync", "ok": true, "findings": [], "data": { ... } }`. `data`:

- `mode`: `"plan"`.
- `space`: the space asked for.
- `base`: `{ name, ref, shown }` (`shown` is `origin/dev` or `dev`), or `null` when neither ref exists. Then
  `findings` holds a warning `SYNC_NO_BASE` and every `onBase` and `elsewhere` list is empty.
- `map`: the facts of the space's top map, or `null`. Same fields as a ticket; `onBase` and `elsewhere` are empty.
- `tickets`: one object per ticket, in file order:
  - `ref` (`"x 03"`), `path`, `kind`, `type` (a string, a list, or `null`), `status`, `status_note`, `waiting_on`.
  - `pr`: the `pr:` numbers as strings.
  - `shape`: `"current"`; `"legacy"` (no frontmatter); or `"unknown-status"` (legacy, and the old status word has no
    row in conventions section 9). A non-current shape also carries `proposedFrontmatter`, the frontmatter
    `factory migrate <space>` would write.
  - `onBase`: commits reachable from the base branch whose message names the ticket, or whose subject is a
    merge or squash of one of its `pr:` numbers (`(#12)`, `Merge pull request #12`). Newest first:
    `{ hash, date, subject }` (`date` is `YYYY-MM-DD`).
  - `byFiles`: commits on the base branch that touch a repo path the ticket's *Outcome* or *To do* names (in
    backticks, or as the target of a link, resolved from the ticket's folder). Same shape as `onBase`, newest
    first. It finds work merged in a pull request whose commits never name the ticket. It is a lead only and
    never counts as `onBase`; a map has none.
  - `elsewhere`: local and `origin/` branches holding commits that name the ticket and are not on the base
    branch: `{ branch, commits }`.
  - `evidenceOwed`: true when the ticket is not `done`, `dropped` or `superseded` and has an evidence pack
    staged (a scenario list) that no verdict has closed.
  - `person`: true for what only a person settles: a `decision` or `grilling` ticket, an open Q item, or a
    ticket that waits on someone. `personWhy` lists the reasons as text.

A message **names** a ticket when it holds the space name (any case) followed by a list that includes the
number: `Retire 09`, `retire 09, 10`, `(workers 13, 14, 16-18)`, `sync 01 and 02`. A range counts every
number in it. `x 30`, `xy 03` and `x 003x` do not name `x 03`.

## The proposals file

`.factory/runs/sync/<space>/proposals.md` is what the person reviews and signs, and the only input of
`factory sync --apply <space> [--json]`. Steps 5 and 6 above fill it; `--apply` reads this format
and nothing else:

```markdown
# Sync proposals: <space>

Base: origin/dev at <40-char commit>
Reviewed:

| # | Now | Proposed | Sure | Evidence | Superseded by |
|---|---|---|---|---|---|
| 07 | open | in-progress | ⚠ | AC1 in `lib/a.mjs` `run`; AC2 not found | |
| 03 | open | done | yes | merged `abc1234` on dev; AC1 `lib/b.mjs` `parse` | |
| 05 | in-progress | superseded | yes | replaced by sync 09 | sync 09 |

## For the person

- 01 (decision, waits on owner): not set by sync.
```

- The first heading names the space and must match the one given to `--apply`.
- `Base:` is the plan's base ref (`shown`) and the commit it pointed at, 40 hex characters.
- `Reviewed:` stays blank until the person has read the table; they write their name and the date after it.
  A blank or missing line is an unsigned file.
- The table has exactly the six columns above, in that order, then the separator line. Cells split on `|`;
  write a literal pipe in Evidence as `\|`. `#` is the ticket number as written in its file name (`07`).
  `Now` and `Proposed` are statuses from conventions section 9. `Sure` is `yes` or `⚠`. `Evidence` is one
  line, and a row that changes status needs it. Each ticket appears once. The table ends at the first line
  that does not start with `|`; everything after (`## For the person`) is read by people only.
- `⚠` only guides the review. A `⚠` row left as proposed is applied like any other: the signature covers the file.

`--apply` is all or nothing: it checks every row first and, on any refusal, exits 1 with `SYNC_*` findings and
writes nothing. It refuses when the file is missing (`SYNC_NO_FILE`) or malformed (`SYNC_MALFORMED`), `Reviewed:` is
blank (`SYNC_UNSIGNED`), the base branch has moved since the plan (`SYNC_STALE`), a row names a ticket not in the
space (`SYNC_NO_TICKET`), `Now` is not the ticket's status today (`SYNC_NOW_DIFFERS`), a row moves a `done`, `dropped`
or `superseded` ticket (`SYNC_TERMINAL`), a row sets a ticket the plan marks `person` (`SYNC_PERSON`), `superseded` has
no *Superseded by* (`SYNC_SUPERSEDED_BY`), or the change would be refused by `factory status` (`SYNC_SHAPE`). Otherwise it sets each
row whose `Proposed` differs from `Now` through the code `factory status` uses, with `status_note`
`"<date>: sync: <evidence>"` on one line and `superseded_by` from its column, then regenerates the map table.
`--json` gives `data: { mode: "apply", space, changed: [{ ref, path, from, to }], maps }`.
