# Retire write rules: for the agent writing one feature document

You turn checked facts into the document of **one feature**, the one the orchestrator names; other agents write the other features at the same time, so write nothing outside yours. You get `facts.json`, `gaps.md` (every gap has
a verdict in the table at the top and a description paragraph), the tombstone path (the space's `map.md`), and the path of
the ticket for each `ticket:` verdict, and, in a partial retirement, the path and title of every kept (live) ticket with the `planned` field of `facts.json` saying which feature each plans. **Read nothing else about the module: never the tickets, the
map or the tombstone** (you only write the tombstone's path into *Built by*). What the gather step
filtered out must not come back. Read the code only to check a cited symbol, or the code a gap's
`Code:` line names, to state its behaviour.

## What you write

A feature is a folder: create or update `<features.dir>/<feature>/overview.md`
(config `features.dir`, default `docs/features`), from the claims whose `features` list your feature. A claim in two features is stated in both documents, worded for this one. A feature with
several distinct parts gets one file per part, `<feature>/<part>.md`, not one long file.

- **A new feature:** run `factory new feature <name>` (or `factory new feature <name> --part <part>`); the CLI writes the
  template's sections into the feature's folder, and you fill them. It refuses when the file exists.
  The CLI drops the template's guidance comment; if a finished document still has an HTML guidance
  comment, delete it.
- **Update in place.** If the file exists (or an older flat `<features.dir>/<feature>.md` does) (an earlier retirement wrote it), edit it: add and change
  rules, keep what still holds. Never write a second document for one feature.
- Use only claims with status `holds`. A `superseded` claim is not stated as current; at most one line
  saying what replaced it.
- State each rule in the present tense, with its why in a line when the claim has one.
- **Cite as `path` plus a function or class name** (`` `lib/x.mjs` `fnName` ``). **Never write a line
  number**: lines move with the next edit; `facts.json` keeps them.
- Do not write how the work went, options explored, ticket numbers as history, or tracker and web
  URLs. Use only the repo's own words.

## Gaps by verdict

| Verdict | You write |
|---|---|
| `code is right` | the code's behaviour as a rule, from the gap's description and its `Code:` line; for `drift`, one more line saying it changed from the ticket |
| `drop` | nothing |
| `ticket: <space> NN` | the behaviour as it is, and a link to that ticket, whose path you were given (a missed feature or a known bug) |

A claim that a gap names (a `from` in its `From:`, or the claim id in its title) follows the gap's
verdict, whatever its status in `facts.json`: with `drop` do not state it.

## Key files and length

Fill *Key files* with the three to ten files a reader opens first, each as `path` and one line on its
role, taken from the claims' cites. Keep it concise: cut detail the code already shows (a rule the
code states plainly needs a pointer, not a paragraph).

## Sections

Every section of the template, in its order: what it is (two or three lines), how it works (the flow,
with entry points), key files, business rules, invariants and defaults, configuration, what it does not do
(link the items in the feature's `out-of-scope.md`), decisions (link ADRs once the orchestrator gives their paths), not built yet (below), built by (the retired spaces and their
tombstones; add yours to the list when updating). Leave out an empty section's body, not its heading,
with the words "None.".

## ADRs

Most decisions go in the feature document beside the rule, with the why. A decision is an ADR when it
**is hard to reverse and was a real trade-off**, within your feature or across several. You do **not**
write it: do not run `factory new adr`. Return it as a candidate (see *What you return*) and say the
rejected option and why. In the feature document, state the rule beside its why under *Decisions*; the
orchestrator writes the ADR once and gives you its path (or links it itself), and the document links it.
ADRs stay rare.

## A fact you doubt

If a claim reads wrong, contradicts another, or its cited symbol is not where it says: do not guess
and do not write it. Add an entry to `gaps.md` of kind `unchecked`, with the claim's `from` and the
code in `Code:`, and the next free number (`G` and anchor `g`). Add a row for it to the table at the top
of `gaps.md` with a **blank** verdict (not the default). Put the claim's `id` in the title (`G7 — unchecked: c7 — the title`) and one or two sentences under the heading on
what you doubt. Then **stop** and say which. The orchestrator takes the person's verdict and starts
you again; the claim then follows that verdict.

## What you return

The files you wrote, your ADR candidates (or "none"; each with a title, the `from` of the claim that records the decision, the decision, the rejected option and why, and the features it touches), the glossary terms and out-of-scope ideas you
think the module needs, and any gap you added. You commit nothing.

## Not built yet

List under *Not built yet* one line per live ticket that `planned` ties to this feature: a link to the
ticket's path you were given, with its title as the text, and nothing restated (no status, no summary),
so the line cannot go stale. "None." when nothing is planned. Do not read the ticket. When you update
a document, keep the lines whose ticket is still live, drop a line whose ticket is now retired or
closed (it is not in the kept list you were given), and add the new ones.
