# /factory distill <file-or-folder>

**Outside the loop.** It tidies settled docs; it covers no step.

Rewrite each **settled** doc under the target as its **distillate**: the decisions, the reason for
each, rejected alternatives in a line each, and every fact a builder needs, with the deliberation
that produced them removed. Git keeps the full record. **Never commit; the person reviews the diff.**

You orchestrate. Subagents distill one file each; the CLI checks what they lost; you report.

## 1. Classify every file

List every `.md` under the target and put each in one bucket. For tickets with frontmatter, the
status comes from `factory index --json`; for others, read the first lines.

| Bucket | Which files | Action |
|---|---|---|
| **settled** | done, dropped, superseded; legacy `Status:` resolved, decided, built, closed | distill |
| **log** | progress logs, design-correction passes: mostly dated entries | keep decisions, deviations and anything outstanding; finished items collapse to a line or go |
| **live** | open, in-progress, blocked, in-review | **leave untouched**, list in the report |
| **questions** | files of questions for a client or another party | keep every question and answer (who, date, what) word for word; trim only the framing |
| **map / README** | `map.md`, `README.md` | last, after the files they index; keep routing tables, status lines and warnings |

A settled file with an *unimplemented*, *known gap*, *not built* or *deviation* section is still
settled; that section survives in full. Skip, and list as skipped, settled files under ~4 KB and
build tickets under ~8 KB: they are already mostly paths and rules, and distilling them saves
nothing.

Show the bucket list to the person before step 2 when the target holds more than ten files.

## 2. Distill, one subagent per file

Start a subagent per file, a few at a time. Give each the file path, its bucket, and this brief:
*read `references/distill-rules.md` in the factory skill folder and follow it; rewrite the file in
place; reply with the headings you kept and anything you were unsure about.*

## 3. Check what survived

`factory distill-check <files…>` compares each file with its committed version and lists every code
span, link, AC, id, date, amount and § reference that is gone. For each loss, restore it or accept
it with a reason. Send a file back to its subagent when the losses are more than a handful.

Done when the check reports `ok` for every file, or every remaining loss has a named reason.

## 4. Report

The before and after byte table (the check prints it), the live files left alone, every accepted
loss with its reason, and anything a subagent was unsure about. Leave the changes uncommitted.
