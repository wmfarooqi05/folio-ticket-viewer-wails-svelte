# Board integration guide

**Outside the loop.** For whoever points a viewer at the factory's tickets; no step runs it.

Several worktrees change tickets at once, and a status written in one is invisible to the others
until it merges. The factory keeps one live view of them all. A viewer reads it as a folder (the
mirror); a script reads it as JSON (`board --json`). Neither needs git or the factory's CLI.

## Point a viewer at the mirror

```sh
factory board --where
```

prints two lines, the folder to read and the evidence root, and builds the mirror if it does not
exist yet:

```
docs: <repo>/.git/factory/board/docs
evidence: <evidence root>
```

Give the first to the viewer as its docs folder and the second as the folder it may serve evidence
files from. The mirror sits inside the repo's shared git folder (the main repo's, from any worktree),
so a viewer must accept a docs path under `.git`. `factory board --where --json` gives
`{ docs, evidence, built }`.

Once the mirror exists, every `status`, `new`, `mark`, `claim`, `release`, `accept` and `reject` from
any worktree rewrites the files it touched, so a viewer that watches the folder sees a ticket move
without being restarted. A write the mirror cannot make is a warning (`MIRROR_NOT_WRITTEN`); the
command still succeeds. `factory board --mirror` rebuilds and prunes the whole folder.

## The mirror's layout

The mirror is the repo's `docs/` folder as the viewer expects it: `modules/<space>/map.md` and
`modules/<space>/issues/NN-slug.md`, every other file copied as it is. Each ticket is the copy from
the worktree that changed it (a worktree's copy wins over main's when its branch changed the file,
uncommitted too; the worktree holding the claim wins a tie), and each map's ticket table is
regenerated from those copies.

Files are written to `.<name>.tmp` beside the target and renamed over it, so a temporary name never
ends in `.md`, and the root folder is never deleted or replaced. A viewer reads each file and closes
it at once (Windows refuses a rename while a reader holds the file).

## The board block

A ticket with something live to show ends with one generated block. Nobody edits it by hand; it is
plain Markdown, so a viewer that ignores it still shows the ticket.

```markdown
<!-- factory:board begin v1 -->
## Board

- Branch: `feature/refunds` (worktree `<worktree path>`), uncommitted
- Claimed by: worktree `<worktree path>`, since 2026-11-21 10:02

### Evidence

Folder: `<evidence root>/app/pay-05-refund-screen/`

- [pay-05-scenarios.md](file:///<evidence root>/app/pay-05-refund-screen/pay-05-scenarios.md) — scenarios

#### S1 — Approve a refund

- [pay-05-S1-01-queue.png](file:///<evidence root>/app/pay-05-refund-screen/pay-05-S1-01-queue.png) — image
- [pay-05-S1-approve.webm](file:///<evidence root>/app/pay-05-refund-screen/pay-05-S1-approve.webm) — video
<!-- factory:board end -->
```

- The markers are exact. `v1` is the format version; a later version changes it.
- Under *Board*, each line is `- <Key>: <value>`. Keys in v1: `Branch` (absent for a ticket from the
  main checkout), `Claimed by` (with `(stale)` after four hours without activity). Either may be
  absent, and a viewer must ignore keys it does not know.
- *Evidence* has `Folder:` (with `(not reachable)` after it when the evidence root cannot be read,
  and then no file lines), then one line per file: `- [<name>](<file:/// URL>) — <kind>`. The kind is
  `image`, `video`, `scenarios`, `write-up` or `file`. URLs are absolute, with forward slashes.
- Lines before the first `#### S<n> — <title>` belong to no scenario (`<id>-scenarios.md`, the write-up).
  Each later group is one scenario's screenshots and video, titled from `<id>-scenarios.md` (or a
  plain `scenarios.md` in a folder made before it carried the prefix).
- The owner's verdict is not in the block: it is `<id>-verdict.json` in the evidence folder (a plain
  `verdict.json` in a folder made before it carried the prefix) and a line in `pr body`.
- Evidence files can sit outside the docs folder (on the evidence root, which may be a network
  drive), so a viewer serves them from the root it was given, read-only, and only the files the
  block lists.

## The columns, in order

`open`, `in-progress`, `blocked`, `needs-verification`, `in-review`, `done`; then `dropped` and
`superseded`. A viewer that does not know `needs-verification` shows it as unknown, so add it
between `blocked` and `in-review`. Such a ticket has `waiting_on: owner` and passed
`factory evidence check`. A status the viewer does not know should still show the ticket, with the
raw value.

The board is read-only. The owner gives the verdict in the chat of the worktree doing the work, and
that agent runs `factory accept` or `factory reject`.

## `factory board --json` for scripts

```json
{ "command": "board", "ok": true, "findings": [], "data": {
  "version": 1,
  "commonDir": "<repo>/.git",
  "mirror": { "docs": "…", "evidenceRoot": "…" },
  "worktrees": [ { "path": "…", "branch": "main", "main": true, "ticketFiles": [] } ],
  "watch": [ "<folders a poller can watch>" ],
  "tickets": [ {
    "id": "pay 05", "space": "pay", "num": "05", "title": "…", "path": "docs/modules/pay/issues/05-….md",
    "mapStatus": "active", "status": "in-progress", "column": "in-progress", "type": "build", "afk": true,
    "statusNote": null, "waitingOn": null, "blockedBy": [], "pr": [],
    "branch": "feature/refunds", "worktree": "<worktree path>", "uncommitted": true,
    "claim": { "holder": "…", "branch": "…", "claimedAt": "…", "refreshedAt": "…", "stale": false, "freed": null },
    "evidence": { "folder": "…", "reachable": true, "scenarios": [ { "n": 1, "title": "…" } ],
                  "files": [ { "name": "…", "path": "…", "url": "file:///…", "kind": "image", "scenario": 1 } ] },
    "gates": [ { "id": "unit", "status": "pass" } ]
  } ] } }
```

`column` is `unknown` for a status the factory does not list. `branch` and `worktree` are null for a
ticket nobody changed. One call costs about five to seven git calls per worktree, so a poller should
call it rarely and prefer watching the mirror folder.

## Claims

A claim says which worktree is working on a ticket, so two sessions do not start the same one.

- `factory status "<ref>" in-progress` takes the claim itself and is refused (`STATUS_REFUSED`, naming
  the holder) when another worktree holds it. `open` or a closed status releases it. `factory claim
  "<ref>"` and `factory release "<ref>"` do the same by hand; a second `claim` fails (exit 1) and says
  who holds it.
- `ready` leaves out a ticket claimed elsewhere, `where` lists other worktrees' tickets, and `check`
  warns `CLAIMED`, `CLAIM_STALE` and `CONTENDED` (a ticket changed in two worktrees).
- A claim is a local file in the repo's shared git folder, held by one worktree, on one machine. It
  is freed by itself when the worktree is gone, its branch merges, or the ticket closes, and shows as
  stale after 4 hours without activity. A claim whose worktree is gone or whose ticket is closed counts
  as freed at once: `check` does not warn about it, `ready` does not hold the ticket back, `where` and
  the board show `freed` with the reason, and the next `claim` or `in-progress` removes it.
- Only `factory claim "<ref>" --take` frees a stale or foreign claim, and it says so in its output;
  use it only on the person's word.
