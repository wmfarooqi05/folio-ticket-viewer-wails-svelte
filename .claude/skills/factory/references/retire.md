# /factory retire <space> [--facts-model <m>] [--write-model <m>]

**Outside the loop.** It tidies a finished module; it covers no step.

Turn the **finished** tickets of a module into one document per feature (what it is, how it works, its rules, each
rule cited to the code as it is now), the few ADRs that deserve one, and rows in the map's *Retired tickets*
table. Their tickets stop costing context; every link and number still works; git keeps the full text.
When the map is `closed` and every ticket is finished, the retirement is **whole** and the map becomes a
tombstone. Otherwise it is **partial**, and that is the normal case for a live module: the map stays as it
is, the open tickets stay as they are (planned work), and only the finished ones go. Run it again when
more is built; earlier rows are kept.
**Never commit, except the one local commit the person approves before a gather (the sync's changes, step 2)
or of a fix to cited code (step 4); the person reviews the diff and the gaps between the tickets and the code.**
The gather, the verdicts and the write agent work in a **worktree pinned to one commit**
(`factory retire --worktree <space>`, step 2), so the main checkout stays free for other work.

Two judgment steps and two plain-code steps: the CLI plans (`--plan`), agents **gather** facts against
the code, the person judges the gaps, the CLI gates (`--check-facts`), an agent **writes** the feature
documents, the CLI retires (`--write`).

## 1. Choose the models

`--facts-model <m>` is the model for the gather agents, `--write-model <m>` for the write agents. The
names are the host's model aliases. With neither flag, ask **once**, offering the `thinker` tier's model for both as the
default (one answer, not one per step). With one flag, the other step uses that model. Pass the names to the
agents you start, and record them in `facts.json` as `models` (step 3.4) and in the harvest file as
`models` (step 8), which `--write` puts on the tombstone.

## 2. Plan

Run `factory retire --plan <space> --json`. `mode` is `whole` or `partial`; `retiring` lists the finished
tickets (done, dropped, superseded) and `kept` the rest, with status and title. Everything below
(gather, check, write) is about the `retiring` tickets only. If `eligible` is false, show the reasons
(no finished ticket, an open question in a retiring ticket, a live ticket elsewhere blocked by a
retiring ticket, a ticket with no frontmatter, a map already retired) and stop. An open question in the
map or in a kept ticket does not block a partial retirement. Do not close tickets or answer questions to make it pass; those are the person's calls.
When `eligible` is false because of ticket statuses, run `/factory sync <space>` first, then plan again.
The sync's changes need **one local commit (no push)** before the gather below: the gate compares the
ticket files with the gather commit, and `--write` needs every ticket file committed. The sync procedure
asks the person for that commit at its end; if it is still missing here, ask for it now. When the map is
the only thing left (every ticket finished), `factory status <space> closed` sets it, and refuses while a
ticket of the space is unfinished. Closing the map makes the retirement whole and is the person's call:
run `status` only on their word. A partial retirement never needs it.

Ask for a **clean working tree** and commit what the gather must see (the sync's changes), then run `factory retire --worktree <space> [--json]`.
It runs `git worktree add --detach <path> HEAD` at `<parent of the repo>/<repo folder>-retire-<space>`, prints the
path and the commit, and refuses (`RETIRE_WORKTREE_EXISTS`, exit 1) when that path exists; it warns
(`RETIRE_WORKTREE_DIRTY`) when the main checkout has uncommitted changes, which the worktree does not hold.
**Steps 3 to 8 run in that worktree**: the agents read the code there, the feature documents, ADRs and
glossary edits are written there, and the person reviews the diff there. Every `factory retire` mode run
inside it reads and writes the run files in the **main** checkout's `.factory/runs/retire/<space>/`
(found through `git rev-parse --git-common-dir`; paths in the output stay repo-relative), so they outlive
the worktree. The working tree there equals `commit`, so a cited file cannot go stale in it, and the
main checkout may change freely. The rule "**edit no file a claim cites and no file of the space**" applies
inside the worktree only; the edits step 6 decides wait until after step 9. `commit` in step 3 is the
worktree's `HEAD`, which is the commit `--worktree` printed.

Keep three things from the output:
- `owed`: per ticket and map, its D items, its Q items with their state, and whether it has an *Outcome*
  (and a `links` count when it has a `## Links` section: those lines are history, keep them in the note).
- `inbound`: every place outside the module that points in (links, frontmatter refs, and plain mentions
  such as a code comment). Links are relinked for you; **mentions are not**.
- `harvest`: a skeleton of the file you write in step 8.

## 3. Gather: one agent per about five tickets, in parallel

0. Gather the `retiring` tickets only. A kept ticket is **planned work**: do not read it as a source, name it
   in no claim or gap (the CLI refuses a `from` that names one, `RETIRE_FACTS_SHAPE`), and tell each agent
   which tickets are kept (number and title) so it does not report a feature they plan as `missing`;
   it may return `planned` for them (retire-gather.md), which `--merge` joins into `facts.json`.
1. Take `commit` = `git rev-parse HEAD` **once, before starting any agent**. Every agent reads the
   code at that commit; the CLI later refuses claims whose files changed since it.
2. Split the retiring tickets into groups of about five. **Only the first group gathers the map**
   (its decisions, rules and answered questions), so no map item is gathered or stated twice.
3. Start one subagent per group, all at once, on the facts model. Give each its ticket paths (the
   first group also the map path), `commit`, the **part file** it writes
   (`.factory/runs/retire/<space>/parts/<n>.md`, `n` the group number from 1), and this brief: *read
   `references/retire-gather.md` in the factory skill folder and follow it; write your claims and gaps
   to your part file in the shape it names; change no file else.* When an agent cannot write files,
   save what it returns to its part file yourself.
4. Merge the parts with `factory retire --merge <space> --commit <commit> [--facts-model <m>]
   [--write-model <m>] [--json]` (plain code, no model). It reads every part in numeric order and writes
   `facts.json` (`space`, `commit`, `models`, the union of the `features`, every claim with ids `c1`,
   `c2`, ... in part order) and `gaps.md` (`Reviewed:` blank, the table, the entries renumbered `G1`,
   `G2`, ... with matching anchors, rows ordered `missing`, `unchecked`, `drift`, `unrecorded`, `⚠ ` before
   the first two, every verdict `code is right`, or `drop` for a gap titled "nothing to keep"). It writes
   `gaps.md` even with no gaps. Each finding is read as follows:
   - `RETIRE_MERGE_PART` (error, exit 1, nothing written): a part does not parse (no JSON block, bad
     JSON, an unknown gap kind, a gap with no `From:`), or there are no parts. Fix the part, or send it
     back to its agent, and merge again.
   - `RETIRE_MERGE_EXISTS` (error, nothing written): `facts.json` or `gaps.md` already exists. `--force`
     replaces both; **that loses a signed `Reviewed:` line and the person's verdict edits**, so use it
     only to merge again before the person has read the table.
   - `RETIRE_MERGE_FEATURES` (warning): two features differ only by case, hyphen or a trailing `s`. The
     files are written, but pick one name, **rename it in the parts**, and merge again with `--force`.
   - `RETIRE_FACTS_UNCOVERED` (warning here; the gate repeats it as an error): a ticket no part covers.
5. Every retiring ticket must be covered by a claim or a gap. A ticket an agent returned nothing for is sent
   back to it (the `RETIRE_FACTS_UNCOVERED` warning names it), then merge again; it is not skipped.

## 4. Verdicts: the person judges every gap

Show the person the table of `gaps.md`, with each gap's description and the code compared. The code is
the source of truth, so every verdict is pre-filled (`code is right`, or `drop`); the `⚠` rows (`missing`,
`unchecked`) are where a piece may be forgotten, so read those first. The person changes only the rows
they disagree with: `code is right`, `drop`, or `ticket: <space> NN` (a live ticket in another space).
Write their changes into the table's verdict cells, then their name and the date on the `Reviewed:`
line, only when they say they have read it. **Wait for that word.** Never fill `Reviewed:` yourself.

Then run `factory retire --check-facts <space> --json`. It must exit 0 before you go on. On a
finding, fix the file and run it again; `RETIRE_FACTS_STALE` means the facts are older than a file they
cite. When cited code changed while the person reviewed (a gap fixed in the meantime), do not gather
again: ask the person for one local commit of the fix, then run `factory retire --rebase-facts <space> --to <commit> [--json]`. It
moves every cite line in `facts.json` through `git diff -U0 <old> <new>` for its file, sets `commit`,
and lists the claims whose cited line falls inside a changed hunk (or whose file is gone). Read only
those claims against the code again, fix them in `facts.json` (add claims for new code), and run
`--check-facts`. `gaps.md` and the person's verdicts are untouched. A changed ticket file or map still
means gathering again.

## 5. Write: one agent per feature, all at once

Start **one subagent per feature** named in `features` of `facts.json`, all at once, on the write model.
Each gets its **feature name**, `facts.json`, `gaps.md` and this brief: *read
`references/retire-write.md` in the factory skill folder and follow it; write only the document of your
feature; you have not read the tickets and you must not.* It writes only the claims whose `features`
name its feature; a claim in two features is stated in both documents, worded for each. Also give each:
- the **tombstone path**, the space's `map.md`: the `path` of the plan's `owed` entry of kind `map`
  that sits in the space's own folder, for the *Built by* section;
- in a partial retirement, the **kept tickets' paths and titles** (`kept` of the plan), for the *Not built yet*
  section, with `planned` in `facts.json` naming the feature each plans;
- for every gap whose verdict is `ticket: <space> NN`, the **path of that ticket** (its `path` in
  `factory index --json`, the file whose `id` is `<space> NN`), so the document can link it.

Each agent runs `factory new feature <name>` for its feature (the CLI writes `overview.md` in
`<features.dir>/<name>/`, default `docs/features`; `--part <part>` adds one file per part) and edits an existing feature document in place. It writes
that feature's files and **no ADR**: it returns its ADR candidates (title, the claim `from`, the decision,
the rejected option and why, the features it touches).

**You** then write the ADRs. Join the candidates of all agents and drop the duplicates (the same decision
from two agents is one). For each, run `factory new adr --title "<t>" --source "<from>"` once and fill
it, then link it from the *Decisions* section of every feature document it touches: edit the document
yourself, or message the agent that wrote it.

If an agent sends a doubted fact back to `gaps.md` as `unchecked` and stops, show that gap to the person,
take the verdict, and run `factory retire --check-facts <space>` again (step 4), then restart **that
feature's** write: the other agents' documents stay, and a claim named by a gap follows that gap's verdict.

**You** write what the agents only suggest: glossary terms go to `<features.dir>/<feature>/GLOSSARY.md` plus a line in
the root `GLOSSARY-MAP.md` when the repo has a `GLOSSARY-MAP.md`, otherwise to the root `GLOSSARY.md`; a rejected idea
someone will ask for again goes to `factory new out-of-scope <feature> --title "<t>"`, one `##` item in that feature's `out-of-scope.md`. Use the
`domain` role (see `references/roles.md`) for these. One to three sentences, in the project's words.
Only the repo's own words: nothing copied from a third party, nothing from a project that is not this
one. Write each ADR once, not one per agent.

## 6. Check the inbound mentions

For each `mention` in the plan, **decide** with the person: point the code comment or prose at the
new home (a feature document, an ADR), or leave it pointing at the tombstone. The scan reads only the
files git tracks, so a build folder or any ignored file is never listed. A mention inside an **applied
migration** is left as it is: editing a comment there changes the file a migration tool may checksum.
Record each decision;
**make no edit now**. A mention is very likely in a cited file, and editing it before `--write`
fails the gate (`RETIRE_FACTS_STALE`). The edits are made after step 9, saying so to the person.

## 7. Link the gaps whose verdict is a ticket

A gap with `ticket: <space> NN` does not hold up the retirement. The feature document links that
ticket (the write agent does it); put the same link in the harvest `note` of the ticket the gap came
from, so the tombstone carries it.

## 8. Write the harvest file

A JSON file outside the module (for example in the scratch folder), in the shape of the plan's `harvest`:

```json
{
  "space": "<space>",
  "destination": "one line: what this module delivered",
  "models": { "facts": "<facts model>", "write": "<write model>" },
  "links": [{ "label": "Ledger feature", "path": "docs/features/ledger/overview.md" }],
  "unverified": ["a claim you could not check against the code"],
  "tickets": {
    "01": { "to": ["docs/features/ledger/overview.md"], "note": "optional words" },
    "02": { "to": [], "note": "nowhere: git keeps it" }
  }
}
```

`models` is optional, each value one line of text; `--write` renders it as one line on the tombstone.
Every **retiring** ticket number is a key, and no kept ticket's. In a partial retirement `destination` may be
left out: the map keeps its own. `to` lists repo-relative files (a `#anchor` is allowed) that exist, the
feature documents first; with none, `note` says why. `links` lists every feature document and ADR the
retirement wrote. `unverified` holds anything still unchecked after the verdicts. Then **show the
person**: the diff of every file written, the gaps with their verdicts, and the mentions.
**Wait for a yes.** Commit nothing.

## 9. Retire

The main checkout has moved on since the gather. Before `--write`, in the **main checkout**: create the branch
`retire/<space>` from the current head, and copy in the files the retirement wrote in the worktree (feature
documents, ADRs, glossary and out-of-scope edits; copy files, commit nothing). Then run
`factory retire --rebase-facts <space> --to HEAD` (step 4), read only the claims it lists against the code,
fix `facts.json`, and run `factory retire --check-facts <space>` again (it must exit 0). A ticket or map
file of the space that changed since the gather commit means gathering those tickets again. Without a worktree
(a module nobody else edits), skip this paragraph.

On the person's yes, run `factory retire --write <space> --harvest <file>`. It runs `--check-facts`
first, and refuses and changes nothing unless that passes, the module is still eligible, every ticket
file is committed (so the row's commit holds its text), and `factory check` would not gain an error.
In a **whole** retirement it writes the tombstone, deletes the ticket files, relinks Markdown links to the
rows, and prints the mentions it left (`<space> NN` references and paths into the space's folder). In a
**partial** one it deletes only the retiring ticket files, leaves the map's frontmatter, status and open
tickets as they are, adds the rows to a `## Retired tickets` section at the end of the map (and extends
*Where the knowledge went* with this run's `links`), relinks links to the deleted tickets, and prints
the mentions of those tickets. A later run adds its rows to the same block; a whole run keeps every
earlier row. A retired ticket's `uid`, when it had one, is copied into
its row as a trailing `<!-- uid: ... -->` comment in the commit cell. A kept ticket's `blocked_by` that names a retired ticket resolves to its row.

Remove the worktree: `factory retire --worktree <space> --remove` (by its exact path; it refuses a path that is
not a worktree of this repo, and `RETIRE_WORKTREE_REMOVE` while it holds new files, so add `--force` once they are
copied into the main checkout). Now apply the mention edits decided in step 6 (the gate has passed and the files are no longer
needed unchanged), then run `factory map --write` and `factory check`, and report: the feature documents and ADRs, the
tombstone path, the rows, the files relinked, the mentions left. Say plainly what you did not verify.

## The gathered files and their gate

The gather step writes two files under `.factory/runs/retire/<space>/` (git-ignored run records), which
`factory retire --merge` builds from the agents' `parts/<n>.md` (step 3.4).
`factory retire --check-facts <space> [--json]` reads them, and `--write` runs the same check first
and changes nothing unless it passes. The check is plain code: shape, coverage, freshness and
verdicts. It does not judge whether a claim is true.

**`facts.json`**, one JSON object and no other field (`planned` is the only optional one):

| Field | Meaning |
|---|---|
| `space` | the space being retired |
| `commit` | the commit hash the claims were gathered at |
| `models` | `{ "facts": "<model>", "write": "<model>" }` |
| `features` | the names of the features the module touched |
| `planned[]` | optional: per kept ticket that plans part of a feature, `{ "ticket": "03", "features": ["ledger"] }`; the ticket must be a kept one, the features from the list above (`RETIRE_FACTS_SHAPE` otherwise) |
| `claims[]` | per claim: `id` (unique), `from`, `text` (one or two sentences), `status`, `features` (names from the list above), `cites` |

`from` is a ticket number (`"05"`, the ticket as a whole), `"05#d2"`, or the space's map (`"map"`, `"map#d1"`).
The item part is the item's anchor, **lower-case letter then number**: `#d2`, `#ac1`, `#q3`, `#r1`; `05#D2`, `map.md#d1` and `billing 05#d2` are refused.
`status` is `holds` or `superseded`. `cites` is a list of `{ "path", "line", "symbol" }`: a repo-relative
path with `/`, the line, and the function or class name. A `holds` claim cites at least one place; a claim
that cannot is not a fact, so it goes to the gaps.

**`gaps.md`** opens with the `Reviewed:` line and one table, then one entry per gap (bold labels are fine):

```markdown
# Gaps: <space>

Reviewed:

| # | Kind | Title | From | Verdict |
|---|---|---|---|---|
| [G1](#g1) | ⚠ missing | refund emails the customer | 05#ac2 | code is right |
| [G2](#g2) | drift | the title of the gap | 05#d2 | code is right |

### <a id="g1"></a>G1 — missing: refund emails the customer
The ticket says a refund emails the customer; the code sends nothing (`src/refund.js` `refund`).
From: 05#ac2
Code: src/refund.js, the function refund

### <a id="g2"></a>G2 — drift: the title of the gap
The ticket says rounding is down to the cent; the code rounds up to the next cent (`src/pay.js` `pay`).
From: 05#d2
Code: src/pay.js, the function pay
```

The kind is `drift`, `missing`, `unrecorded` or `unchecked`. The one or two sentences under the
heading say what the ticket said and what the code does; the check ignores them, the person and the
write agent read them (never start one with `From:`, `Code:`, `Verdict:` or `Reviewed:`). `From:` names the ticket
item (or several, comma separated; `unrecorded` gaps name the ticket whose files led there). `Code:` names the code compared.
`gaps.md` is generated, and `From:` and `Code:` at the start of a line are reserved for gaps (once each
per gap): a line of ordinary prose that starts with one is reported as a broken gap, so reword it.
The verdict is written only in the table, never in an entry (a `Verdict:` line in an entry is refused).
A verdict is `code is right`, `drop`, or `ticket: <space> NN` (a live ticket in another space; never one
in the space being retired). The gather step pre-fills it (above); a gap the write agent adds later has a
blank verdict, and the gate waits for the person's word on it. The `⚠ ` before a kind is only a reading
aid. The table and the entries must list the same gap numbers.

A ticket is **covered** when at least one claim's `from` or one gap's `From:` names it. The map is a
valid source but covers no ticket.

| Finding | Meaning |
|---|---|
| `RETIRE_FACTS_MISSING` | a file is absent: run the gather step first |
| `RETIRE_FACTS_SHAPE` | not JSON, or a field missing, malformed or outside the format: `commit` not a full 40-character hash of a commit of this repo, an empty or missing `features`, a claim naming a feature the list lacks, a `holds` claim in no feature or with no cite, a `from` naming a ticket the space lacks, a cite path that is not repo-relative |
| `RETIRE_FACTS_UNCOVERED` | a ticket with no claim and no gap |
| `RETIRE_FACTS_CITE` | a cited path that is not a file (a directory, or absent) in the tree at `commit` |
| `RETIRE_FACTS_STALE` | a cited file, or a ticket file or the map of the space, differs between `commit` and the working tree: gather again, or for cited code only, `factory retire --rebase-facts <space> --to <commit>` |
| `RETIRE_WORKTREE_EXISTS` | `--worktree`: the path `<repo>-retire-<space>` already exists |
| `RETIRE_WORKTREE_UNKNOWN` | `--worktree --remove`: that path is not a registered worktree; nothing is removed |
| `RETIRE_WORKTREE_REMOVE` | `--remove`: git refused (new or changed files); copy them out, then add `--force` |
| `RETIRE_WORKTREE_FAILED` | `--worktree`: git could not create it |
| `RETIRE_WORKTREE_DIRTY` | `--worktree` (warning): uncommitted changes in the main checkout are not in the worktree |
| `RETIRE_GAP_SHAPE` | a gap outside the format: a bad heading, a gap-like heading at a level other than `###`, a `From:` or `Code:` line outside any gap or missing, a `Verdict:` line anywhere (verdicts are in the table), a table row with no entry or an entry with no row, a number repeated, an unknown kind, or a code fence or HTML comment still open at end of file (it hides every later line; the finding names the line it opened on). Lines in fenced code are ignored |
| `RETIRE_GAP_UNREVIEWED` | the `Reviewed:` line is blank or missing: the person has not said they read the verdicts |
| `RETIRE_GAP_VERDICT` | a blank verdict cell, or one of none of the three |
| `RETIRE_GAP_REF` | a `ticket:` verdict that does not resolve, or points into the retiring space |
