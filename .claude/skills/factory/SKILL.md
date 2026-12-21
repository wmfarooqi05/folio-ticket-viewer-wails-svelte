---
name: factory
description: The software factory's single entry point. Use only when the person types /factory followed by a verb (new, work, queue, verify, evidence, ship, release, incident, hunt, security, observe, perf, where, distill, retire, sync) or /factory alone.
disable-model-invocation: true
---

# /factory

The person typed `/factory <verb> [arguments]`. Everything after `/factory` is the arguments; the
first word is the verb.

## Before any verb

1. **Find the CLI.** If `.factory/local.json` at the repo root has a `cli` string, that is the exact
   command that runs the factory CLI on this machine; use it. Otherwise read `.factory/config.json`:
   its `pack.cli` is the command (for example `npx --yes github:owner/ai-software-factory#v0.1.0` or
   `node tools/factory/bin/factory.mjs`). If neither is set, use `factory`. Below, `factory` means
   that command. (`factory doctor` shows which one it is.) If the host refuses to run an `npx` CLI (it
   fetches and runs remote code), set `cli` in `.factory/local.json` to a local checkout of the factory
   at the pinned tag (the value is a command, such as `node "<checkout>/bin/factory.mjs"`, not a folder), and first check that the checkout's commit matches the tag
   (`git rev-parse HEAD` equals `git rev-parse "v<version>^{commit}"`).
2. Run `factory doctor --json`. If `ok` is false, show the findings and stop: the factory is not set
   up here, and guessing around a broken setup is how wrong files get written.
3. Read `references/principles.md` in this folder once per session. Every verb follows it.

## Dispatch

Briefing more than one build agent: read [work.md](references/work.md) 3b and 3c first.

| Verb | Procedure | Loop steps | What it does |
|---|---|---|---|
| `new <space>` | [references/new.md](references/new.md) | Align, Shape, Slice | Charts a module: the destination, decisions, numbered tickets. Builds nothing |
| `work [<ref>]` | [references/work.md](references/work.md) | Align, Build, Prove, Learn | Picks the next ready ticket, or the one named, and works it to its *Done when* |
| `queue` | [references/queue.md](references/queue.md) | Build, Prove | Keeps build agents busy from a work queue of 6 to 10 agreed tickets: parks a ticket that needs an answer and starts the next, and asks the person once for the next grill when fewer than 5 are left. Builds nothing itself |
| `verify` | [references/verify.md](references/verify.md) | Prove, Review, Verdict | Runs the verification ladder the config declares and records the results |
| `evidence <id>` | [references/evidence.md](references/evidence.md) | Prove | Stages evidence per scenario for a ticket or card; a person uploads it. `factory evidence link <ticket>` prints the ticket's `Evidence:` lines |
| `ship` | [references/ship.md](references/ship.md) | Ship | Writes the pull request body from the recorded proof. Never merges |
| `release` | [references/release.md](references/release.md) | Ship | Before the merge, writes the pull request's Release plan: the order of steps, the rollback, who does each step, and who decides each stage's go/no-go. After each deploy, runs only the checks the facts allow while the person records the stage gates. Never deploys |
| `incident [<ref>]` | [references/incident.md](references/incident.md) | Align, Build, Learn | Works a fault in running software as an incident ticket: mitigation first, then the root cause, the repair and the review. A person changes the environment |
| `hunt <target>` | [references/hunt.md](references/hunt.md) | Outside the loop | Hunts a space, a path glob or a risk tag for bugs through four lenses, the security lens, the unseen-failure lens, the slow-path lens and the project's, into one report; a fresh session re-reads each finding before it is filed as a bug. Fixes nothing |
| `security <target>` | [references/security-hunt.md](references/security-hunt.md) | Outside the loop | A hunt through the security lens only, over a space, a path glob or a risk tag: the boundaries, assets and controls from the project's security facts, into one hunt report that a fresh session re-reads. Static checks only. Fixes nothing |
| `observe <target>` | [references/observe-hunt.md](references/observe-hunt.md) | Outside the loop | A hunt through the unseen-failure lens only, over a space, a path glob or a risk tag: a path that can fail with no signal, an alert that reaches nobody, a scheduled job with no absence check, an event an alert reads that a change renamed, from the project's observability facts, into one hunt report that a fresh session re-reads. Never touches a live console or fires an alert. Fixes nothing |
| `perf <target>` | [references/perf-hunt.md](references/perf-hunt.md) | Outside the loop | A hunt through the slow-path lens only, over a space, a path glob or a risk tag: work that grows with the data in a loop, a query per item, an unbounded read, a missing index the plan shows, from the project's performance facts, each finding with its measure and its baseline, into one hunt report that a fresh session re-reads. Local measures only, never a load test. Fixes nothing |
| `where` | [references/where.md](references/where.md) | Outside the loop | Says what is in flight and what is next, in a few lines |
| `distill <path>` | [references/distill.md](references/distill.md) | Outside the loop | Rewrites settled docs down to their decisions, and checks nothing was lost |
| `retire <space> [--facts-model <m>] [--write-model <m>]` | [references/retire.md](references/retire.md) | Outside the loop | Two steps: agents gather facts and gaps against the code and the person judges the gaps; one agent then writes a feature document per feature, plus few ADRs, and a tombstone. the `thinker` tier for both unless the flags say otherwise |
| `sync <space>` | [references/sync.md](references/sync.md) | Outside the loop | Reshapes one space's tickets to today's template, checks each ticket's acceptance criteria against the code on the base branch, and proposes statuses in a file the person edits and signs; then applies them. Commits nothing |

The loop is the nine steps Align, Shape, Slice, Build, Prove, Review, Verdict, Ship, Learn, in
`references/principles.md`. A step is skipped only by its rule there; say which you skipped and why. Each procedure
says at its top which steps it covers.

Open the procedure for the verb and follow it step by step. With no verb, or a verb not in the
table, list the table and stop.

## Rules for every verb

- **If a step names a `factory` command, run the command.** Never do its job by hand: never pick a
  ticket number, write frontmatter, edit between the table markers, write a marker line, or type a
  count from memory. The command does it, and it refuses a wrong shape; doing it by hand skips that.
- A step that names a **role** (grill, tdd, debug, …) resolves to a pack method (the pack's own
  procedure plus the project's facts file), a pinned copy, the skill the config overrides it with, or
  the role's fallback: [references/roles.md](references/roles.md).
  Say in your reply when a fallback runs.
- Read command output with `--json` when you need to act on it.
- A command that exits 1 reported findings: read them and fix the cause. Exit 2 means you used it
  wrongly: read its `--help`.
- The project's own rules (`AGENTS.md`, and the routing table named by `docsMap` in the config) win
  over anything here about the project. These procedures own only the method.
- Stop and ask the person when a step says so, or when a decision is theirs. Do not guess an answer
  to a question written down as theirs.
- Never merge, never push unless asked, never write to a tracker card the project's rules do not
  allow.
