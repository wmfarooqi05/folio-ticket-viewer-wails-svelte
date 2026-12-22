# Ticket conventions

How local tickets, module maps and the items inside them are named, linked and marked, so that a
person, an agent and the `factory` CLI read them the same way. `factory check` enforces every rule
here that a script can see; the rest is for the writer.

**Scope.** A file is **migrated** when it starts with frontmatter. A file without frontmatter is
**legacy**: it is read through the fallback (section 9) and never rewritten to fit unless someone runs
`factory migrate`. A project may set `modules.legacyBefore` in its config; a ticket or map added after
that date without frontmatter is then an error.

Templates: `templates/ticket.md`, `templates/map.md`. Write new files with `factory new …`, which fills
in the number, the anchors and the frontmatter.

## 1. IDs

- A **number space** is a folder directly under the config's `modules.root` (for example
  `docs/modules/billing`). Every `issues/` folder below it shares one sequence of numbers. A nested
  map (`billing/invoices/map.md`) is a view inside its parent's space.
- A **ticket ID** is `<space> <number>`, for example `billing 05`. It is read from the path
  `<modules.root>/<space>/**/issues/<number>-<slug>.md`. There is no `id:` field.
- A new ticket takes the space's **highest number plus 1**, counting dropped and superseded tickets, and
  the numbers that other local branches, fetched remote branches and other worktrees (uncommitted files
  too) already hold in that space; `factory new ticket` says which it skipped. It makes no network call, so
  a branch never fetched, or another machine's work, is not seen: fetch first, and `DUP_NUM` still catches
  a clash when the branches meet. Two digits minimum (`05`, `86`, `100`).
- **A number is never changed or reused.** The slug may be renamed, but then fix the links to it.
- The H1 is `# NN — Title`.
- Folders whose name starts with `_` or `.` (such as `_templates`) are not spaces.
- A space's `hunts/` folder holds hunt reports, `<space>/hunts/<date>-<slug>.md`, written by
  `factory new hunt <space> <slug>` and filled by [hunt.md](hunt.md). A file there is never a ticket or a
  map, whatever its name, and takes no number and no frontmatter.

## 2. Items

An **item** is something in a ticket or map that can be pointed at:

| Kind | Is | Form |
|---|---|---|
| Q | a question | heading |
| D | a decision | heading |
| R | a risk | heading |
| AC | an acceptance criterion | bullet under `## Done when` |

An item's ID is its file's ID plus the item: `billing 05 Q3`, or `billing Q3` for an item in the
space's top map.

**The anchor goes inside the heading, on the same line:**

```markdown
### <a id="q3"></a>Q3 — Who approves a refund
```

```markdown
## Done when

- <a id="ac1"></a>**AC1** — No refund posts without an approver.
```

Never put the anchor on a line of its own. A closed `<a id="q3"></a>` there renders as an empty
paragraph; an unclosed `<a id="q3">` starts an HTML block and the heading below shows as literal
`### Q3 …`.

- The id is the lowercase kind plus the number: `q3`, `d2`, `r4`, `ac1`, and it matches the visible
  label (`q3` goes with `Q3`). It is unique within the file.
- Item numbers are per file, **never renumbered and never reused**. A new item takes the file's
  highest number of that kind plus 1 (`factory new item` does this).
- **An item is never deleted and never gets a second heading.** Its state is a marker line at the
  start of its body. With no marker, the item is open.

| Kind | Marker |
|---|---|
| Q | `**Answered 2026-10-14 (owner):** …` (who: owner, client, dba, …) |
| D | `**Superseded by [D4](#d4):** …` |
| D | `**Provisional on [Q3](#q3)**`, then `**Confirmed 2026-11-24 by [Q3](#q3)**` (see below) |
| R | `**Closed 2026-11-20:** …` |
| any | `**Dropped 2026-11-20:** why` |

`factory mark` writes these (`factory mark --from <file>` reads an answered `factory waiting --questionnaire`). Dotted sub-items (`9.1`) are not linkable; a follow-up that will be
worked gets its own ticket number.

**A provisional decision** is a D taken while the question it rests on is still open, because the
person who answers it is reachable only in batches. The marker line names that Q with a section 5
link, and may be followed by a few words:

```markdown
### <a id="d2"></a>D2 — The lead approves a refund

**Provisional on [Q3](#q3)**

The reason, as for any D.
```

- `factory mark "<ref>#d2" provisional --on q3` writes it. `--on` takes a Q in the same file (`q3`),
  in another ticket (`"05#q3"`, `"other-space 05#q3"`) or in a map (`"other-space#q3"`), and refuses
  a Q that is answered: then decide for real.
- When the answer agrees, `factory mark "<ref>#d2" confirmed` turns the marker into
  `**Confirmed 2026-11-24 by [Q3](#q3)**`, keeping any words after it, and the D is settled (an open
  D). It refuses while the Q is still open: wait for the answer, or supersede the D. When the answer
  does not agree, supersede the D with a new one (`factory mark … superseded --by d5`).
- A D in a `blocked_by` never blocks: it is decided. A ticket that can go on against a provisional
  answer names the D, not the Q, and `factory ready` lists it with the decision it stands on.
- `factory waiting` lists a provisional D under the person its Q waits on. Once that Q is answered,
  `factory check` warns `PROVISIONAL_STALE` on the D until it is confirmed or superseded.
- Provisional is for an architect's call that rests on an answer still to come, from someone a
  person has said answers only in batches (or whom the ticket records in `waiting_on` as such). The
  agent never judges that on its own. The Q is still asked, and a decision that is a person's to make
  is never made provisional for them unless they said to. [work.md](work.md) step 2.3 says when.
- A call made for an absent owner is a provisional D on a Q the agent writes too, under *Open questions
  (owner)* (`factory new item "<ref>" q --title "…" --waiting-on owner`), never free text. Only the
  person's own words ("no questions this round") allow it, and never for a call that is not cheap to undo.
  `factory waiting --who owner --questionnaire` shows each such D under its Q as `Taken for now:` (also
  after its ticket is done), and `--json` lists them as `data.calls`. [work.md](work.md) step 2.3 has
  the steps. `check` warns `FREE_TEXT_CALL` on "(owner to confirm)" in a ticket's prose outside a
  provisional D.

An item runs from its heading to the next heading at the same or a higher level. An AC is its list
item.

**The `## Links` section** is optional, just before `## Outcome`: pointers to a document, a recording or a web
page, in plain Markdown so any viewer shows them (frontmatter stays flat). One line per link:

```markdown
## Links
- [Name](https://example.test/page) — a note
- [Load test results](docs/modules/billing/notes/07-loadtest.md)
- [Bug recording](/<folder>/bug.mp4) @laptop
- [Raw clip](/<folder>/raw.mp4) — before the fix @laptop
```

With both a note and a machine, the note comes first and `@machine` last (the order `tix` reads).

A target is a URL, a repo-relative path (from the repo root) or an absolute path. An absolute path works on one
machine only, so it needs `@<machine>` after the link. The note after ` — ` is optional. `factory check` reads
the section (`LINK_FORMAT`, `LINK_LOCAL`, `LINK_REPO`); the CLI opens no URL and copies no file. A retire pass
keeps the section's text with the ticket's other history (`owed` counts its lines), it is not a live link.

## 3. Frontmatter

Ticket:

```yaml
---
uid: 01J8ZQ4M7K2N5T9XW3E6VBHCDA   # optional: a ULID, first line, written once, never changed (see below)
type: build              # build | decision | grilling | task | bug | spike | verify | incident, or a list: [decision, build]
status: open             # see section 4
status_note: null        # one line: the date and why, e.g. "merged in PR 208, Nov 16"
waiting_on: null         # owner | client | dba | infra | ops (a person, not a ticket)
blocked_by: []           # refs, see below
blocked_note: null       # one line when a blocker needs words
related: []
superseded_by: null      # a ref
pr: []                   # pull request numbers
cards: []                # tracker items this ticket implements
risk: []                 # risk tags, e.g. [money]: gates with a matching when.risks are owed
afk: false               # true: an agent can finish it without a person
---
```

Map:

```yaml
---
status: active           # charted | active | paused | closed | retired | superseded
card: null               # the module's tracker card, or null
superseded_by: null      # a space name
---
```

- `paused`: the plan is stopped on purpose. Its open tickets stay open, `factory ready` does not offer them and the board shows the module as paused; `factory status <space> active` resumes it. A paused map is not closed, so it can be partly retired. Pausing one ticket is not a thing: a ticket not planned now stays `open`.
- `uid`: optional identity that survives renumbering and retirement: a ULID (26 characters, `0-9` and
  `A-Z` without `I`, `L`, `O`, `U`), the first frontmatter line, written once and never changed. With
  `tickets.uid` on in `.factory/config.json`, `factory new ticket` writes one and `factory migrate <space> --write`
  adds one to tickets that lack it; without the flag nothing is written. A `uid` another tool wrote is accepted
  whatever the flag says. A provider's own id is never a second `uid`; it goes in `cards`.
- **Once a field is in frontmatter, its body line is deleted.** Never keep `Status:` in the body too.
- No `id`, `module`, `title`, `created` or `updated`. The path, the H1 and git already hold them.
- `risk`: tags the project defines (`money`, `auth`, `data`). A gate whose `when.risks` names one is owed
  when a ticket the change closes carries it. Path globs catch a risky file; this catches a risky ticket.
  `factory new ticket … --risk <tags>` writes it.
- A data repair (data a fault left wrong) is a `task` tagged `risk: [data]`, never a type of its own, so
  the gates a project owes for data changes are owed for it; a person runs its script
  ([incident.md](incident.md) step 4).
- A change that crosses a trust boundary (a route, an upload, a login path, an outbound call, a
  dependency) is tagged `risk: [security]`, so `/factory work` runs the security role before tdd
  ([security.md](security.md)).
- A change a person on call must be able to see (a job, an outbound call, a retry, a new entry point,
  a typed event or an alert) is tagged `risk: [observability]`, so `/factory work` runs the
  observability role before tdd ([observability.md](observability.md)).
- A change on a path where speed matters (a query in a loop, a read with no limit, a route or job on
  data that grows) is tagged `risk: [performance]`, so `/factory work` runs the performance role
  before tdd ([performance.md](performance.md)).
- A change to what a user sees (a screen, a route that renders one, a control shown or hidden by
  permission) is tagged `risk: [ui]`, so `/factory work` runs the browser role once tdd has built it
  ([browser.md](browser.md)).
- `type: incident`: a fault in running software, worked by [incident.md](incident.md). Its template's
  sections (*Impact*, *Timeline*, *Mitigation*, *Root cause*, *Repair*, *Review*) all stay; `check` reports a
  missing one. It goes in the failing module's space, or an `incidents` space when no module owns it.
- `waiting_on` with `open`: the ticket is worked *with* that person (a grilling). With `blocked`: it cannot
  move until they act outside a session.
- `waiting_on`: `owner` is whoever owns the project, `client` the business it is built for, `dba`
  whoever applies database changes, `infra` whoever owns the network and platform, `ops` a person
  with access to a host or a secret store.
- **The YAML subset:** `key: value`, `key: [a, "b c"]`, `null`, `true` / `false`, integers, and `#`
  comments. One line per key, nothing nested, nothing multi-line. Quote any value that contains `#`,
  `:` or a comma.

**References** (in `blocked_by`, `related`, `superseded_by`) are always quoted. YAML reads a bare
`010` as the number 8 and rejects `08`.

| Ref | Means |
|---|---|
| `"05"` | ticket 05 in this file's space |
| `"05#q3"` | Q3 in that ticket |
| `"billing 05"` | a ticket in another space |
| `"billing 05#q3"` | an item in it |
| `"billing#q3"` | an item in that space's top `map.md` |

## 4. Status

| Status | Means | Required with it |
|---|---|---|
| `open` | not started | |
| `in-progress` | being worked on now | |
| `blocked` | cannot move | `blocked_by`, `waiting_on` or `blocked_note` (a note alone is a valid reason; `factory waiting` lists it under unassigned) |
| `needs-verification` | built, and a person must look at evidence before it moves on: the evidence is staged and awaits the owner's verdict, or is still owed (not taken yet; `waiting_on` names who owes it). A code-only ticket skips it | `waiting_on` (`owner` when `factory status` is not told otherwise); `factory status` sets it before any evidence exists and warns `EVIDENCE_OWED`, and `factory accept` refuses until `factory evidence check` passes |
| `in-review` | built and not merged: a PR is open, or the work sits on a branch | `pr`, or the branch in `status_note` |
| `done` | merged (a `build` or `bug` ticket needs `pr`, or a merge commit in `--note` that the base branch holds (the configured `baseBranch`, else `main`, `master`, or what `origin/HEAD` names; `origin/<name>` before the local branch); `factory status` refuses otherwise, naming the ref it checked, and only warns when no base branch is here to check. Teams without pull requests give the merge commit in `--note` (or `--pr direct`); the guard catches mistakes, not dishonesty), or (for a decision ticket) its *Outcome* is written, or (for an incident) its *Review* is written and its fix and repairs are filed | |
| `dropped` | will not be done | the reason in `status_note` |
| `superseded` | replaced | `superseded_by` |

- **Categories.** `factory statuses [--json]` prints this table from the one list the checks read
  (`lib/statuses.mjs`), each status with a category a tool can map its own columns to: `open` (`open`,
  `blocked`: nobody is working it), `active` (`in-progress`), `review` (`in-review`,
  `needs-verification`: built, a person looks next), `done` (`done`), `closed` (`dropped`,
  `superseded`). Map statuses (`charted`, `active`, `paused`, `closed`, `retired`, `superseded`) are
  listed apart; `retired` is never a ticket status.
- Set the status **in the same commit** as the work that changes it: `in-progress` when you start,
  `in-review` with `pr:` when the PR opens, `done` when it merges. `factory status` refuses a shape
  the table forbids.
- **Claims.** `factory status "<ref>" in-progress` takes the ticket's claim itself (refused, naming
  the holder, when another worktree holds it); a closed status or `open` releases it. The detail
  (`claim`, `release`, `--take`, staleness, sweeping) is in [board.md](board.md).
- **The board.** `factory board --json` shows every ticket where it really is, worktrees included;
  `factory board --mirror` rebuilds the folder a board viewer reads, and `status`, `new`, `mark`,
  `claim`, `release`, `accept` and `reject` keep it current. See [board.md](board.md).
- The status is one word. The date and the reason go in `status_note`.
- **Verification.** A ticket with evidence (a scenario the owner must see), built and proved, goes to
  `needs-verification` with `factory status "<ref>" needs-verification` and stops there for the
  owner's verdict. Built on a branch with the evidence not yet taken, it may go there first with
  `--waiting-on <who>` naming who owes it; `factory waiting` lists it as `(evidence owed)`. Once the evidence is staged and passes,
  it is the owner's turn: `check` warns if it still waits on someone else, and `waiting` lists it under the owner. A ticket with nothing
  staged (code only) leaves with `factory status "<ref>" in-review`. A code-only ticket goes straight to `in-review`. With a scenario list staged
  (passing or not), a plain `status` cannot move a ticket out of `needs-verification` except to `blocked` or `dropped`; the verdict is
  `factory accept "<ref>" --relayed "…"` (to `in-review`) or `factory reject …` (back to
  `in-progress`).
- **Readiness fixtures.** What `factory ready` counts as ready is recorded in `test/fixtures/readiness/`
  (a small repo and an `expected.json`, one case per rule). Any other tool that answers "what can be built
  next" runs its own rule against them; a change to the rule changes them in the same commit.
- Within a module, **ticket frontmatter is the source of truth for status.** The map's table follows
  it.

## 5. Links

In prose, always write a real relative link:

| Target | Write |
|---|---|
| an item in the same file | `[Q3](#q3)` |
| a ticket or item in the same space | `[05 Q3](05-approve-refunds.md#q3)` |
| a ticket or item in another space | `[billing 05 Q3](../../billing/issues/05-approve-refunds.md#q3)` |
| an item in a map | `[billing Q3](../billing/map.md#q3)` |

- Link text is `<space> NN`, `<space> NN Q3`, `NN`, `NN Q3` or `Q3`. Put the explanation outside the
  link: `blocked on [05 Q3](…#q3), the approver question`.
- A blocker goes in frontmatter **and** may be explained in prose. Frontmatter says that it blocks;
  prose says why. If they disagree, frontmatter wins.

### Evidence lines

A ticket whose work has evidence carries, in its *Outcome*,
one `Evidence:` line per evidence subject, whatever its status (open, in-progress,
needs-verification, in-review, done), so a person reading the ticket in a Markdown viewer reaches
the evidence from it. A subject is the ticket itself, or each tracker card in its `cards:` when
evidence is kept per card (`evidence.dir` with `{id}`), so several tickets that share a card each
link the card's folder.

```markdown
- Evidence: [pay-01 write-up](../../../../evidence/pay-01-refund-screen/pay-01-evidence.md)
- Evidence: [12345 write-up](file:///evidence-root/shop/12345/12345-evidence.md) · [card 12345](https://tracker.example/12345)
```

- Each line links the subject's write-up (`<id>-evidence.md`), or its folder when there is no write-up
  yet, and, when the config sets `tracker.cardUrl`, the card.
- `factory evidence link <ticket>` prints the lines; paste them, never type a path. It reads, it never
  edits the ticket. A folder inside the repo is a link relative to the ticket file; one under a
  per-machine evidence root is a `file:///` link.
- The ticket links; it does not re-list. The proof of each AC stays stated in the write-up
  ([evidence.md](evidence.md) step 5), and the *Outcome*'s AC bullets stay as [work.md](work.md) step 5 says.
- A link into a per-machine root, or into a git-ignored folder, works on that machine only.
  The card link is the durable one, once the person has attached the evidence to the card and
  emptied the folder, so `evidence link` only warns about a missing folder when it printed the
  card link. `factory check` does not report a missing target for a link the command printed (a
  `- Evidence:` bullet in the *Outcome*, labelled `<id> write-up` or `<id> folder`); any other link
  there is checked as usual.

### Build screenshots

`factory evidence shot` appends one entry per kept screenshot to a `## Build screenshots` section of the
ticket, between `<!-- build-shots:begin -->` and `<!-- build-shots:end -->` (just before `## Outcome`, else at
the end). The CLI writes the block: add entries with the command, never edit one. `factory evidence check`
warns `BUILD_SHOT_MISSING` (an entry whose file is gone) and `BUILD_SHOT_UNLINKED` (a shot kept on the current
branch that this ticket's entries do not link), and it does so for a ticket with no evidence pack too. An entry is
two lines: `- <NNN> · <YYYY-MM-DD HH:MM+hh:mm> · <sha>[ dirty] · <note>`, then `  ![<NNN>](file:///…)`, the image as
a file URL. Beside each image the folder holds `<NNN>.json` (note, time, commit, branch, ticket). A begin marker
without its end marker is an error; fix the markers by hand.

## 6. Module map

The Tickets table sits between two markers and is **generated** by `factory map --write`:

```markdown
<!-- tickets:begin view=kanban -->
| # | Ticket | Type | Blocked by | Waiting on | Status | PR |
|---|---|---|---|---|---|---|
| 01 | [Title](issues/01-slug.md) | task | — | — | open | — |
<!-- tickets:end -->
```

- It lists the tickets in the map's own sibling `issues/` folder, in number order.
- Columns are fixed. *Blocked by* links each ref. *Status* is the frontmatter status, then ` — ` and
  `status_note` when there is one. Empty cells are `—`.
- Never edit between the markers. `factory check` fails when the block is stale.
- Two branches that both changed tickets conflict on this block. Merge the tickets first, then run
  `factory map --resolve`: it replaces the conflicted block with the table regenerated from the merged
  frontmatter, and refuses (`MAP_CONFLICT`) if conflict markers sit anywhere outside the block.
- A module that wants extra columns keeps a separate hand-written table under another heading.
- A map's *Open questions (owner)* are Q headings (section 2), not a numbered list.

## 7. Pull requests

The PR body's `## Tickets` and `## Acceptance` sections link tickets and ACs in the section 5 form.
`factory pr body` writes them (see `references/pull-request.md`).

## 8. Checking

`factory check` reports `path:line  LEVEL CODE  message`, exit 1 on any error.

| Code | Check | Level |
|---|---|---|
| `FM_PARSE` | frontmatter is outside the subset | error |
| `FM_KEY` | a frontmatter key the convention does not define | error |
| `UID_SHAPE` | a ticket's `uid` is not a ULID | error |
| `UID_DUP` | two tickets in the repo carry the same `uid` | error |
| `UID_MISSING` | a ticket has no `uid` and `tickets.uid` is on (never otherwise) | warning |
| `FM_TRACKER_KEY` | an old tracker-named field (`ado`, `jira`, `linear`, `github`, `trello`, `asana`, `shortcut`, `clickup`): it is `cards` (`card` on a map) whatever the tracker; `factory migrate <space> --write` (or `factory migrate <ref> --write` for one ticket) renames it | error |
| `FM_ENUM` | `status`, `type`, `waiting_on` or `afk` outside its values | error |
| `FM_REF` | a `blocked_by` / `related` / `superseded_by` ref resolves to no file or no anchor | error |
| `FM_MISSING` | a ticket or map added after `modules.legacyBefore` has no frontmatter | error |
| `DUP_NUM` | two tickets share a number in one space | error |
| `DUP_ANCHOR` | two items share an id in one file | error |
| `ITEM_ID` | an anchor's id does not match its visible label (`q3` on `Q4`) | error |
| `ANCHOR_ALONE` | an item anchor on a line of its own | error |
| `LINK` | a relative link's file or fragment does not exist | error |
| `MAP_STALE` | the generated table differs from frontmatter | error |
| `MAP_ROW_DRIFT` | a map with no generated table (no `tickets:begin`) has a row whose status word differs from its ticket's status; adding the markers and running `factory map --write` ends the drift (the status column is named in the message; see `modules.mapStatusHeaders`) | warning |
| `DEP_CYCLE` | tickets block each other in a loop | error |
| `ITEM_REMOVED` | an item present at `--since <ref>` is gone | error |
| `PROVISIONAL_REF` | a `**Provisional on …**` marker names no Q, a Q that does not exist, or an item that is not a Q; or it sits on an item that is not a D | error |
| `PROVISIONAL_STALE` | a provisional D whose Q is answered (or dropped): confirm it or supersede it | warning |
| `FREE_TEXT_CALL` | "(owner to confirm)" in a ticket's prose outside a provisional D: make it a D on a Q, then `factory mark … provisional` | warning |
| `BLOCKERS_DONE` | a `blocked` ticket that waits on no person and whose every blocker is closed (done, retired, answered); a dropped or superseded blocker is named for a look. The check changes no status | warning |
| `BLOCKER_DECIDED` | a D (not a provisional one) in `blocked_by`: it never blocks, so use `related` | warning |
| `STATUS_SHAPE` | `blocked` with no blocker, waiting_on or blocked_note, `needs-verification` waiting on no one, `superseded` with no `superseded_by`, `in-review` with no PR or note, `done` build or bug ticket with no PR or note, `dropped` with no note | warning |
| `LINK_FORMAT` | a line of a ticket's `## Links` section that is not `- [Name](target) — note @machine` (note and @machine optional, @machine last) | error |
| `LINK_LOCAL` | a `## Links` target that is an absolute path with no `@<machine>` | error |
| `LINK_REPO` | a `## Links` target that is a repo-relative path to a file that does not exist | warning |
| `H1_NUM` | the H1 does not start with the file's number | warning |
| `INCIDENT_SECTION` | an `incident` ticket is missing one of its sections | error |
| `HUNT_TAG` | a hunt report's finding (`### FN — …`) has no `**Tag:**` line, or a tag other than verified, inferred or checked against the data | error |
| `HUNT_REREAD` | a finding has no `**Re-read:**` line, or one that does not start pending, confirmed or refuted, a confirmed or refuted verdict without `fresh session` (who re-read it), or its `**Ticket:**` names a ticket while the re-read is not confirmed | error |
| `HUNT_TICKET` | a finding's `**Ticket:**` is neither `none…` nor a ref to a ticket that exists | error |
| `HUNT_DUP` | two findings in one report share a number | error |
| `RETIRED_ROW` | a row of the *Retired tickets* table does not read as one, or its markers are missing or unclosed | error |
| `RETIRED_GAP` | a number from 01 up is neither a ticket nor a retired row, a row that was in the last commit is gone, or a row's number is also a live ticket | error |
| `RETIRED_LIVE` | a space whose map is `retired` still holds a ticket file | error |
| `RETIRED_REF` | a ref resolves to a retired ticket's row; says where its text is in git | info |
| `RETIRED_GAP_HELD` | a number that would be a `RETIRED_GAP` is held by another branch or worktree, so it is not an error until that branch merges or is deleted; names where | info |
| `PLACEHOLDER` | an open ticket or map still has an empty item (`Q1 — `), an empty to-do, or an empty `## Seams` from the template | warning |
| `AFK_THIN` | an open `afk: true` ticket with no *Why* or no AC; `factory ready --afk` leaves it out | warning |
| `CLAIMED` | a ticket this worktree changed, or a status you set, is claimed by another worktree | warning |
| `CLAIM_STALE` | a claim with no activity for over 4 hours | warning |
| `CONTENDED` | a ticket or a space map changed in two or more worktrees since they diverged | warning |
| `EMPTY_ROOT` | no map or ticket under the modules root | warning |
| `MAP_CONFLICT` | a map's generated table could not be regenerated because of a merge conflict in it | error |
| `ADR_DUP_NUM` | two ADRs share a number | error |
| `ADR_FM` | an ADR's frontmatter is outside the subset | error |
| `ADR_STATUS` | an ADR's status is not proposed, accepted, deprecated or `superseded by ADR-NNNN` | error |
| `ADR_REF` | `superseded by ADR-NNNN` names an ADR that does not exist | error |
| `RETIRE_FACTS_MISSING` | `retire --check-facts` (and `--write`): `facts.json` or `gaps.md` is missing; run the gather step of `/factory retire` first | error |
| `RETIRE_FACTS_SHAPE` | `facts.json` is not JSON, or a field is missing, malformed or outside the format: short `commit`, empty `features`, a `holds` claim with no cite or no feature, a feature or ticket not listed, a bad cite path (`references/retire.md`) | error |
| `RETIRE_FACTS_UNCOVERED` | a ticket of the space has no claim and no gap naming it (a warning when `retire --merge` reports it) | error |
| `RETIRE_MERGE_PART` | `retire --merge`: a part file under `parts/` does not parse (no JSON block, bad JSON, an unknown gap kind, a gap without exactly one `From:`), or there are no parts; nothing is written | error |
| `RETIRE_MERGE_EXISTS` | `retire --merge`: `facts.json` or `gaps.md` already exists; `--force` replaces both | error |
| `RETIRE_MERGE_FEATURES` | `retire --merge`: two features differ only by case, hyphen or a trailing `s`; rename one in the parts and merge again | warning |
| `RETIRE_WORKTREE_EXISTS` | `retire --worktree`: the path `<repo>-retire-<space>` beside the repo already exists | error |
| `RETIRE_WORKTREE_UNKNOWN` | `retire --worktree --remove`: that path is not a registered worktree; nothing is removed | error |
| `RETIRE_WORKTREE_REMOVE` | `retire --worktree --remove`: git refused (new or changed files); copy them out, then add `--force` | error |
| `RETIRE_WORKTREE_FAILED` | `retire --worktree`: git could not create the worktree | error |
| `RETIRE_WORKTREE_DIRTY` | `retire --worktree`: the main checkout has uncommitted changes the worktree does not hold | warning |
| `RETIRE_FACTS_CITE` | a cited path is not a file at the recorded commit (absent, or a directory) | error |
| `RETIRE_FACTS_STALE` | a cited file, or a ticket file or the map of the space, differs between the recorded commit and the working tree; gather again | error |
| `RETIRE_GAP_SHAPE` | a gap in `gaps.md` is outside the format: heading (also a gap-like heading not at `###`), a `From:` or `Code:` line missing, repeated or outside any gap, a `Verdict:` line anywhere (verdicts are in the table), a table row with no entry or an entry with no row, or a code fence or `<!--` comment never closed (names the line it opened on) | error |
| `RETIRE_GAP_UNREVIEWED` | the `Reviewed:` line of `gaps.md` is blank or missing: the person has not said they read the pre-filled verdicts | error |
| `RETIRE_GAP_VERDICT` | a gap's verdict is blank or none of `code is right`, `drop`, `ticket: <ref>` | error |
| `RETIRE_GAP_REF` | a `ticket:` verdict names a ref that does not resolve to a live ticket, or one in the retiring space | error |
| `SYNC_NO_BASE` | `sync --plan`: the configured base branch is neither `origin/<b>` nor a local branch, so `onBase` and `elsewhere` are empty | warning |
| `SYNC_NO_FILE` | `sync --apply`: `.factory/runs/sync/<space>/proposals.md` does not exist | error |
| `SYNC_MALFORMED` | `sync --apply`: the file or a row is outside the format in `references/sync.md` (heading, `Base:` line, columns, a cell, a status, `Sure`, a repeated or missing ticket number; names the line) | error |
| `SYNC_UNSIGNED` | `sync --apply`: `Reviewed:` is blank or missing | error |
| `SYNC_STALE` | `sync --apply`: the file's base commit differs from the base branch now (or the base branch is not here); run the plan again | error |
| `SYNC_NO_TICKET` | `sync --apply`: a row names a ticket that is not in the space | error |
| `SYNC_NOW_DIFFERS` | `sync --apply`: a row's `Now` is not the ticket's status today | error |
| `SYNC_TERMINAL` | `sync --apply`: a row moves a `done`, `dropped` or `superseded` ticket | error |
| `SYNC_PERSON` | `sync --apply`: a row sets a ticket the plan marks `person` (decision, grilling, open Q, waits on someone) | error |
| `SYNC_SUPERSEDED_BY` | `sync --apply`: a row proposes `superseded` with no *Superseded by* | error |
| `SYNC_SHAPE` | `sync --apply`: the change would be refused by `factory status` (a `STATUS_SHAPE`-style gap, a bad ref, a claim held elsewhere, no frontmatter, `done` with no merge) | error |
| `SYNC_PARTIAL` | `sync --apply`: a write failed after every check passed (a file changed or was locked in between); names what was already set | error |
| `LESSON_ID` | a lesson heading that is not `## <a id="F-001"></a>F-001 — Title`, an anchor that differs from the id, or an id with the wrong prefix for its folder (`F-` factory, `L-` project) | error |
| `LESSON_DUP_ID` | two lessons share an id | error |
| `LESSON_FIELD` | a lesson with a missing, empty, repeated or unknown `**Field:**`, or tags that are not kebab-case words | error |
| `LESSON_DATE` | a lesson date that is not a real YYYY-MM-DD | error |
| `LESSON_STATUS` | a lesson status other than active, promoted or retired | error |
| `LESSON_LONG` | a Lesson of more than two sentences | error |
| `LESSON_EVIDENCE` | an evidence entry that is not `none` or a ticket ref (`<space> <NN>` or `<project>/<module>/<NN>-<slug>`), names no ticket that exists, or is listed twice | error |
| `LESSON_FIX` | a promoted lesson with no `**Fix:**`, or a `**Fix:**` that is not a ticket ref that resolves (ledger-form refs: form only) | error |
| `LESSON_WORD` | a word on the machine file's `ledger.redact` list in a factory lesson (a project's lessons are not scanned for words) | error |
| `LESSON_SECRET` | a token, key or long random string in any lesson file, factory or project | error |
| `LESSON_SCAN_SKIPPED` | the machine file exists but is invalid, so the word scan of factory lessons did not run (silent when there is no machine file) | warning |
| `LESSON_PROMOTED_OPEN` | a promoted lesson whose fix ticket is not `done` | warning |
| `LESSON_INDEX` | a lessons folder with topic files and no `INDEX.md`, or an `INDEX.md` that does not list one | warning |

By default `check` reports migrated files only and counts the legacy ones; `--all` adds legacy
files, with every finding there lowered to a warning. `FM_MISSING` and `MAP_ROW_DRIFT` are always
shown, because both concern files a project is still moving across.

## 9. Legacy fallback

A file without frontmatter is read from its body lines. `Status:` is matched case-insensitively,
after stripping `*`, `` ` `` and `✅` and reading a curly apostrophe as a straight one, against these
rules in order; the original text becomes `status_note`. "Starts with the word" means the word ends
there: `fixed` matches *Fixed Nov 18*, not *Fixedly*.

| # | Pattern | Status |
|---|---|---|
| 1 | `superseded` anywhere | `superseded` |
| 2 | starts with `dropped`, `won't`, `wontfix` or `cancel`; or starts with the word `closed` and contains `won't`, `wont` or `out of scope` (with spaces or hyphens) | `dropped` |
| 3 | starts with the word `blocked`, `parked` or `waiting on` | `blocked` |
| 4 | starts with `built` and contains `on branch`, `on claude/`, `not merged`, `not yet run` or `on the provisional` | `in-review` |
| 5 | starts with `in progress`, `in-progress`, `building` or `partly built` | `in-progress` |
| 6 | starts with the word `resolved`, `decided`, `settled`, `done`, `built`, `merged`, `answered`, `fixed`, `written`, `verified` or `closed` | `done` |
| 7 | starts with `open`, `not started` or `charted` | `open` |
| 8 | anything else | `unknown` (raw text kept, never guessed) |

`Type:` maps the same way: `fix` becomes `bug`, `task (AFK)` becomes `task` with `afk: true`, and
`a + b` becomes `[a, b]`. `Blocked by:` is kept as `blocked_note`; refs are pulled from it only when
it is bare numbers (`01`, `03–07`, `04, 05`).

## 10. ADRs and the glossary

- A decision is an **ADR** (`factory new adr --title "…"`, in the config's `adr.dir`, default
  `docs/adr`) only when all three hold: it is hard to reverse, it would surprise a later reader, and
  it had a real alternative. Anything else stays a D item. Write the ADR **when the decision is made**,
  not when the ticket is retired, and link it from the D item that records the choice.
- A new domain word goes into `GLOSSARY.md` at the repo root the moment it is settled. When the repo has a root `GLOSSARY-MAP.md`, a word that belongs to one feature goes into `<features.dir>/<feature>/GLOSSARY.md` instead, with a line in `GLOSSARY-MAP.md`.
- A feature document is a folder, `<features.dir>/<feature>/`: `overview.md`, one file per part, and `out-of-scope.md` (a `##` item per rejected idea, written with `factory new out-of-scope <feature> --title "…"`). Older flat files and `.out-of-scope/` still pass `factory check`.
- An ADR is never edited silently. A change of mind is a dated `## Update, YYYY-MM-DD` section in the
  same file, or a new ADR that supersedes it (`--status "superseded by ADR-NNNN"` on the old one).
- Before building, `/factory work` reads the ADRs and glossary entries for the area. A ticket that
  contradicts an accepted ADR is not built: stop and ask. The review reports a diff that contradicts one as a
  finding.

## 11. One home per decision

A decision is written once.

- A decision that shapes the whole module is a D item in the map's *Decisions so far*, in full.
- A decision taken inside a ticket is a D item in that ticket's *Decisions* (`factory new item "<ref>" d --title "…"`). The map gets one line under *Decisions so far* that links to it: `- [short title](issues/NN-slug.md#d1)`. The map is an index to it, not a second copy.
- Never the same decision in both. Superseding works as for any D item: a marker line, never a deletion.
- Applies to maps written from the map template on; an existing map is not rewritten to fit.

## 12. Retiring

A finished module stops costing context without breaking a link or reusing a number. `factory retire --plan <space>`
says whether a module can retire, what points into it and what a harvest owes; `factory retire --write <space> --harvest <file>`
leaves what is described here.

- A retired space keeps its top `map.md` as a **tombstone**: `status: retired`, the destination in a line,
  links to the ADRs and docs the harvest wrote, and a generated **Retired tickets** table. Its ticket
  files and nested maps are deleted. Git is the archive.
- The table sits between `<!-- retired:begin -->` and `<!-- retired:end -->`, one row per ticket:

  ```markdown
  | # | Ticket | Was | Knowledge went to | Last commit |
  |---|---|---|---|---|
  | <a id="t05"></a>05 | Title | `docs/modules/billing/issues/05-slug.md` | [ADR](../../adr/0003-x.md) | `1a2b3c4d5e6f` |
  ```

  A retired ticket that had a `uid` keeps it: the row ends `` `1a2b3c4d5e6f` <!-- uid: 01J... --> |``, a comment
  inside the last cell (same five columns, nothing shown on the page). A row without it is still valid, so
  tombstones written before `uid` existed stay as they are. `migrate` and `sync` never touch a `uid`.

  The row's anchor is `t05`. `git show <commit>:<path>` returns the ticket as it was. `factory map --write`
  never touches the block, and `factory check` fails when a row is removed or edited so it no longer reads as one.
- **A number is still never reused.** `new ticket` takes the highest number among the live tickets and the
  retired rows, plus one. A retired space takes no new ticket.
- **A ref to a retired ticket still resolves.** `"billing 05"` in `blocked_by`, `related` or `superseded_by`
  passes `check` (as `RETIRED_REF`, info); a blocker that retired counts as done; a link written `[x](...#t05)`
  to the tombstone row is how a Markdown link points at it. An item ref (`billing 05#q3`) resolves too, but the item's
  text is only in git.
- `--write` takes a **harvest file**, JSON the agent writes: `space`, `destination` (one line), `links` (`{label, path}` of the
  ADRs and docs the knowledge went to), `unverified` (claims it could not check against the code, shown on the tombstone),
  and `tickets`, one key per ticket number: `{to: [paths], note}`. It then deletes the ticket files and any nested maps, and
  relinks every Markdown link in the repo that pointed at one to its row (`map.md#t05`); a link to an anchor the old map had, which is
  gone, loses its fragment. Frontmatter refs stay as they are and resolve through the rows. Plain-text mentions (a code comment, a path in
  prose) are printed for a person, never edited.
- `--write` is all or nothing. It refuses when the module is not retirable, when a ticket file has uncommitted changes or is in no commit
  (the row's commit must hold its text), or when the harvest file misses a ticket. It snapshots the files it touches and puts them back
  when `factory check` over the whole repo would gain an error; errors that were already there do not stop it.
- `--write` also runs `factory retire --check-facts <space>` first, and changes nothing when it finds anything. The check reads
  `.factory/runs/retire/<space>/facts.json` and `gaps.md` (formats in `references/retire.md`) and fails unless both exist, every
  ticket is covered by a claim or a gap, every cited path exists at the recorded commit and has not changed since, and every gap has a
  verdict. It never judges whether a claim is true.
- A whole retirement needs a closed map (every ticket `done`, `dropped` or `superseded`, no open Q, no live
  ticket in another space blocked by it); a partial one retires only the finished tickets of a live map
  (`retire.md`).
