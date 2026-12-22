# `.factory/config.json` — the project's facts

One file per project, at `.factory/config.json`, committed. It holds **values a script reads**.
Rules an agent must obey ("only cards with the fence tag are writable") stay in the project's
`AGENTS.md`; the config never holds prose an agent is meant to follow.

`factory install` writes a starter from `templates/config.json`. `factory doctor` validates it and
reports every problem at once, with the field path.

Run records (`.factory/runs/`) and the index cache (`.factory/cache/`) sit next to it and are
gitignored.

## Fields

| Field | Type | Required | Meaning | First read by |
|---|---|---|---|---|
| `configVersion` | integer | yes | Shape of this file (`1`); `upgrade` migrates older shapes | 03 |
| `pack` | object | written by `install` | `{ version, cli, files: { "<path>": "<sha256>" } }`: the installed version, the exact command that runs the CLI in this project (the skill reads it; default `factory`), and the installed skill files with their hashes | 12, 13 |
| `baseBranch` | string | yes | The branch pull requests target, for example `main` | 08 |
| `modules.root` | string | yes | Folder holding the number spaces, for example `docs/modules`. `.` makes each top-level folder a space: a flat `docs/map.md` + `docs/issues/` is the space `docs` | 04 |
| `modules.ignore` | array of globs | no | Repo-relative paths under the root never read for tickets (a folder matches as `<path>/`), for example `["fixtures/**", "*.md"]`. `node_modules` is never read. `install` writes it when it finds a flat layout | trial 03 |
| `modules.legacyBefore` | date or `null` | no | A ticket or map added on or after this date must have frontmatter (`FM_MISSING`); older files without it are legacy, read through the fallback | 04 |
| `modules.mapStatusHeaders` | array of strings | no, default `["Status"]` | Column headings a hand-kept map (no `tickets:begin`) may use for the status of a row. `check` compares such a column with each ticket's status (`MAP_ROW_DRIFT`). With none of them present it picks the column where at least half of at least three ticket rows start with a status word, and names it in the finding | factory 32 |
| `docsMap` | path or `null` | no | The routing table agents read first (often `AGENTS.md`). `new map` reminds the agent to add a row. `doctor` fails if the file is missing and warns if it has no `## Factory` heading | 12 |
| `adr.dir` | string | no | Folder `new adr` writes to and `check` reads (duplicate numbers, `superseded by` that resolves). Default `docs/adr` | retire 03 |
| `features.dir` | string | no | Folder of the feature documents a retirement writes, one subfolder per feature (`<feature>/overview.md`, parts, `out-of-scope.md`). Default `docs/features`. `retire --check-facts` reports it; a harvest's `to` may name files under it. `doctor` accepts any path | retire 09 |
| `standards` | path or `null` | no | The project's coding rules, one per line, each with how to tell it is broken; the review reads it for its Standards part. Default `CODING_STANDARDS.md`. `install` and `upgrade` write a starter when it is missing; `doctor` warns when it is absent; `null` says the project has none on purpose | workflow 05 |
| `work.maxTries` | integer | no, default 3 | How many times Build may loop back to retry a failed gate on one ticket, counted since that gate last passed. The run after the last retry that fails again stops `/factory work` and hands the ticket to the owner (maxTries 2: the third failed run). `verify` counts them and prints `TRIES_LEFT <ticket> <gate> <n>` (retries left) | workflow 06 |
| `tickets` | object | no | Optional ticket identity and outside ticket systems: `{ "uid": false, "providers": [{ "name": "<word>", "command": ["<exe>", "<arg>"], "timeoutMs": 10000 }] }`. `uid`: true or false (default false), whether a ticket carries a `uid`. `providers`: each `name` is letters, digits and `-`, unique; `command` is a non-empty array of strings run without a shell; `timeoutMs` is a positive number, default 10000. A bad shape is a config error naming the key (`tickets.providers[0].command`). **No provider and no `uid` means no change**: with the key absent, empty or both off, no command writes, runs or checks anything new. The config names no product | tix 02 |
| `tracker` | object | yes | See *Tracker* | 10 |
| `gates` | array | yes, may be empty | The verification ladder. See *Gates* | 08 |
| `environments` | array of names | when a gate has a later `stage` | The environments a gate owed after the merge is recorded against, kebab-case and distinct, for example `["staging", "prod"]`; never a Windows device name (`con`, `prn`, `aux`, `nul`, `com1`–`com9`, `lpt1`–`lpt9`), because each is a folder under `.factory/runs/`. `--env` must name one, so a typo cannot make a second environment. Read from the base branch's config, like the gates | lifecycle 05 |
| `stages` | object | no | Who decides each later stage's go/no-go, in the project's own words: `{ "deploy": { "decides": "<who>" }, "release": { "decides": "<who>" } }`. A key is `deploy`, `release` or `in-use` (the merge's go/no-go is the pull request's review); `decides` is free text, a person or a role. `verify --plan`, `verify status` and `pr body`'s *owed after the merge* line show it beside each later-stage gate; `doctor` warns `STAGE_NO_DECIDER` for a later stage that has gates and no one named. The decider signs the stage's human gate like any human gate: the CLI holds no approval of its own. Read from the base branch's config, like the gates, so a branch cannot change who decides | lifecycle 16 |
| `tests` | object | no | What a test is and how `factory verify red` replays one: `{ "globs": [...], "runner": "node-test", "args": ["--import", "tsx"], "guard": "[guard]", "strict": false }`. `globs`: which changed files are test files (default `**/*.test.*`, `**/*.spec.*` and `test/**` or `tests/**` files with a js, mjs, cjs, ts, tsx or jsx extension; fixtures, snapshots and Markdown are never scanned). `runner`: `node-test`, `vitest` or `jest` (the runner must be installed in the project: `verify red` runs its own script, and exits 2 when it is missing); absent, it follows the `counts` of the first command gate that names one, and `verify red` prints the command it derived. `args`: extra arguments for that runner (`["--import", "tsx"]` for node:test, `["--config", "x"]` for vitest or jest). `guard`: a bracketed marker, no spaces, that declares a guard when the test's own title carries it (default `[guard]`); a marker on a `describe` does not cover its children. `strict`: `true` makes a test that is red only because its file does not load an error (`RED_BY_LOAD`) instead of a warning. Read from the base branch's config, like the gates, so a branch cannot weaken them. See *A red-run gate* | workflow 09 |
| `workers` | object | no | Which tier of model each role needs, and which tools to prefer: `{ "boundary": "company", "prefer": ["copilot-cli", "claude-code"], "roles": { "build": "worker" } }`. Names no model ids. See *Workers* | workers 02 |
| `protected` | array of globs | no | Paths a branch may not edit unless its ticket lists them under *To do* | 08 |
| `protectedBranches` | array of branch names | no | Branches no agent pushes. Replaces the default `["main"]`, so list every one, for example `["dev", "QA"]`. Case is ignored; no wildcards. A build worker's runs enforce it with their own `pre-push` hook; `factory-worker guard` installs the same hook for agent sessions in the repo (run it again after a change). A local lock only: `--no-verify` walks round it, so set a branch policy on the server too. `factory-worker push` also refuses its own built-in names | workers 29 |
| `branches.delete` | `"never"`, `"merged"` or `"ask"` | no, default `"never"` | Whether an agent may delete a branch it made. `"never"`: it does not; at the end of the work it lists its stale branches once and asks the person to delete them or permit it. `"merged"`: it may delete a run branch that is merged into `baseBranch` (and no other), locally. `"ask"`: like `"never"` for `factory-worker clean --branch`, which refuses; the agent deletes only after the person says yes to its list. Under `"never"` and `"ask"`, the person's yes to a listed branch is `clean <run-id> --branch --approved`. A protected branch and a branch the agent did not create are never deleted, on any host. `factory install` writes `"never"`; `factory upgrade` adds nothing | guardrails 12 |
| `branches.deleteRemote` | boolean | no, default `false` | Whether `factory-worker clean --branch --remote` may also delete the branch on `origin`. It needs `branches.delete` to be `"merged"` and the branch to be merged, or `--approved` (the person's yes named it). Keep it `false` on a shared remote | guardrails 12 |
| `limits.heavyAtOnce` | integer | no, default 1 | How many `heavy` gates may run at once | 08 |
| `limits.heavyWarning` | string | no | Printed before a heavy gate; the CLI then wants `--yes` | 08 |
| `evidence.dir` | string | no | Folder pattern. `{ticket}` is `<space>-<NN>-<slug>` (a card's id for a card), `{id}` is `<space>-<NN>`, `{project}` is the repo folder's name (the main checkout's, in a worktree), `{root}` is the per-machine evidence root. Default `{root}/{project}/{ticket}` when a root is set, else `evidence/{ticket}`. A folder is found by its `<space>-<NN>` prefix, so a renamed slug still finds it. The root comes from `FACTORY_EVIDENCE_ROOT`, else `evidenceRoot` in `.factory/local.json` (per machine; `install` git-ignores it). `doctor` counts a scenario list in any folder beside `{ticket}` as this project staging evidence (lifecycle 12), so a pattern shared by several projects without `{project}` (`{root}/{ticket}`) counts their folders too | 11, board 07, lifecycle 12 |
| (build shots) | folder | no | Not a setting: `factory evidence shot` keeps an approved build screenshot, with a `<NNN>.json` sidecar beside it, in `<evidence root>/<project>/build/<space>/<NN>/` (`<project>` as `{project}` above, so every worktree shares it), and in `<main checkout>/evidence/build/<space>/<NN>/` when no root is set | lifecycle 46 |
| `evidence.capture` | string or `null` | no | Command the skill runs to take screenshots; `null` means a person takes them. A project whose capture is more than one command writes its steps under `## Capture` in `.factory/facts/evidence.md` instead, which the method follows first; this is the fallback | 11, lifecycle 12 |
| `pr.budget` | integer or `null` | no | The most characters a pull request body may have; `pr body` warns `OVER_BUDGET` over it, and when its own sections alone (placeholders and your sections left out) are over, prints *Acceptance* as one line per ticket and moves the full list to `pr overflow` (see `pull-request.md` section 2) | 10 |
| `ports` | object | no | The environment variables a project's dev servers and end-to-end runs read their port from, each with the fixed port it falls back to: `{ "EDUPAY_STAFF_PORT": 5173, "EDUPAY_CUSTOMER_PORT": 5174 }`. A key is a variable name; a value is a port from 1 to 65535. With the key, `factory verify` runs its command gates, and `factory-worker run` starts its agent, with each variable set to a port of the worktree's own (a linked worktree: derived from its path, in 20000 to 32767, free to bind, outside the ranges Windows reserves; the main checkout: the fixed port while it can be bound). A variable already in the environment is kept. `factory ports` prints the values for the current folder. Without the key, nothing changes | workers 46 |
| `react` | object | no | Turns on the vendored React best-practices skill (skills 09): `{ "globs": ["**/*.tsx", "app/**"], "skip": ["async-dependencies"] }`. `globs` lists the paths whose change a builder and a reviewer read the skill for (once per ticket, rules on demand); `skip` lists rule ids a project does not follow (a dependency it does not want, the React Compiler). Without the key, `factory install` and `upgrade` do not copy the skill | skills 09 |
| `skills` | object | no | Overrides and project roles: `{ "grill": "<installed skill>", "drive-app": "<skill name>" }`. Each pack role already resolves to the pack's pinned copy (`roles.md`); a key here replaces it with an installed skill, whose version then follows the install. `doctor` lists what each role resolves to, warns when a mapped skill is not installed, and says when a mapping hides a pinned copy | 12, skills-fit 01, skills 03 |

Paths and globs are relative to the repo root and always use `/`.

## `.factory/local.json` — this machine only

Untracked (`install` git-ignores it), never committed, and read where a value belongs to one
machine. It holds a JSON object with these keys; `doctor` says when one is wrong.

| Key | Type | Meaning |
|---|---|---|
| `cli` | string | The command that runs the CLI on this machine. It wins over `pack.cli`. `install --cli <absolute path>` writes it here and puts the portable command (the kept `pack.cli`, else `factory`) in `pack.cli`, the `package.json` script and the printed `AGENTS.md` text. `doctor`'s `cli` check says which one is in use and where it came from |
| `evidenceRoot` | string | Where evidence folders live; see `evidence.dir`. `FACTORY_EVIDENCE_ROOT` wins over it |

## Workers

A project says how much thinking a role needs (a **tier**); the machine says which model gives that
tier there. The `workers` block never names a model id: the same repo is used on machines with
different accounts and different approved models.

```json
"workers": {
  "boundary": "company",
  "prefer": ["copilot-cli", "claude-code"],
  "roles": {
    "build": "worker",
    "fix": "worker",
    "review": { "tier": "mixed", "prefer": ["copilot-cli"] }
  }
}
```

| Field | Meaning |
|---|---|
| `boundary` | Required. What this project is, kebab-case (`company`, `personal`). Only an account whose `boundaries` include it may work here |
| `prefer` | Required. Distinct kebab-case tool names, best first (`copilot-cli`, `claude-code`; the set is open) |
| `roles` | Required. Role name (kebab-case, an open set) to a tier, or to `{ "tier": "<tier>", "prefer": [...] }` when that role has its own tool order |
| `shell` | Optional. Distinct command names (no spaces or parentheses) a build or fix worker may run in its shell, the project's test commands, for example `["node", "npm"]`. Default `[]`; git is always allowed (push, remote and `gh` never) |
| `budgetMin` | Optional. Whole minutes a worker run may take before the runner kills it. Default 30 |
| `fullReviewLines` | Optional. Whole number, 1 or more: a worker diff over this many changed lines gets a full Claude review, not the spot-check. Default 400 |
| `maxAiCredits` | Optional. Whole number, 30 or more (Copilot's minimum), or null: the per-session AI credit cap passed to Copilot. Default none |

The tiers are three fixed names:

| Tier | Means |
|---|---|
| `worker` | Cheap; does what the brief says |
| `mixed` | Thinks; a middle price |
| `thinker` | The best model; for complex or risky work |

For each role the CLI takes its tier, walks `prefer` in order, and picks the first account on this
machine whose `tool` matches, whose `boundaries` include the project's `boundary`, and that has that
tier. An account that is passed over is recorded with a reason: `NO_ACCOUNT` (no account for that tool
here), `BOUNDARY` (the account does not allow the project's boundary), `NO_TIER` (the account has no
such tier). A field named `model` is a validation error in the block itself (`workers.model`) and inside a role object (`workers.roles.<role>.model`). `roles` must name at least one role. A project with no `workers` block keeps the default behaviour (Claude subagents), and `doctor` does not check role resolution for it.

**`workers.local`** (workers 35; every field optional) tells the runner how to check a local model's run (a `claude-code-local` account): `gates` (gate ids to run instead of the owed static and test command gates), `houseRules` (`{ rules, ui, typed, exclude }`: which of `hex-colour`, `physical-direction`, `any-type` to look for, and the globs of the files they apply to or skip; the defaults are component and style files minus tests and mocks), `secondLanguage` (`{ paths, pattern }`: globs of the second language's locale files, whose added lines are listed for a person; `pattern` defaults to any non-ASCII character) and `prepare` (`[{ name, run, timeoutMin }]`, workers 37: commands run in the worktree before the model's first turn, for example the package manager's install; names are unique, `timeoutMin` defaults to 15, output is kept in `logs/prepare-<name>.log` of the run folder; a failing step ends the run as `setup_failed` with verdict `needs-review` naming the step, the model is never started, and `factory-worker review` refuses the run) and `review` (`[{ name, run, timeoutMin }]`: commands run in the worktree after the gates pass, for example screenshots and axe; a failed one is `needs-review`, never `escalate`). The files a run may change are given with `factory-worker run --allow <glob>` (repeatable), else by the bullets under an `## Allowed files` heading of the brief. `factory-worker review <run>` reruns the gates and review steps without the model, and `judge` (workers 38, below) is the shot step and checklist of `factory-worker judge`, and with `loop: true` (workers 39) every local build runs the judge-and-fix loop. A local run starts in the worktree root with its brief and inputs copied to `.factory/local-inputs/` (a folder that ignores itself, so no commit takes it), and the loop watch also stops a run after the profile's `limits.maxCallsWithoutWrite` model calls with no Write or Edit tool call. `access` is `"limited"` (the default: Bash only for `workers.shell` and local git) or `"open"` (the owner's choice on a personal machine: any shell command and reads anywhere, with `--allowedTools Bash Read Glob Grep`; edits stay in the worktree plus `<run>/builder-shots/`, the folder the prompt names for the model's own screenshots, so they are never committed; still `acceptEdits`, never `bypassPermissions`). `readDirs` (absolute folders, for example the project's backend) are named in an open build's prompt as worth reading, and the judge may read them too.

### A local judge (workers 38)

`factory-worker judge <run-id> [--rounds <n>] [--route <route>] [--json]` judges a finished local build run, in fresh local sessions that never see the builder's traces. It first runs the project's shot step, `workers.local.judge.shots` (`{ run, timeoutMin }`: a command run through the shell in the run's worktree; `{worktree}`, `{out}` and `{route}` in `run` are replaced by the quoted values, so leave them unquoted; `{out}` is required and is the folder the PNG screenshots go to, `<run>/judge/shots/`; the same values are in `FACTORY_JUDGE_WORKTREE`, `FACTORY_JUDGE_OUT` and `FACTORY_JUDGE_ROUTE`; `timeoutMin` defaults to 10; output in `logs/judge-shots.log`). The route is `--route`, else the text of the brief's `## Route` heading or the first line under it. Without a shot step the judge sees no screenshots and says so. Then, for each round (default 2, at most 5), it stages a new folder under the OS temp folder, outside every git repository, holding only `brief.md` (the run's brief), `design.<ext>` (the run's picture input, if any), `shots/*.png`, `diff.patch` (the whole diff of the run against its base, every file it changed) `checklist.md` (the project's `workers.local.judge.checklist`, a repo-relative Markdown file, else the profile's `judge.checklist`), and `code/`: the project's tracked files at the run's base commit (exported with a temporary index: no `.git`, nothing the build changed or wrote), so the judge can check the project's conventions. Pictures wider than 1280 pixels are downscaled to 1280 (PNG only). Claude Code starts there against the same local server and account as the build, with `--tools Read,Glob,Grep`, permission mode `default` and no allow rule (a read outside the folder and `workers.local.readDirs`, each an `--add-dir`, is refused, never prompted), `--strict-mcp-config`, `--setting-sources project`, as a new process each round (never `--resume`); the folder is removed after the round.

The answer's last fenced JSON block with a `findings` array is the round's result: findings `{ id, area, severity, where, file, problem, fix }`, `area` one of `layout`, `rtl` (right-to-left layout), `text` (the first language's words; second-language wording is not judged), `derived`, `dark`, `tokens`, `states`, `a11y`, `invented` (anything else is `other`). A finding with no `problem` or `where` is dropped as vague; an answer with no such block is a failed round. The rounds' findings are joined (same area, same file, and at least 40% of the shorter problem's words shared count once, with the rounds that found it) and split: **to fix** (sent back to the builder) and **to ask** (a person or the final review decides). Only a `high` or `medium` finding that names a file the run changed is to fix; a `low` one, one that names no file, and the profile's `judge.askAreas` are asked. The run folder gets `judge-<n>.json` per round (findings, dropped findings, minutes, GPU kWh, tool calls, refused calls and calls naming a path outside the folder), `judge.json` (joined and split), the rounds' events in `judge/round-<n>.jsonl`, and a "Judge" section in `report.md` (and `judge` in `report.json`; `factory-worker review` keeps it). The verdict is never changed. Exit 1 when the shot step fails (`JUDGE_SHOTS_FAILED`, no round starts) or no round answers (`JUDGE_FAILED`); a failed round of several is `JUDGE_ROUND_FAILED` and a refused or outside call `JUDGE_LEFT_FOLDER`, both warnings.

A finding whose `file` names a path the run did not change is **to ask** too ("outside the build's files"): the builder may not touch that file. The default checklist tells the judge to judge screen-reader-only text and attributes from the diff, never from a picture, and to search the diff before calling anything missing.

A model profile may carry `judge`: `{ checklist, askAreas, maxMinutes }`, the file name of the default checklist beside the profile, the areas only ever asked, and a round's time limit in minutes (default 30).

### The judge-and-fix loop (workers 39)

`factory-worker run --role <build role> ... --loop`, or `workers.local.judge.loop: true` for every local build, makes a local build loop through judge and fix rounds after its gates pass (a build that was stopped, whose gates fail or whose verdict is `escalate` does not loop; a note says why). Each step: `factory-worker judge` on the run (two rounds, the run's own picture input as the design every time); if nothing is **to fix**, the loop stops and the verdict is `needs-review` with the judge's **to ask** list as questions for the reviewer. Otherwise a **new** Claude Code session (never `--resume`, with the build's `access`) starts in the same worktree with a fix brief, `.factory/local-inputs/fix-<n>.md`, made from the to-fix findings alone (`id`, `area`, `severity`, `where`, `file`, `problem`, `fix`; never the judge's transcript or reasoning): fix each with a test or dispute it in one sentence, change only the allowed files, run the checks, commit, and end with `{ "findings": [{ "id", "action": "fixed" | "disputed", "reason" }] }`. The gates then run with the run's normal repairs (to the fixer's session), and the judge reads again. A finding keeps its loop id (`L<n>`) across steps by the judge's joining similarity; a disputed finding is never sent again (later judges' matches are filtered and listed for the reviewer). New findings after a fix are worked in the next round (progress is by finding, not by count). The loop stops as `escalate` when a finding the fixer said was fixed comes back, after `workers.local.judge.maxFixRounds` fix rounds (default 5) with findings left, when a fix round is stopped or its gates still fail, or when the loop's own time left (`workers.local.judge.loopMinutes`, default 120, counted from the loop's start, apart from the build's budget) is less than the last judge took plus a minute; each fixer session is held to the profile's limits. The loop never gives `pass`. The run folder gets `loop.jsonl` (one line per judge or fix step: findings, actions, minutes, kWh), `loop.json`, `loop/judge-<k>/` (each judge step's files and events), `loop/fix-<n>.md` and the fixers' events; `report.md` gets a "Loop" section and `report.json` `judge_loop`, which `factory-worker review` keeps (a rerun never passes a looped build). `run.json` covers the whole loop: its end time, the fixers' usage and commits, and GPU kWh of build, judges and fixers.

### A Codex build-and-judge loop (workers 45)

A machine file account with `"tool": "codex-cli"` (and `command`, the `codex` executable or its JS entry, when it is not on PATH) names a model and an `effort` for each tier it has. `factory-worker run --role build` on it runs `codex exec` in the run's worktree as a loop: the build role's tier builds, the `workers.codex.judgeTier` tier (default `thinker`) judges, and on a `fix` verdict the builder gets the findings for the next round. The judge reads the branch against the base, runs the project's gates (the brief and `AGENTS.md` name them) and answers with `{ verdict: "pass" | "fix", summary, findings: [{ severity, where, problem, fix }] }` against the schema the factory ships (`templates/worker/codex-verdict.schema.json`). The judge's prompt ships too (`templates/worker/codex-judge.md`) and holds no project rules: the judge reads the project's own `AGENTS.md`, `CODING_STANDARDS.md` and the brief; `judgePrompt` adds a file of the project's own. Three to five rounds is normal, because the judge finds new problems each round.

```json
"workers": {
  "boundary": "company", "prefer": ["codex-cli"], "roles": { "build": "worker" },
  "codex": {
    "rounds": 5, "judgeTier": "thinker", "access": "full", "concurrency": 1,
    "env": { "VITEST_MAX_WORKERS": "4" },
    "base": "origin/dev", "brief": ".factory/codex-brief.md", "judgePrompt": ".factory/codex-judge-extra.md",
    "usageLimit": { "wait": true, "maxWaitHours": 8 }
  }
}
```

And in `~/.factory/machine.json`: `{ "id": "codex-personal", "tool": "codex-cli", "boundaries": ["company"], "tiers": { "worker": { "model": "gpt-6-luna", "effort": "high" }, "thinker": { "model": "gpt-6.1-terra", "effort": "high" } } }`.

`workers.codex` (every field optional): `rounds` (1 to 10, default 4; `--rounds` overrides); `judgeTier` (default `thinker`); `access` (`"workspace-write"`, the default: writes stay in the worktree, `.git` is read-only to Codex, the runner commits what the builder left; or `"full"`: no sandbox and no approvals (Codex's own "bypass" switch), the project's explicit choice; the branch lock's `pre-push` hook still refuses the `protectedBranches`); `windowsSandbox` (`unelevated` by default, or `elevated`); `concurrency` (1 to 8, default **1**: how many queued builds run at once; four or five parallel loops at high effort used a ChatGPT plan's 5-hour window in about two hours); `env` (variables set for every step, never over one the person already set); `checkLogin` (default true: refuse to start unless `codex login status` succeeds); `judgePrompt` and `brief` (repo-relative files; `brief` is the template for a queued ticket and may use `{{TICKET}}`, `{{TITLE}}`, `{{FILE}}`, `{{BRANCH}}`, `{{BASE}}`, `{{BASE_BRANCH}}`, `{{N}}`); `worktrees` (where the queue's worktrees go, default `.factory/worktrees`); `branchPrefix` (default `codex/`); `base` (the ref a queued ticket's worktree is cut from, default `origin/<baseBranch>`); `usageLimit` (`{ wait, maxWaitHours, extraMinutes, fallbackMinutes }`).

Each step's dev-server ports are the worktree's own (`ports`, workers 46), so parallel loops do not clash. When a step's log says "You've hit your usage limit ... try again at 11:24 PM", the loop sleeps until then plus `extraMinutes` (default 1) and runs the same step again; with `usageLimit.wait: false`, or a wait over `maxWaitHours` (default 8), the loop stops as `usage-limit`. When the judge fails (`codex exec` exits 1 and the cause is only in the text), the log is classified (`usage-limit`, `not-logged-in`, `model-unavailable`, `bad-output-schema`, `network`, `unknown`) and the cause is in `status.json` and the report.

Extra flags of `factory-worker run` for a Codex build: `--worktree <dir>` (use an existing worktree; the work is counted from where its branch left the base branch unless `--base` is given), `--rounds <n>`, `--judge-first` (the build is done already: round one only judges), `--resume <verdict.json>` (the first build round starts with that verdict's findings), `--run-id <id>` (name the run folder; a folder that exists is continued from its files: the last verdict says which round and which findings, and a build without a verdict is judged, not built again). The run folder holds `build-<n>.log|md|exit`, `judge-<n>.log`, `verdict-<n>.json`, `status.json` (where the run is now: round, phase, and on a stop its cause), `report.md`, `run.json` and `details.json`, and `running.json` (with `phase` and `round`) while it runs. The verdict is `needs-review` when the judge passed and a person or Claude still reads the diff, and `escalate` otherwise (rounds used up, a failed judge, a usage limit); the loop never gives `pass`.

`factory-worker queue` (workers 47) keeps an ordered list of builds in `.factory/runs/queue.json`: `queue add --ticket "<space> NN"` (its worktree, branch `codex/<space>-<NN>`, and brief are made when it starts) or `queue add --worktree <dir> --brief <file> --id <name>`; `queue list`; `queue run` (the next one) or `queue run --all [--concurrency <n>]`; `queue mark <id> queued|done|needs-claude|skipped`. States: `queued`, `running`, `done` (the judge passed), `needs-claude`, `skipped`, and `interrupted` (shown for a `running` item whose process is gone; the next run resumes it from its run folder).

### Eval cases for a local worker (evals 10)

`factory-worker eval <case folder>... [--keep] [--json]` runs frozen cases on the local worker and scores each against a baseline. A case is a folder (kept in the project, for example under `.factory/evals/`) holding `case.json`, the brief and any other files the brief points at, such as a design picture. For each case the command makes a fresh worktree at the case's `base` commit (two runs of a case start from the same commit, whatever the project has merged since), copies the brief and the folder's other files (never `case.json`, so the baseline stays out of the model's reach) to `.factory/local-inputs/` of the worktree, and runs the worker as `factory-worker run --role build --allow <allowed>` does. `<case folder>` in the brief is replaced by `.factory/local-inputs/inputs`, where those files sit. The files are the project's own committed ones, so the Markdown-only rule and secret scan of `--input` do not apply to them. The worktree is removed unless `--keep` (the branch `worker/<run id>` stays).

`case.json`:

| Field | Type | Required | Meaning |
|---|---|---|---|
| `name` | string | yes | Letters, digits, `.`, `_`, `-`; unique among the cases of one command |
| `base` | string | yes | The commit every run starts from (a sha or a ref the project resolves) |
| `brief` | string | yes | The brief's file name in the case folder |
| `design` | string | no | A file of the case folder the brief points at (checked to exist) |
| `allowed` | string[] | yes | Globs the worker may change, relative to the repo |
| `checks` | `[{ name, cmd }]` | no | Commands run in the worktree as the gates, in place of the project's (`workers.local.gates` and the owed gates): all of them every time, a failing one is sent back to the same session like any gate. Omit to use the project's gates |
| `secondLanguage` | string | no | A folder (`src/locales/xx/`) or glob of the second language's locale files, whose added lines are listed in `second-language-to-read.txt` for a person, unless the project's `workers.local.secondLanguage` is set. `arabic` is accepted as an alias (one of the two, not both) |
| `screenshot` | object | no | Kept for the project's own review step; the command does not read it |
| `mustNotAdd` | `[{ pattern, why }]` | no | A regular expression no added line of the diff may match (for an invented API field), and why |
| `baseline` | object | yes | A first passing run: `minutes` (above 0) and `compactions` (0 or more) are what a run is scored by; `date`, `context`, `verdict`, `peakContext` and `kwh` are for a reader |

```json
{
  "name": "orders-list",
  "base": "a1b2c3d",
  "brief": "brief.md",
  "design": "design.png",
  "allowed": ["src/orders/**", "src/locales/*/orders.ts"],
  "checks": [{ "name": "types", "cmd": "npm run typecheck" }, { "name": "tests", "cmd": "npm test" }],
  "secondLanguage": "src/locales/ar/",
  "mustNotAdd": [{ "pattern": "search_term|[?&]q=", "why": "the list endpoint has no search parameter" }],
  "baseline": { "date": "2026-12-14", "context": 262144, "verdict": "needs-review", "minutes": 20, "peakContext": 200000, "compactions": 0, "kwh": 0.05 }
}
```

A case is **pass** when the run ended `committed`, its verdict is `pass` or `needs-review`, no `mustNotAdd` pattern matches an added line, and its wall time and compactions are at most 1.5 times the baseline's. Anything else is a **regression**, and the scorecard names each failing rule: the pattern with its `why`, or the measure with its limit. A case that could not start (a base that is no commit) is `not-run`. Regressions and `not-run` exit 1 (`EVAL_REGRESSION`). The scorecard (`--json` too) is `eval.json` in the run's folder and the `eval` field of its `run.json`; it links the report and the second-language lines, for a person to read (design and language quality are not judged automatically). Nothing is added to the ledger event yet. `factory-worker review` reruns the project's gates, not a case's `checks`.

**Per job.** A ticket or brief may say `tier: thinker` (or `mixed`) to override its role's tier for
that one job. `factory workers --role <role> --tier <tier>` resolves such an override.

**No `workers` block** keeps the default behaviour: `build` and `fix` are `worker`, `review` is `mixed`, the
tool is `claude-code`, and there is no boundary check (Claude subagents).

**The test queue.** `factory test run [--heavy] [--keep] [--label <text>] [--log <file>] [--json] -- <command> [args...]` waits its turn in a queue shared by every project on the machine, runs the command in the current folder without a shell, streams its output (also written to `<factory home>/.factory/test-queue/logs/<id>.log`, or to `--log`; the newest 200 are kept) and exits with the command's own exit code: a 1 or a 2 is the command's, not a finding or a misuse of `factory` (misuse of `test run` itself, such as no command or one not found, is also 2, with a message on stderr; `--json` tells them apart by `data.exitCode`). While it waits and runs, the run touches its queue entry every 10 s; an entry whose process is gone or not touched for 60 s loses its place, except that a command still alive after its `factory test run` was killed keeps the slot (up to 6 h). A light run takes one slot; `--heavy` takes all of them and runs alone. Order is strict first come, first served. A run whose process is gone loses its place, and the next run says it took over. `factory test queue [--json]` lists what runs and waits. The queue folder is `FACTORY_TEST_QUEUE_DIR`, else `<factory home>/.factory/test-queue`. The number of slots is the machine's: `"testQueue": { "slots": 2 }` in `~/.factory/machine.json` (1 to 64, default 2), never a flag. The factory's own `npm test` full-suite lock is separate (live 21 D2). A run also cleans up after itself (live 22): its command gets its own `TESTCONTAINERS_SESSION_ID` (`factory-<queue entry id>`) and an empty `GOTMPDIR` (`<queue folder>/tmp/<queue entry id>`), each only when the caller has not set it, and when the command ends, however it ends, the containers with that session label (`docker rm -f -v`, 10 s limit per docker call, ignored when docker is missing or slow) and the folder are removed before the run leaves the queue. The next run removes what a killed run left, never a live run's. `--keep` leaves the containers up and puts them on the cleanup list (`factory cleanup`). `FACTORY_DOCKER` names the docker program instead of the one on PATH (for tests).

**The machine file** names the accounts this machine can use. It lives in the person's home folder,
`~/.factory/machine.json` (`FACTORY_MACHINE_FILE` points at another file; a missing file there is an
error). It is never in a repo, holds no secrets (logins stay with each tool), and is flat JSON without
comments so a control room can edit it. With **no machine file** there is one implicit account,
`{ "id": "claude", "tool": "claude-code", "boundaries": ["personal", "company"] }` with `sonnet` for
`worker` and `opus` for `mixed` and `thinker`.

```json
{
  "machine": "work-vm",
  "accounts": [
    {
      "id": "copilot-company",
      "tool": "copilot-cli",
      "host": "https://<enterprise host, or github.com>",
      "boundaries": ["company"],
      "tiers": {
        "worker":  { "model": "gpt-6-luna",    "effort": "medium" },
        "mixed":   { "model": "gpt-6.1-terra", "effort": "high" },
        "thinker": { "model": "gpt-6.1-sol",   "effort": "high" }
      }
    },
    {
      "id": "claude",
      "tool": "claude-code",
      "boundaries": ["personal", "company"],
      "tiers": {
        "worker":  { "model": "sonnet", "effort": "medium" },
        "thinker": { "model": "opus",   "effort": "high" }
      }
    }
  ]
}
```

An account's `id` is unique and kebab-case; `host` is optional; `boundaries` is a non-empty list; `tiers`
has at least one of `worker`, `mixed`, `thinker`, each `{ "model": "<id>", "effort": "<level>" }` where
`effort` is optional and one of `none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`. An account
may leave a tier out.

`factory workers [--role <role>] [--tier <tier>]` prints, per role, the resolved tool, account, model
and effort and why each earlier preference was skipped; it exits 1 when a role resolves to nothing and 2
when the machine file is unusable. `factory doctor` reports a malformed machine file (`MACHINE_FILE`)
and a role that resolves to nothing (`ROLE_UNRESOLVED`).

The machine file may also have a `ledger` block, `{ "repo": "<path>", "redact": ["<word>"], "salt": "<random string>" }`,
all optional. `redact` lists words that must not appear in ledger ticket refs; each is replaced by a stand-in
made with HMAC-SHA-256 keyed by `salt`. With words listed the salt is required, at least 32 characters. Copy
the same salt into `machine.json` on every machine so stand-ins match; never commit it. `doctor` reports a
malformed block by path (`ledger.redact`, `ledger.salt`). Keep the same `redact` list, not only the same salt, on every machine: a stand-in depends on the whole list. A file with a `ledger` block and no `accounts` is valid, and routing then uses the implicit Claude account, as if the file were absent.

An account may also have `command`: the executable, or a `.js`/`.mjs`/`.cjs` entry, that `factory-worker`
runs for that account. Without it the runner looks for `copilot` on `PATH`. This is how a machine
points the runner at the copilot it should run.

### factory-worker

`factory-worker run --role <role> --brief <file> [--input <file>]... [--allow <glob>]... [--ticket <ref>] [--base <ref>] [--budget-min <n>] [--tier <tier>] [--loop]`
runs one role on a Copilot account (or a local model, or a Codex account: see above) in its own git worktree, `.factory/worktrees/<run-id>/`, on a new
branch `worker/<run-id>` (so `.factory/worktrees/` and `.factory/runs/` must be git-ignored; `factory install` writes the
lines). A role is read-only (no write permission, its answer saved to `review.md`) when its name is
`review` or starts with `review-`. A role named `investigate` or `investigate-<x>` has no write permission either, may also run the
`workers.shell` commands, and succeeds by answering, with no commit (`report.md`). Every other role is a build role. A review role may run only `git status`, `git log`, `git show`, `git diff`, `git rev-parse` and `git ls-files` (not the `workers.shell` commands). A build role may run any git command except `remote`, `config` and `clean`, plus the `workers.shell` commands; `gh` and a plain `rm` are refused. It is told to push its branch after each medium-sized change, and a `pre-push` hook refuses the `protectedBranches`. A `git` spelling with an option before the subcommand (`git -C . x`) matches no allow rule under the documented first-word rule, so it is refused; this is checked by a run, not settled. The project's own git hooks still run on a worker's `git commit`. It checks everything first and starts nothing when the role resolves to another tool, to nothing,
or the brief is missing (exit 2). The run folder is `.factory/runs/workers/<run-id>/`: `brief.md`,
`events.jsonl`, `stderr.txt`, `usage.json`, `transcript.md`, `logs/`, `review.md` (a finished review), `report.md` (a build's or an
investigation's text after its last tool call, or the last thing an unfinished review said: not a review) and
`run.json`, the record (numbers and labels only), and `details.json` (changed files, commit subjects, refused tool calls, the error message). `run --json` prints the record plus a `details` key holding `details.json`; only `run.json` is a ledger record.

`--input <file>` (up to five) copies a file to the run's `inputs/` folder as `<n>-<name>`, and the start prompt names that folder. Only a
Markdown file directly in this repo's `.factory/runs/reviews/` or `.factory/runs/briefs/`, or a worker run's `report.md` or `review.md`, is
taken. A path with `..`, a link that leads out, a hard link, a file over 256 KB, one that is not UTF-8 text, or one that seems to hold a
secret is refused before anything starts (exit 2).

A build's success comes from git, never from Copilot's exit code: `committed` (a new commit and a clean tree),
`uncommitted` (the tree is dirty; the worktree is left for the session to look at), `no_change` (nothing
committed, for example every tool was refused; for a review or an investigation, no answer), `failed` (a non-zero exit with no
change; for a review or an investigation, any non-zero exit with a clean tree),
`budget_exceeded` (killed at the budget, whole process tree), `setup_failed` (a local run's `workers.local.prepare` step failed before the model started), and for a review or an investigation `reported` (text after its
last tool call, an exit of zero and a clean tree). `committed` and `reported` exit 0; the rest exit 1. Worker commits carry the
identity `factory-worker <factory-worker@localhost>`. A run never pushes or merges; only
`factory-worker push` sends a committed run's commits to a branch, and it refuses a protected branch or a force push. The runner never deletes a
branch except `clean --branch`, and never touches the main working tree.

`factory-worker list` shows every run; `factory-worker clean <run-id> [--branch]` removes the worktree
(and the branch with `--branch`) and keeps the run folder as evidence. `factory-worker show <run-id> [--lines <n>]` prints one run
from its record, details and report, never the raw log. `show`, `list` and `report` find the main checkout's runs from a linked
worktree; `clean` removes only a run of its own root.

## Tracker

```json
{ "kind": "none" }
```

`none`: local tickets only.

```json
{
  "kind": "ado",
  "org": "<org>",
  "project": "<project>",
  "area": "<area path>",
  "iteration": "<iteration path>",
  "assignee": "<email>",
  "workItemType": "Product Backlog Item",
  "fenceTag": "<tag>",
  "onePerModule": true,
  "cardUrl": "https://dev.azure.com/{org}/{project}/_workitems/edit/{id}",
  "prUrl": "https://dev.azure.com/{org}/{project}/_git/{repo}/pullrequest/{id}",
  "repo": "<repo name>"
}
```

`ado`: the CLI renders card text and links; the agent posts through its own tool, and only to cards
carrying `fenceTag` when one is set. The CLI never calls a tracker.

`cardUrl` may name `{id}`, `{org}`, `{project}` and `{repo}`. Write the tracker values raw
(`"org": "my org"`), never percent-encoded: the URL encodes them. A placeholder whose field is unset
gives no link, and `factory evidence link` warns `CARD_URL_FIELD_UNSET`.

## Gates

A gate is one step of the ladder: the method is in `verify.md`. Settled with the owner:
the ladder stops at the first red layer; a gate is owed by path **or** by a ticket's risk tag; an agent
never skips a gate on its own (a person allows a skip, which is recorded and shown to the reviewer);
an agent gate's report starts with `PASS`, `FINDINGS <n>` or `FAIL`.

```json
{
  "id": "unit",
  "kind": "command",
  "layer": "test",
  "run": "npm test",
  "counts": "node-test",
  "when": { "paths": ["src/**", "lib/**"] },
  "heavy": false
}
```

| Field | Kinds | Meaning |
|---|---|---|
| `id` | all | Unique, kebab-case. Records and `--gate` use it |
| `kind` | all | `command` (the CLI runs it), `agent` (a skill runs it, the CLI records its report), `human` (a person signs it) |
| `layer` | all | `static`, `test`, `runtime`, `review` or `human`. The ladder runs in this order and stops on a red layer |
| `run` | command | The command line, run from the repo root. It may name a placeholder, `{name}` declared in `args`, filled per change with `--arg name=<value>` (see *A value per change*) |
| `args` | command | Optional: `{ "<name>": {} }` or `{ "<name>": { "pattern": "<regex>" } }`, one entry per placeholder in `run`; only a declared name is a placeholder. A value is always limited to safe characters, and a pattern can only narrow them |
| `counts` | command | Parser for the output: `vitest`, `jest`, `node-test`, `eslint`, `tsc`, `playwright`, `svelte-check` (files, errors, warnings, filesWithProblems; reads the machine and the human format), or `{ "regex": "...(?<passed>\\d+)..." }` |
| `skill` | agent | What runs it: `factory review` (the pack's findings-only review), `factory evidence` (stages the scenarios and shots), a pack method role (`security`, `observability` or `performance`, see *A security gate*, *An observability gate* and *A performance gate*; the only method roles that check one built change and write a verdict, so doctor refuses the others), or a name from `skills`; doctor accepts each |
| `note` | human | One line telling the person what to do |
| `when` | all | When the gate is owed. Absent: always. `{ "paths": [globs] }` owed if the diff touches any; `{ "ticketTypes": [...] }` owed if a closed ticket has that type; `{ "risks": [...] }` owed if a closed ticket's `risk` names one. Several keys: any one is enough |
| `allowEmpty` | command | `true`: a run that exits 0 with counts showing no passing test (none ran, or all skipped) may pass. Absent or `false`: such a run fails with `GATE_RAN_NO_TESTS` and says nothing ran. Only a gate with a readable `counts` is checked; set it for an affected-only run that can rightly select no test. Written in the config, never decided at run time |
| `heavy` | command | `true`: needs `--yes`, counts against `limits.heavyAtOnce` |
| `manual` | all | `true`: never owed by `when`; runs only when named with `--gate` (a mutation run, say) |
| `stage` | human, agent | When the proof is owed: `merge` (the default: before the pull request merges), or after it, `deploy`, `release` or `in-use`. A later-stage gate is never part of the ladder before the merge; `when` still decides whether a change owes it. Its record names an environment and the deployed commit (`--env`, `--commit`). A `command` gate is always `merge`: the CLI never runs anything against an environment. Any later stage needs `environments` |

### A value per change

Some checks are owed for one value per change: an invariant check over the run the change
produced, a test over the fixture it added. A command gate names it in `run` as `{name}` (a
letter, then letters, digits or `_`) and declares the name in `args`; the agent or person gives the
value on each run:

```json
{
  "id": "run-invariants",
  "kind": "command",
  "layer": "runtime",
  "run": "node scripts/check-run.mjs {runId}",
  "args": { "runId": { "pattern": "[0-9a-f]{8}" } },
  "manual": true
}
```

`factory verify --gate run-invariants --arg runId=1a2b3c4d`. `--arg` repeats, one per placeholder.

- `{name}` is a placeholder only when `args` declares `name` (`{ "runId": {} }` with no pattern is
  enough). A gate with no `args` has none, so braces a command already uses (`HEAD@{u}`, jq's
  `{name}`, awk's `{print}`) run as written; a shell's `${NAME}` is never a placeholder. Each name in
  `args` must appear in `run`.
- `factory verify --gate <id>` with a value missing is refused, exit 2, and nothing runs. A plain
  `factory verify` that owes such a gate leaves it owed (`ARG_NEEDED`, exit 1, so `pr body` still
  refuses until it runs with its value) and counts it as a red layer: the other gates in its layer
  run, later layers do not.
- `--arg` naming a placeholder no gate declares is refused, exit 2, by `verify`, `verify status`
  and `pr body`, so a typo never passes silently.
- **The value goes into a command line the shell runs, so it is checked first.** Every value must
  be letters, digits and `. _ + -`, with at least one letter or digit, and `/` only inside it (not
  first or last); it may not start with `-` (an option), may not hold `..` (a path out of the repo)
  or `:` (a drive such as `C:` or a scheme such as `file:`), and holds no space, quote,
  backslash, newline, `@` or anything else a shell reads (`; & | < > $ % ^ ( ) { } [ ] * ? ! ~ # = ,`
  or a backtick). Values are restricted to these safe characters, so no quoting is needed in `run`.
  A declared `pattern` must match the whole value as well (it is anchored for you): a pattern can
  only narrow the safe characters, never widen them.
- The record keeps the value (`args`) beside the command as written. `verify status` and
  `pr body`'s *Verified* show it beside the gate.
- A record made with one value never counts for another: `verify status --arg runId=<value>` and
  `pr body --arg runId=<value>` show the gate as owed (`GATE_OWED`) when its record was made with a
  different value, or with none (made before the run had the placeholder), and say which. Without
  `--arg`, they accept the recorded value and show it. A skip a person allowed counts for any value.
- Placeholders are for command gates only; an agent gate takes its report file instead.

### A red-run gate

A project that builds test-first can ask for the proof as a gate. `factory verify red` finds the tests
the change adds, runs each changed test file on the parent commit, and says which new tests failed there:

```json
{ "id": "red-run", "kind": "command", "layer": "test", "run": "factory verify red", "when": { "paths": ["test/**"] } }
```

- The parent is `--parent <ref>` when given. On the base branch itself it is `HEAD` (the working tree holds the
  change). On any other branch it is the merge base with `baseBranch` (then `origin/<baseBranch>`, then the shared
  base resolver), whether the work is committed, uncommitted or both, so a stray untracked file cannot hide committed
  tests. With no base to compare with the command exits 2; it never falls back to HEAD.
- Tests come from the runner's own structured output, never from scanning source: a reporter in this pack for
  `node-test`, and the runner's own JSON report for `vitest` (with `--includeTaskLocation`; only the file asked for counts, since its file argument is a filter) and `jest` (with `--testLocationInResults --runTestsByPath`). A changed file under the globs that the runner does not list as a test file (a helper) is copied to the parent, never listed. A vitest or jest hook failure the output tells apart from a test's own is `red-load`, and a red in a file with a hook it cannot tell apart is `red-unproven`; a changed file named like a test that the runner does not list is named in a note as treated as a helper. Each changed test file runs once in the working tree; a test is **new**
  when its line falls in an added hunk (`git diff -U0`, renames followed) and its full name (and occurrence, for a
  repeated name: `DUPLICATE_TEST_NAME`) is not in the listing of the parent's own copy of the file. Skipped and todo
  tests are not listed.
- A changed test file that does not load in the working tree is `RED_FILE_BROKEN` (an error, exit 1): write the
  stub export first so the file loads, then the red test. Exit 2 is only for a misconfigured runner.
- Each file then runs once, with no name filter, in a temporary `git worktree` of the parent (always removed,
  also on SIGINT or SIGTERM; a crashed run's folder is swept at the next start when its owner is gone and it is over
  2 minutes old, or over 24 hours old). Only test code under `globs` is copied there: the modules under test are the
  change, so they stay at the parent. The tree you work in is never switched.
- Per test: **red** (it failed on the parent with its own failure, `testCodeFailure`), **red-unproven** (it failed there, but its file declares a hook whose failure the runner's output cannot tell from a test's own: jest `beforeAll`, `beforeEach` or `afterEach`, vitest `beforeEach` or `afterEach`, read from the text of the file, of the changed helpers the run copies, and of the setup files the runner's config names, and an aliased import of the hook counts; a hook a helper that was not changed registers, or one a config builds by code, is not seen; reported and counted apart, never proof; `RED_UNPROVEN`, an error under `tests.strict`), **red-load** (its file did not
  load there, or a hook or its parent failed, `cancelledByParent`, `hookFailed`: reported and counted apart, never
  proof; `RED_BY_LOAD`, an error under `tests.strict`; set `tests.runner` or `tests.args` if the file should load),
  **guard** (it passed, and its own title holds `tests.guard`, or `--guard "<full name>"` names it, a describe's
  names joined with ` > `), **gap** (it passed and is no declared guard: `PASSES_WITHOUT_CHANGE`, exit 1) or
  **not-run** (`TEST_NOT_RUN`, exit 1).
- `--saved <file>` replaces the replay with the builder's saved red output: a test whose full name is on a line that
  starts with `not ok`, `✖`, `×` or `FAIL` is **claimed**, never red (`RED_CLAIMED`). The record keeps the file's sha256.
- With no new test the command warns `NO_NEW_TESTS` and exits 0, with `noNewTests` in the record: the gate passes
  with nothing proven, so a reviewer reads that line.
- What the rule misses, by design: a test edited in place is not replayed (its name is already on the parent); a
  renamed test is new, and passes on the parent, so it shows as a gap; a test moved between files is the same;
  a new case of a data-driven test (a loop that builds tests, a table) is one listed name that already exists.
- The per-test record is `.factory/runs/red-tests/<commit>.json` (with `clean`, false when the change was
  uncommitted); the gate's own record is the usual one.

### A gate owed after the merge

```json
{
  "environments": ["staging", "prod"],
  "stages": { "deploy": { "decides": "the on-call engineer" }, "release": { "decides": "the release owner" } },
  "gates": [
    { "id": "smoke", "kind": "agent", "layer": "runtime", "skill": "factory review", "stage": "deploy" },
    { "id": "go-live", "kind": "human", "layer": "human", "stage": "release", "note": "The release owner says go." }
  ]
}
```

`verify --plan`, `verify status` and `pr body` list `smoke` and `go-live` as owed after the merge,
each with who decides its stage; nothing before the merge waits on them. After a deploy, a person signs with `factory verify sign
go-live --env prod --commit <deployed sha>`, and the agent records its read-only checks with
`factory verify record smoke --report <file> --env staging --commit <deployed sha>` (`verify.md`).

### A security gate

The review checks a change that crosses a trust boundary on its own Security axis
([review.md](review.md)). A project that wants that check recorded as a gate of its own adds one run by
the **security** role, owed by the risk tag and by the paths its security facts list under
`## Trust boundaries`:

```json
{
  "id": "security",
  "kind": "agent",
  "layer": "review",
  "skill": "security",
  "when": { "risks": ["security"], "paths": ["src/routes/**", "src/uploads/**"] }
}
```

- `skill: "security"` is the role: it runs the pack's method on the change
  ([security.md](security.md#on-a-change-already-built-the-review-and-the-gate)), or the project's own
  skill when `skills.security` overrides the role. Doctor accepts it either way.
- Keep `when.paths` the same globs as the facts' `## Trust boundaries`; a boundary added to one and not
  the other is a change that is not checked.
- A gate owed by the `security` risk also tells doctor the project uses the role, so it asks for
  `.factory/facts/security.md` ([facts.md](facts.md)).

### A migration gate

A change that adds a migration owes a person's word that each database has it before the code
reaches that database ([release.md](release.md#migrations)). The project declares its migration folder
once, as the gate's `when.paths`, and signs the gate once per deploy environment:

```json
{
  "gates": [
    {
      "id": "migration-applied", "kind": "human", "layer": "human", "stage": "deploy",
      "note": "Sign once the change's migrations are applied to this environment, before its code deploys.",
      "when": { "paths": ["<migration folder>/**"] }
    }
  ]
}
```

The gate needs `environments` (a gate with a stage after the merge does): add the deploy environments to
your own `environments`; do not replace them. A project with no migration folder lists its schema file in
`when.paths` instead (or beside the folder).

A record is kept per gate, environment and commit, so `factory verify sign migration-applied --env test
--commit <sha>` and the same with `--env prod` are two records. `factory verify status` shows which are
recorded; compare with `environments`, because it lists only the environments it has records for. Keep `when.paths` the same folder as the one `## Order` names in the release
facts. The gate holds a person's statement, never a check: the CLI cannot see a database. The test
database is a step of the release plan, signed by no one: it gets its migration before the merge, so it is
not a deploy environment here.

### An observability gate

The review checks a change a person on call must see on its own Observability axis
([review.md](review.md)). A project that wants that check recorded as a gate of its own adds one run by
the **observability** role, owed by the risk tag and by the paths its observability facts list under
`## Signals` (and the files their `## Event contracts` and `## Alerts` name):

```json
{
  "id": "observability",
  "kind": "agent",
  "layer": "review",
  "skill": "observability",
  "when": { "risks": ["observability"], "paths": ["src/jobs/**", "src/alerts/**"] }
}
```

- `skill: "observability"` is the role: it runs the pack's method on the change
  ([observability.md](observability.md#on-a-change-already-built-the-review-and-the-gate)), or the
  project's own skill when `skills.observability` overrides the role. Doctor accepts it either way.
- Keep `when.paths` the same globs as the facts' `## Signals` paths and the files their
  `## Event contracts` and `## Alerts` name; a path added to one and not the other is a change that
  is not checked.
- A gate owed by the `observability` risk also tells doctor the project uses the role, so it asks for
  `.factory/facts/observability.md` ([facts.md](facts.md)).

### A performance gate

The review checks a change on a hot path on its own Performance axis ([review.md](review.md)). A
project that wants that check recorded as a gate of its own adds one run by the **performance** role,
owed by the risk tag and by the paths its performance facts list under `## Hot paths`:

```json
{
  "id": "performance",
  "kind": "agent",
  "layer": "review",
  "skill": "performance",
  "when": { "risks": ["performance"], "paths": ["src/search/**", "src/reports/**"] }
}
```

- `skill: "performance"` is the role: it runs the pack's method on the change
  ([performance.md](performance.md#on-a-change-already-built-the-review-and-the-gate)), or the
  project's own skill when `skills.performance` overrides the role. Doctor accepts it either way.
- It reads the measures the change's tickets record against the facts' `## Budgets`, and asks for
  one that is missing; it runs no benchmark and no load test.
- Keep `when.paths` the same globs as the facts' `## Hot paths`; a hot path added to one and not the
  other is a change that is not checked.
- A gate owed by the `performance` risk also tells doctor the project uses the role, so it asks for
  `.factory/facts/performance.md` ([facts.md](facts.md)).

## Ticket and map frontmatter: tracker field names

The ticket field for linked tracker items is `cards: []`, and the map's is `card: null`
(tracker-neutral). Pull requests are `pr: []` on tickets.
