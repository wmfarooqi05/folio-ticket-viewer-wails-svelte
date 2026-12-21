# /factory observe <target>

**Outside the loop.** Its bug tickets enter the loop at Align.

A telemetry pass over one target, on demand: a hunt ([hunt.md](hunt.md)) worked through
[the unseen-failure lens](hunt.md#the-unseen-failure-lens) only, into the same hunt report, with every
finding re-read in a fresh session before any becomes a ticket. `<target>` is a space, a path glob or a
risk tag (`observability`, say). This is the **observability** role ([roles.md](roles.md)) used outside
the build: the method is [observability.md](observability.md), and what only the project knows is in
its facts. A project that maps `skills.observability` to a skill of its own runs that instead. A
`<target>` that is a report's path runs the re-read (item 5 below).

**It fixes nothing.** Like the hunt, it changes no code and no test and writes one report; a fix belongs
to the bug ticket a confirmed finding becomes. It never changes a live monitoring console and never
fires a real alert: observability.md's *Code and tests only* holds, and a reader or an alert that lives
only in a console goes to the person as a question.

## The steps are hunt.md's

Follow [hunt.md](hunt.md) step by step, with these changes and no others:

1. **Step 0.** Read `.factory/facts/observability.md` as observability.md's step 0 says (its no-facts
   reply included), as well as `.factory/facts/hunt.md` (with no hunt facts, give hunt.md's no-facts reply, with
   its lenses named as the unseen-failure lens only): the observability facts give the lens its
   signals, event contracts and alerts; the hunt facts give the commands, the worktree and
   *Person only*. A *Person only* line in either holds.
2. **The rules.** Every rule of hunt.md holds, and observability.md's *Rules that hold at every step*
   with them. Where the two differ, the stricter wins.
3. **Step 1.** Resolve the target as hunt.md says. Then write the report with its command:
   `factory new hunt <space> <slug> --target "<target>"`, with a slug that starts `observe-`, and
   write `**Lenses:** unseen-failure only` on its *Lenses* line, or `**Lenses:** unseen-failure; the
   project's: <each>` when the project has observability lenses (item 4).
4. **Steps 2 and 3.** Find the boundaries as step 2 says, starting from the facts' `## Signals`, and
   note each alert or notification and whether it reaches a person. Then work the unseen-failure lens
   over the whole target, and with it the project's observability lenses: each line under the hunt
   facts' `## Lenses` that looks for a telemetry fault, its findings numbered from F701 as the
   project's are. None of lenses 1 to 4 is worked, nor the security lens, nor the slow-path lens, nor
   any other project lens.
   *What was looked at* says so, and what each lens read and ran.
5. **Steps 4 to 6.** Each finding in the report's shape, numbered from F501 as the lens's are. Then
   the re-read in a fresh session, started with `/factory observe <report path>` (or a subagent given
   only that path and this procedure). It runs the re-read as hunt.md's paragraph on a report path
   says: step 0 (item 1 above, both facts files), the rules (item 2), and the starting state of step 1
   (record `git status --porcelain`; if the checkout is not clean, stop and ask the person, and never
   stash, check out or reset their work), all before hunt.md's steps 5 and 6 on that report. Then the
   confirmed findings are filed as bugs, each tagged `risk: [observability]`
   (`factory new ticket <space> --type bug --risk observability --title "…"`).

## Done when

- [ ] The unseen-failure lens, and each of the project's observability lenses, was worked over the
  whole target, and *What was looked at* says what each read and ran. Lenses 1 to 4, the security lens, the
  slow-path lens and the project's other lenses are not owed, and it says they were not worked.
- [ ] hunt.md's *Done when*, its second to fourth items: one tag and an *Impact* line per finding; a
  fresh session's verdict on each, and a ticket only on confirmed ones; the checkout's status changed
  only by the report and the new tickets, and every worktree created removed.
- [ ] You changed no live console and fired no real alert, and no sensitive value is in the report.
