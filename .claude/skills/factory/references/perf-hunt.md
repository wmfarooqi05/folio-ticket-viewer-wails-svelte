# /factory perf <target>

**Outside the loop.** Its bug tickets enter the loop at Align.

A performance pass over one target, on demand: a hunt ([hunt.md](hunt.md)) worked through
[the slow-path lens](hunt.md#the-slow-path-lens) only, into the same hunt report, with every finding
re-read in a fresh session before any becomes a ticket. `<target>` is a space, a path glob or a risk
tag (`performance`, say). This is the **performance** role ([roles.md](roles.md)) used outside the
build: the method is [performance.md](performance.md), and what only the project knows is in its facts.
A project that maps `skills.performance` to a skill of its own runs that instead. A report's path as
`<target>` runs the re-read (item 5).

**It fixes nothing.** Like the hunt, it changes no code and no test and writes one report; a fix is the
bug ticket's. It measures locally only (performance.md's rules): it never runs a load test and never
times an irreversible write, and a measure only the person may take goes to them as steps.

## The steps are hunt.md's

Follow [hunt.md](hunt.md) step by step, with these changes and no others:

1. **Step 0.** Read `.factory/facts/performance.md` as performance.md's step 0 says (its no-facts reply
   included), and `.factory/facts/hunt.md` (with no hunt facts, give hunt.md's no-facts reply, with its
   lenses named as the slow-path lens only): the performance facts give the lens its hot paths, budgets
   and harness, the hunt facts the commands, the worktree and *Person only*; either's *Person only* holds.
2. **The rules.** Every rule of hunt.md holds, and performance.md's *Rules that hold at every step* with
   them. Where the two differ, the stricter wins.
3. **Step 1.** Resolve the target as hunt.md says. Then write the report with its command:
   `factory new hunt <space> <slug> --target "<target>"`, with a slug that starts `perf-`, and write
   `**Lenses:** slow-path only` on its *Lenses* line, or `**Lenses:** slow-path; the project's: <each>`
   when the project has performance lenses (item 4).
4. **Steps 2 and 3.** Find the boundaries as step 2 says, from the facts' `## Hot paths`. Then work the
   slow-path lens over the whole target, with the project's performance lenses: each line under the hunt
   facts' `## Lenses` that looks for a performance fault, its findings numbered from F701 as the
   project's are. None of lenses 1 to 4 is worked, nor the security lens, nor the unseen-failure lens,
   nor any other project lens. *What was looked at* says so, and what each lens read and ran.
5. **Steps 4 to 6.** Each finding in the report's shape, numbered from F601 as the lens's are, carries
   its measure and its baseline in its *Evidence*, taken as
   [performance.md](performance.md#2-the-baseline-recorded-before-any-change) step 2 says, beside the
   path's budget. A pattern read but not measured is not a finding here, though a full hunt may keep one
   as *inferred*: it goes under *What was looked at* with the measure that would settle it. Then the
   re-read in a fresh session, started with `/factory perf <report path>` (or a subagent given only that
   path and this procedure). It runs the re-read as hunt.md's paragraph on a report path says: step 0
   (item 1 above, both facts files), the rules (item 2), and the starting state of step 1 (record
   `git status --porcelain`; if the checkout is not clean, stop and ask the person, and never stash,
   check out or reset their work), all before hunt.md's steps 5 and 6 on that report; each measure is
   taken again the same way its *Evidence* records. The confirmed findings are filed as bugs tagged
   `risk: [performance]` (`factory new ticket <space> --type bug --risk performance --title "…"`).

## Done when

- [ ] The slow-path lens, and each of the project's performance lenses, was worked over the whole
  target, and *What was looked at* says what each read and ran. Lenses 1 to 4, the security lens, the
  unseen-failure lens and the project's other lenses are not owed, and it says they were not worked.
- [ ] hunt.md's *Done when*, its second to fourth items: one tag and an *Impact* line per finding; a
  fresh session's verdict on each, and a ticket only on confirmed ones; the checkout's status changed
  only by the report and the new tickets, and every worktree created removed.
- [ ] Each finding carries its measure and its baseline. You ran no load test, timed no irreversible
  write, and ran nothing under *Person only*.
