# Verification guide: what the factory checks, and how to add a check

For people and agents in a project that uses the factory. [verify.md](verify.md) is the procedure
`/factory verify` follows; this guide explains the model behind it, lists what the pack supports,
and shows how to plug in a check of your own, with a worked example: recording a short video
demo of a change.

## 1. The model in one page

A project's checks are **gates**, listed in `.factory/config.json` under `gates`
([config.md](config.md) has every field). Together they are the **ladder**. Each gate has:

- **a kind**, which says who runs it and who records it:

  | Kind | Who runs it | How it is recorded | Typical use |
  |---|---|---|---|
  | `command` | the CLI | automatically: exit code, parsed counts, duration, commit | lint, types, tests, scripts |
  | `agent` | a skill or subagent | `factory verify record <gate> --report <file>`; the report's first line is `PASS`, `FINDINGS <n>` or `FAIL` | a review, driving the app, staging evidence |
  | `human` | a person | `factory verify sign <gate>` at their own terminal | sign-off, an upload, the merge |

- **a layer**, which sets the order: `static`, `test`, `runtime`, `review`, `human`. Cheap and
  certain checks run first. **The ladder stops at the first red layer**, because later results are
  noise once an earlier one fails.
- **a `when`**, which says when the gate is owed: by changed paths (`when.paths`), by the type of a
  ticket the change closes (`when.ticketTypes`), or by a risk tag on that ticket (`when.risks`,
  matching the ticket's `risk: [...]`). Any one match is enough. No `when` means always owed.
  `manual: true` means never owed, only run when named with `--gate`.
- **`heavy: true`** for a command the machine must be ready for. The CLI prints the config's
  `limits.heavyWarning` and runs it only with `--yes`, which a person gives.

What keeps the ladder honest, whatever gates a project adds:

- **Results are keyed by commit.** A record from an earlier commit shows as `stale`; one made with
  uncommitted changes is flagged, and `factory pr body` refuses both.
- **The gates come from the base branch's config**, so a branch cannot weaken the checks it is
  judged by. A change to the config takes effect after it merges.
- **Protected paths** (`protected` in the config: the check scripts, the lint config, the config
  itself) fail the ladder when a branch edits them, unless a ticket in the change names the path in
  its text.
- **No gate retries itself, and nobody edits a test to make it pass.** A red gate means the code or
  the requirement changes, and the pull request says which.
- **An agent never skips a gate.** It asks; a person allows the skip with
  `factory verify skip <gate> --reason "…"`, and the pull request shows it to the reviewer.
- **A screenshot or a video is evidence, not proof.** Proof is something that fails when the
  behaviour is wrong (a test, an invariant). Evidence shows a person what was tested.

## 2. What the pack supports

### Built into the pack

| Check | How to use it |
|---|---|
| The ticket convention | a `command` gate running `factory check`: frontmatter, links, anchors, the generated map tables, dependency loops, placeholders |
| A findings-only second review | an `agent` gate with `"skill": "factory review"`; the brief is [review.md](review.md) |
| Evidence per scenario | an `agent` gate with `"skill": "factory evidence"`; `factory evidence check <id> --report <file>` writes the report ([evidence.md](evidence.md)) |
| A person's sign-off, an upload, the merge | `human` gates; the merge is listed as owed and never signed |
| Docs that were shortened | `factory distill-check <files>` lists every fact a rewrite lost against git ([distill.md](distill.md)) |

### Counts the CLI can read from a command's output

`"counts"` on a command gate names a parser, so the record and the pull request show real numbers.
The parsers are listed in the `counts` row of [config.md](config.md); for anything else use
`{ "regex": "…(?<name>\\d+)…" }`. A parser that matches nothing records no counts, never zeros.

A gate with `counts` also cannot pass on a run that proved nothing: exit 0 with counts that show no passing test
(no test ran, or every one was skipped) is recorded as `fail` with the finding `GATE_RAN_NO_TESTS`. If counts cannot
be read, the exit code decides, as before, and `COUNTS_NOTHING` says so. A gate with no `counts` gets no such
protection. A project whose affected-only run can rightly select no test sets `"allowEmpty": true` on that gate in
`.factory/config.json`; the agent never decides it at run time.

### What projects usually declare

The pack ships no project's checks; each project lists its own. A typical web project:

| Gate | Kind | Layer | Owed when |
|---|---|---|---|
| `tickets` | command (`factory check`) | static | docs under the modules root change |
| `lint`, `types` | command | static | source changes |
| `unit` | command, often heavy | test | source changes |
| `e2e` | command, heavy | test | screens or routes change |
| `invariants` | command | runtime | a risky path changes, or a ticket has `risk: [money]` |
| `mutation` | command, heavy, manual | test | someone asks for it by name |
| `build` | command, heavy | static | build config or dependencies change |
| `drive-app` | agent (a project skill) | runtime | screens change |
| `review` | agent (`factory review`) | review | always |
| `evidence-staged` | agent (`factory evidence`) | human | build and bug tickets |
| `evidence-upload`, `merge` | human | human | per card; always |

`factory verify --plan` shows which of a project's gates a change owes, and why.

## 3. Adding a check

### Step 1: is it proof or evidence?

- **Proof** fails when the behaviour is wrong. It belongs on the ladder as a gate.
- **Evidence** shows a person what was tested (screenshots, a video, a log excerpt). It belongs in
  the evidence folder, and becomes a gate only if the project wants it *required*.

### Step 2: pick the kind

```
Can a script decide pass or fail with no judgment?  ── yes ──▶  command gate
        │ no
Does it need an agent to look, drive or judge?      ── yes ──▶  agent gate + a project skill
        │ no
It needs a person.                                   ─────────▶  human gate
```

### Step 3: write it

**A command gate** (the common case):

```json
{ "id": "a11y", "kind": "command", "layer": "test",
  "run": "npm run test:a11y", "counts": "playwright",
  "when": { "paths": ["src/app/**", "src/components/**"] } }
```

- `run` is a command line, run from the repo root. `factory …` in it means the factory CLI.
- Pick the lowest layer it honestly belongs to, and a `when` as narrow as the risk allows, so a
  docs change does not pay for it.
- Add `heavy: true` when it needs the machine prepared, `manual: true` when it runs only on request.
- Add the script that implements it to `protected`, so a branch cannot quietly change it.

**An agent gate** needs a project skill: a folder `.claude/skills/<name>/SKILL.md` that says, step
by step, what to do and how to write the report. Register it under a role in the config and point
the gate at the role:

```json
"skills": { "drive-app": "verify-myapp" },
"gates": [ { "id": "drive-app", "kind": "agent", "layer": "runtime", "skill": "drive-app",
             "when": { "paths": ["src/app/**"] } } ]
```

The skill's last step writes a report whose **first line is the verdict** (`PASS`, `FINDINGS <n>`,
`FAIL`) and runs `factory verify record <gate> --report <file>`. `factory doctor` fails if a gate
names a skill role the config does not list.

**A human gate** needs only an id, a layer and a one-line `note` telling the person what to check.

### Step 4: prove the gate works

1. `factory doctor` passes (the config is valid).
2. `factory verify --plan` owes the gate for a change it should catch, and not for one it should not.
3. `factory verify --gate <id>` runs it. Then break the thing it checks, on purpose, and confirm the
   gate goes red. A gate that cannot fail proves nothing. Put the code back.
4. Commit the config change through a pull request: the ladder uses it once it is on the base branch.

### Project or pack?

Put the gate, its script and its skill **in the project** when they are about that project. Change
**the pack** (a pull request to the factory repo, with a ticket) only when every project would
benefit: a new count parser, a new kind of `when`, a new built-in skill. A project never edits the
installed `.claude/skills/factory/` files: `factory doctor` reports the edit and `factory upgrade`
refuses to overwrite it.

## 4. Worked example: a short video demo of a change

The goal: for a change to a screen, record a 20 to 60 second video of the flow, so the reviewer and
the client see it working. A video is **evidence**, so start there, and make it a required gate only
if the project wants that.

### Option A: video as evidence (no config change to the ladder)

1. Write the recording as a script the project owns, for example with Playwright's `recordVideo`:
   `scripts/demo/record.mjs <id> <flow>` opens the app, walks the flow, and saves
   `<evidence folder>/<id>-demo-<flow>.webm`.
2. Point the evidence capture at it in `.factory/config.json`:

   ```json
   "evidence": { "capture": "node scripts/demo/record.mjs {id} {plan}" }
   ```

3. In `<id>-scenarios.md`, list the video under the scenario it shows, like any shot:

   ```
   ## S2 — A lead approves a refund
   ACs: AC2, AC3
   Shots: 12345-02-approve.png, 12345-demo-approve.webm
   ```

`factory evidence check` accepts video files the same as images, and the write-up links them. Nothing
else changes, and a change without a video still ships.

### Option B: video required for screen changes (an agent gate)

When every screen change must come with a demo:

1. **A project skill** at `.claude/skills/record-demo/SKILL.md`:

   ```markdown
   ---
   name: record-demo
   description: Record a short video demo of the flow a change touches. Used by the record-demo gate.
   ---
   1. Read the tickets the change closes; pick the one flow that shows them (30 to 60 seconds).
   2. Start the app the way the project's AGENTS.md says.
   3. Run `node scripts/demo/record.mjs <id> <flow>`. Watch the result, or a few frames of it.
   4. Write `demo-report.md`. First line: PASS if the video shows the flow working end to end,
      FAIL if it shows it broken, FINDINGS <n> for anything odd. Then the file name and what it shows.
   5. Run `factory verify record record-demo --report demo-report.md`.
   ```

2. **The gate and the role** in `.factory/config.json`:

   ```json
   "skills": { "record-demo": "record-demo" },
   "gates": [
     { "id": "record-demo", "kind": "agent", "layer": "runtime", "skill": "record-demo",
       "when": { "paths": ["src/app/**", "src/components/**"], "ticketTypes": ["build"] } }
   ]
   ```

3. **Protect the recorder**: add `"scripts/demo/**"` to `protected`.

4. **Prove it**: `factory verify --plan` on a screen change owes `record-demo`, and a docs-only change
   does not. Run the skill once and check that `factory verify status` shows the gate recorded at
   the current commit.

From then on, `/factory verify` runs the skill as one of its agent gates (step 4 of
[verify.md](verify.md)), and `factory pr body` lists the result under *Verified*.

### Option C: a person approves the video

Add a human gate after Option A or B, so someone watches it before the merge:

```json
{ "id": "demo-watched", "kind": "human", "layer": "human",
  "note": "Watch the demo video in the evidence folder; sign if it shows the change working.",
  "when": { "ticketTypes": ["build"] } }
```

The person runs `factory verify sign demo-watched` in their terminal. An agent cannot.

### Which to choose

Start with **A**: it costs one script and no new rules. Move to **B** when a missing video has
actually cost you (a reviewer could not tell what changed). Add **C** only if a person really watches
every one; a gate that someone signs without looking is worse than no gate.
