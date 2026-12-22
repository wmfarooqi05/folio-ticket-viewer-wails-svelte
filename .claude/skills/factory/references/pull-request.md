# The pull request body

How a pull request describes itself so a reviewer can trust it. `factory pr body` writes the factual
parts (tickets, acceptance, verified); you write the prose around them. A project adds its own rules
(what each kind of change owes, its tracker links, its budget) in its `AGENTS.md` and config.

## 1. Sections, in order

Drop a section that genuinely does not apply; never pad. A complete short body beats a padded long
one.

| Section | Who writes it | What it holds |
|---|---|---|
| Tracker lines | the CLI | One line per tracker item (`#12345` for a tracker that links that way) |
| Opening | you | One paragraph: what this does and which tickets it closes. Then the scale, honestly: files, insertions, and why it is one thing |
| `## Tickets` | the CLI | `closes` or `touches`, then a link to each local ticket |
| `## Acceptance` | the CLI | One bullet per AC of each closed ticket, with its proof from the ticket's *Outcome*, or `owed`; over the budget, one line per ticket (section 2) |
| `## Summary` | you, with the **pr** role | The smallest picture that makes the key point: pseudocode, a call tree, a file tree or a diff-sketch, as the role's copy teaches. Not the opening paragraph again |
| `## What is here` | you | A bullet per layer, each with paths. **Call out every existing module you touched**: that is where regressions hide |
| `## Reviewing this` | you | Things that look wrong and are deliberate: *what looks wrong* — *why* — *(ticket)* |
| `## Evidence` | you, with the **pr** role | Before and after for the change: the failing then passing test, or output. Name the test or command; leave counts to *Verified* and never retype one. Drop it when *Acceptance* already points at the proof |
| `## Merge Danger` | you, with the **pr** role | Whether the merge is a one-way or two-way door, and its blast radius in a word. It never replaces *Please read before approving* |
| `## Release plan` | the CLI places it, you write it by [release.md](release.md) | Only when the change owes a gate past the merge: the order of steps, the rollback (with what redeploying cannot undo), who does each step, and who decides each stage's go/no-go (the decider `factory verify status` names), from the project's release facts and the change. The CLI copies nothing into it. **Never cut it for the budget** |
| `## Please read before approving` | the CLI starts it, you finish it | Everything untested, unfinished, deferred, skipped or knowingly wrong. **Never delete or trim this section** |
| `## Verified` | the CLI | Each gate's result for this commit: the command, the counts, who signed; gates with a later stage on one line, "owed after the merge", never as passed |

The **pr** role (see [roles.md](roles.md)) writes *Summary*, *Evidence* and *Merge Danger*, and only
those. Its template has no home for tickets, acceptance or verification, so it never touches *Tickets*,
*Acceptance* or *Verified*: those three stay exactly as `factory pr body` printed them. Where its
template asks for evidence or a summary the CLI already gives, link to the CLI's section instead of
writing it again.

*Reviewing this* saves the most review time: it stops a reviewer filing comments on decisions
already argued, and stops a later agent "fixing" them.

*Please read before approving* covers, where they apply: what has not been tested ("nothing has
been run in a browser" is often the most important line); ACs not met or overridden, with the
ticket that overrode them; migrations not run; known-wrong behaviour you chose not to work around;
problems the branch inherits so they are not blamed on it; every gate skipped or not run, and why.
A reviewer who finds an undisclosed gap stops trusting the whole body.

A branch that adds a migration (a file in the migration folder the release facts name) gets one line
per migration: ``BLOCKING: adds migration `<file>`; apply it to <each database> before the code
deploys``. The author puts it first, after the lines the CLI wrote, in this section. The databases come
from the release plan's migration steps ([release.md](release.md#migrations)); the line is the
reviewer's cue to read that plan first.

## 2. Budget

Some trackers reject a long description instead of truncating it. When the config sets
`pr.budget`, `factory pr body` measures the raw Markdown and warns when it is over. Write to a file,
measure, then send.

When over, cut in this order: *Evidence* (point to *Acceptance*); *Summary* down to its one smallest view; an "also fixed" list (move it to a comment); *What is here* down to a
bullet per layer; *Reviewing this* down to one line per entry, lowest stakes first; the opening down
to one sentence and the scale; last, *Acceptance* down to one line per ticket. **Never cut *Please read before approving*.** Never cut *Release plan* either: the reviewer approves it with the code. If the honest list does
not fit, the pull request is too big or too unfinished to review in one pass: say so to the person.

The last cut is the CLI's, not yours: you never edit *Acceptance*. For it, `factory pr body`
measures only its own sections (tracker lines, *Tickets*, *Acceptance*, *Please read before
approving*, *Release plan* and *Verified*), leaving out every `<!-- factory: … -->` placeholder and the sections you
write (*What is here*, *Reviewing this*). When those alone are over `pr.budget`, no cut of yours can
fit the body, so it prints *Acceptance* as one line per ticket instead: its link, title, AC count and
how many are proved, owed or dropped, then a line saying the full list is in the overflow comment.
It says so with `ACCEPTANCE_COLLAPSED`, and `factory pr overflow` (same flags) prints the full
per-AC list, unchanged, for that comment. `OVER_BUDGET` still measures the whole printed body. When
your prose is what pushes the body over after your cuts, re-run `factory pr body --collapse` (and
`factory pr overflow --collapse`) to force the one-line *Acceptance*. The re-run prints the
placeholders again: keep your prose aside and put it back in place of them. With `--json`, both
commands return the comment as `data.overflow` (`null` when nothing collapsed; `pr overflow` then
says why on stderr).

Overflow goes in a comment posted right after creating the pull request, or in a committed doc the
body links to.

## 3. Definition of done

A change is done when its proof is in the body. **Proof is something a reviewer can rerun:** a
test, an invariant run, a lint or type check. Screenshots are evidence for sign-off, not proof.

| Kind of change | Owes |
|---|---|
| Any code change | The project's static checks and tests, with counts |
| New or changed behaviour | A test of that behaviour, and the mutation check below |
| Bug fix | A regression test that fails without the fix and passes with it |
| A path the project marks risky | Everything above, plus the extra gate its config names |
| Docs or config only | Nothing to run. Say so |

The project's config turns this table into gates, and `factory verify` says which are owed.

- **Never edit a test or rerun it until it goes green.** When a test fails, the code or the
  requirement changes, and the body says which.
- A green count can hide excluded or mocked code. Know what the suite leaves out before you trust
  its count.
- A known bug not fixed yet is pinned by a test marked as expected to fail, named after its ticket.
  When the fix lands, the marker goes in the same pull request.

**The mutation check.** Passing tests prove nothing if they would pass on broken code. Before you
finish, invert one condition your change added, rerun the tests that cover it, confirm something
goes red, then put the code back. Report it in one line in the ticket's *Outcome*. If nothing went
red, add a test that would.

## 4. Severity labels for review findings

These labels are for a person's review comments on the pull request. An agent's review uses `review.md`'s `must-fix` / `should-fix` / `note`.

- **No label:** required. Fix before merge.
- **Critical:** required, and it touches money, data loss or security. Stops the merge.
- **Nit:** style or taste.
- **Optional:** a better way, not required.
- **FYI:** information only.

An unlabelled finding is required, so label the soft ones. The author answers each required finding
with the fix or the reason it stays.

## 5. Before you open it

- The person asked for a pull request.
- No open pull request already exists for this branch.
- Every ticket the change closes has `status` and `pr` set (`factory status … in-review --pr <n>`); one still in `needs-verification` needs the owner's verdict first (`factory accept`), and `pr body` warns `NEEDS_VERIFICATION`.
- `factory verify status` shows nothing failing, stale or owed except human gates.
- No debug leftover in the diff (`git diff <baseBranch>...HEAD`), whatever the change: a temporary log or
  print, code commented out, a test focused or skipped. Remove it, or say why it stays under *Please read
  before approving*.
- No secret in the diff or in any of the branch's commits, whatever the change's risk tags: run the
  secret grep of [security.md](security.md#3-secrets) over `git diff <baseBranch>...HEAD` and the
  history, `git log -p --cc -G"<pattern>" <baseBranch>..HEAD` (a secret added and then removed is still
  in the history; `--cc` shows merge resolutions), and say what you ran. When the facts' command reads
  only the staged diff, search those two outputs for keys, tokens and private keys yourself. A secret found stops the pull request; its rotation and the history are the person's.
- The body was rendered by `factory pr body` and measured.
- When the body has a `## Release plan`, its placeholder is gone and the plan is written ([release.md](release.md)): an empty plan is never approved.
- The merge is the person's.
