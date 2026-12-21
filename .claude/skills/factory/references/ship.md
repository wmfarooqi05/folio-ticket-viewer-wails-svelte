# /factory ship

**Loop steps:** Ship.

Write the pull request body from the recorded proof. **This verb never merges**, and pushes or
opens the pull request only when the person asks.

The body's shape, its budget and the definition of done are in
[pull-request.md](pull-request.md). The project's `AGENTS.md` may add to them.

## 1. Ready?

`factory verify status --json` must show nothing `fail`, `stale` or `owed` except human gates. If
something is, run `/factory verify` first, or tell the person what is missing and why. A gate in
state `after-merge` (a later `stage`) is owed after the merge and does not hold the pull request.

## 2. Render

`factory pr body --tickets "<ref>,<ref>"` prints the body with *Tickets*, *Acceptance* and *Verified*
filled from the records. Do not edit those three sections. If it reports `ACCEPTANCE_COLLAPSED`,
`factory pr overflow` (same flags) prints the full *Acceptance* list: post it as a comment right after
opening the pull request.

## 3. Write the prose

Fill only the marked placeholders:

- the opening paragraph: what this does, which tickets it closes, and its scale, honestly;
- *Please read before approving*: every skipped gate and why, every AC proven by "not run", every
  choice a reviewer might disagree with, anything odd on purpose.

Then add three sections written with the **pr** role (follow it as [roles.md](roles.md) says; its
`## Summary`, `## Evidence` and `## Merge Danger` are the only parts you take from it). Place them
around the CLI's sections, and put nothing inside *Tickets*, *Acceptance* or *Verified*:

1. `## Summary` right after *Acceptance*, before *What is here*;
2. `## Evidence` and then `## Merge Danger` after *Reviewing this*, before *Please read before approving*,
   and before *Release plan* when the body has one.

When the body has a `## Release plan` (the change owes a gate past the merge), write it by
[release.md](release.md) section 1, from the project's release facts and the change; it sits after
*Merge Danger*, right before *Please read before approving*, and is never cut for the budget.

*Merge Danger* sits beside *Please read before approving* and never replaces it. A section with
nothing to say is dropped, not padded. [pull-request.md](pull-request.md) says what each holds.

Keep to the project's description budget if its guide has one. If your prose pushes the body over
after the cuts [pull-request.md](pull-request.md) lists, re-run `factory pr body --collapse`, put
your prose back in place of the placeholders, and post `factory pr overflow --collapse` as the
comment.

## 4. Hand over

Give the person the body. If they asked you to open the pull request, open it and then set each
ticket `factory status "<ref>" in-review --pr <n>`, except one still in `needs-verification`: it waits
for the owner's verdict (`factory accept "<ref>" --relayed "…"`, [verify.md](verify.md)), and a plain
`status` refuses to move it. After the verdict, add the number with `factory status "<ref>" in-review --pr <n>`. The merge is theirs.
