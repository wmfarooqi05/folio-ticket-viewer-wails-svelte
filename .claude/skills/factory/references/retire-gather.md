# Retire gather rules: for one subagent gathering facts from a few tickets

You gather facts for `/factory retire`. You get a list of finished tickets of one module, its map, and
a `commit`. Read the code at that commit. **Change no file.** Return your claims and gaps to the
orchestrator in the shape at the end; it merges them with other agents' into `facts.json` and `gaps.md`.

## For each ticket on your list

Read the ticket whole. List every **decision** (D item), **rule**, **invariant**, **default**,
**acceptance criterion** (AC), **answered question** (Q) and its *Outcome*. If you were given the map,
list the same for it: its decisions, rules and answered questions.
Then, for each item, find it in the code as it is now: open the file that implements it.

Name the item in a claim's `from` and a gap's `From:` by its **anchor, lower-case**: `05#d2` (a
decision), `05#ac1` (an acceptance criterion), `05#q3` (a question), `map#d1`, `map#q1`, `map#r1` (the
map's). An item with no anchor (an *Outcome* line, a rule written in prose) or the ticket as a whole
is the bare ticket number, `05`, and the map as a whole is `map`. Nothing else is accepted: not
`05#D2`, `05#outcome`, `map.md#d1`, `billing 05#d2`.

- The code follows it: a claim with status `holds`, and `cites` of `{ path, line, symbol }`: the
  repo-relative path with `/`, the line, and the function or class name. Cite the place that
  enforces or implements it. Name every feature it belongs to.
- The code replaced it with something else on purpose, and a ticket or map says so: a claim with
  status `superseded`, saying what replaced it.
- Anything else is a **gap**, never a claim. A claim with no citation is not a fact.

## Planned work is not a gap

The module may still be live: some of its tickets are open, blocked or in review, and the orchestrator tells
you which. They are **planned work**. A feature an open ticket of the space plans is not a `missing` gap,
and you read no open ticket as a source: name only the tickets on your list (and the map) in `from` and
`From:`. Say nothing about a feature only because it is not built yet.

## The four kinds of gap

| Kind | Meaning |
|---|---|
| `drift` | the ticket says X, the code does Y |
| `missing` | the ticket says X, the code has none of it |
| `unrecorded` | the code does Z and no ticket says so |
| `unchecked` | you could not decide |

Name the ticket item (`From:`) and the code you compared (`Code:`) in every gap, and under its
heading write **one or two sentences**: what the ticket said, and what the code does (or that you
found nothing). The write agent never reads the tickets; this paragraph is all it knows of the gap.
Never start a line of it with `From:`, `Code:`, `Verdict:` or `Reviewed:`. Use `unchecked`
whenever you are not sure: a wrong `holds` is worse than a gap the person judges.

`unrecorded` is looked for **only in files the tickets name or cite** (in their text or *Outcome*).
Do not survey the repo for behaviour no ticket mentions. The entry's `From:` names the ticket whose
file led you there.

## Keep and drop

Keep: every decision, rule, invariant, default and answered question the code still follows, with
its pointers (the ticket item and the code cite). Drop: how the work went, options explored,
progress notes, tracker and web URLs, quotes. A claim is one or two sentences in the present tense,
in the project's words.

**Never state as a rule what a ticket only proposed.** A proposal, an open idea, a "could" or "later"
is not a claim; if the code does it, it is a claim from the code; if not, it is nothing (or a `missing`
gap when a decision said it would be built). Never harden a maybe.

Every ticket must end up with a claim or a gap, or the CLI refuses it as uncovered. A ticket with
nothing worth keeping (a spike, a dropped idea) gets one gap: kind `missing` when it promised
something the code lacks, else `unchecked`, titled "nothing to keep: <reason>"; its `Code:` line
says `Code: none`; its verdict starts as `drop`.

## Features

Name each feature by what a reader would look for (`ledger`, `refunds`), lower-case, one word or a
hyphenated few. Use the same name for the same feature in every claim.

## What you return

Write it to your **part file**, `.factory/runs/retire/<space>/parts/<n>.md` (the orchestrator gives
you its path; if you cannot write files, return the same text and the orchestrator saves it there).
The part is one fenced JSON object, then the gaps in Markdown, nothing else:

```json
{
  "features": ["ledger"],
  "claims": [
    { "from": "05#d2", "text": "Ledger rows are never edited; a correction is a new row.", "status": "holds", "features": ["ledger"], "cites": [{ "path": "src/pay.js", "line": 12, "symbol": "pay" }] }
  ]
}
```

If the orchestrator told you about kept (live) tickets, you may add a top-level `"planned": [{ "ticket": "03", "features": ["ledger"] }]` naming, per kept ticket, the feature it plans part of (from its title only; do not read it as a source). Leave it out when none applies. `--merge` joins and de-duplicates it.

Each claim has `from`, `text`, `status`, `features` and `cites` (the orchestrator gives each its `id`).
Then each gap as:

```markdown
### <a id="g1"></a>G1 — drift: the title of the gap
The ticket says rounding is down to the cent; the code rounds up to the next cent.
From: 05#d2
Code: src/pay.js, the function pay
```

The kind is `drift`, `missing`, `unrecorded` or `unchecked`. Write no `Verdict:` line: the code is the
source of truth, so the orchestrator puts the verdict `code is right` (for a "nothing to keep" gap,
`drop`) in the table it builds at the top of `gaps.md`, with `missing` and `unchecked` first. The person
changes only the rows they disagree with. Number your gaps from G1; `--merge` renumbers. Each gap needs exactly one `From:` line, and the kind
must be one of the four, or the merge refuses your part.
