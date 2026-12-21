# Distillation rules — for the subagent rewriting one file

You are rewriting one settled design doc as its **distillate**. The reader is a future agent or
developer about to build or change code in this area. They need to know **what was decided, why,
and what was ruled out** — fast. They do not need to relive how the decision was reached.

Read the whole file before writing anything. Rewrite it in place.

**First, find what cites this file.** Search the repo (docs, the rules file, source comments) for
the file's name and for its ticket number next to a `§` (e.g. `11 §2`, `[11](...) §2`). Every section number and every
heading name a citation relies on must still exist, with the same number and text, after you are
done. Keep **all** numbered sections numbered as they were, cited or not.

## Keep

- **The header block** as it is: frontmatter, or the `Type:` / `Status:` / `Blocked by:` lines and dates.
- **Every decision**, stated as a rule in the present tense: *"A refund over the
  original charge needs a second approver; the order total is not the limit."*
- **The reason** for each decision — one or two sentences. This is the part that stops someone
  "fixing" something that is odd on purpose; never drop it to save space.
- **Rejected alternatives**, one line each with the reason they lost. This stops the question being
  reopened.
- **Who decided and when** where the file records it — *"proposed X; client answered Y
  (2026-09-24)"* collapses a whole exchange into one line and keeps its authority.
- **Every concrete fact**: identifiers, table and column names, constraint names, permission keys,
  file paths, links to other tickets, AC numbers, tracker ids, dates, amounts, worked numeric examples
  that define a rule.
- **Load-bearing sections in full**: anything headed or worded as *unimplemented*, *known gap*,
  *not built*, *deviation*, *amended*, *outcome*, *invariants*, *do not*, or *warning*.
- **Headings you were told must survive**, with their exact text.

**State nothing more firmly than the original did.** An assumption stays an assumption, an open
point stays open, and a rule the file never stated is not added — you are compressing, not
concluding.

## Cut

- The question framing once it is answered — keep a one-line *Question* so the ticket still reads
  as an answer to something.
- Exploration, thinking aloud, option analysis beyond the one-line rejected alternatives.
- Restated acceptance criteria — cite the AC number instead.
- Context duplicated from another ticket — link to it.
- Narrative of the process (*"we first considered…", "after discussion…", "this ticket was written
  during charting"*).
- Hedges, transitions and emphasis that carries no fact.

## Shape

- Prefer short bullets and small tables to paragraphs.
- Keep links relative and working.
- End the file with:

  ```
  ---
  *Distilled <today's date>. Full deliberation: `git log --follow -- <repo-relative path>`.*
  ```

There is no target ratio. Expect a settled grilling ticket to land around a third of its size; a
build ticket full of file paths will shrink less. If cutting a sentence would lose a fact or a
reason, keep the sentence.

## Reply

List the headings you kept, and anything you were unsure whether to cut — quote it.
