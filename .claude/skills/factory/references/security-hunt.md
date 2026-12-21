# /factory security <target>

**Outside the loop.** Its bug tickets enter the loop at Align.

A security pass over one target, on demand: a hunt ([hunt.md](hunt.md)) worked through
[the security lens](hunt.md#the-security-lens) only, into the same hunt report, with every finding
re-read in a fresh session before any becomes a ticket. `<target>` is a space, a path glob or a risk
tag (`security`, say). This is the **security** role ([roles.md](roles.md)) used outside the build: the
method is [security.md](security.md), and what only the project knows is in its facts. A project that
maps `skills.security` to a skill of its own runs that instead. A `<target>` that is a report's path
runs the re-read (item 5 below).

**It fixes nothing.** Like the hunt, it changes no code and no test and writes one report; a fix belongs
to the bug ticket a confirmed finding becomes. It runs no active scan either: security.md's *Static
checks only* holds, and any attack a finding needs sent to a running environment goes to the person as
a script.

## The steps are hunt.md's

Follow [hunt.md](hunt.md) step by step, with these changes and no others:

1. **Step 0.** Read `.factory/facts/security.md` as security.md's step 0 says (its no-facts reply
   included), as well as `.factory/facts/hunt.md` (with no hunt facts, give hunt.md's no-facts reply, with
   its lenses named as the security lens only): the security facts give the lens its boundaries,
   assets and controls; the hunt facts give the commands, the worktree and *Person only*. A
   *Person only* line in either holds.
2. **The rules.** Every rule of hunt.md holds, and security.md's *Rules that hold at every step* with
   them. Where the two differ, the stricter wins.
3. **Step 1.** Resolve the target as hunt.md says. Then write the report with its command:
   `factory new hunt <space> <slug> --target "<target>"`, with a slug that starts `security-`, and
   write `**Lenses:** security only` on its *Lenses* line, or `**Lenses:** security; the project's:
   <each>` when the project has security lenses (item 4).
4. **Steps 2 and 3.** Find the boundaries as step 2 says, starting from the facts'
   `## Trust boundaries`. Then work the security lens over the whole target, and with it the project's
   security lenses: each line under the hunt facts' `## Lenses` that looks for a security fault, its
   findings numbered from F701 as the project's are. None of lenses 1 to 4 is worked, nor the
   unseen-failure lens, nor the slow-path lens, nor any other project lens. *What was looked at* says so, and what each lens
   read and ran.
5. **Steps 4 to 6.** Each finding in the report's shape, numbered from F401 as the lens's are. Then
   the re-read in a fresh session, started with `/factory security <report path>` (or a subagent given
   only that path and this procedure). It runs the re-read as hunt.md's paragraph on a report path
   says: step 0 (item 1 above, both facts files), the rules (item 2), and the starting state of step 1
   (record `git status --porcelain`; if the checkout is not clean, stop and ask the person, and never
   stash, check out or reset their work), all before hunt.md's steps 5 and 6 on that report. Then the
   confirmed findings are filed as bugs, each tagged `risk: [security]`
   (`factory new ticket <space> --type bug --risk security --title "…"`).

## Done when

- [ ] The security lens, and each of the project's security lenses, was worked over the whole target,
  and *What was looked at* says what each read and ran. Lenses 1 to 4, the unseen-failure lens, the
  slow-path lens and the project's other lenses are not owed, and it says they were not worked.
- [ ] hunt.md's *Done when*, its second to fourth items: one tag and an *Impact* line per finding; a
  fresh session's verdict on each, and a ticket only on confirmed ones; the checkout's status changed
  only by the report and the new tickets, and every worktree created removed.
- [ ] No active scan was run by you, and no secret is in the report.
