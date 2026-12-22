# /factory work [<ref>]

**Loop steps:** Align, Build, Prove, Learn.

Work one ticket to its *Done when*. `<ref>` is a ticket like `billing 05`; without it, pick one.

## 1. Pick

- With a ref: use it. If `factory ready --explain` says it is not ready, tell the person why and ask
  whether to go ahead anyway.
- Without: when `factory queue` has items, take `factory queue next` first (it names a ticket the person agreed to). Otherwise run `factory ready --json`. One ticket: take it. Several: take the lowest number in the
  space the person is working in, and say which you took. None: run `factory waiting` and report what
  the work is waiting on. Stop.

Then claim it, before the grill, so a second session does not start the same ticket while you talk:
`factory status "<ref>" in-progress` (it takes this worktree's claim itself; see
[conventions.md](conventions.md) section 4). If it refuses because another worktree holds the ticket,
tell the person, and do not `factory claim "<ref>" --take` it without their word. In a 3b batch, skip this; the orchestrator does it.

## 1b. Align

A ticket taken from the work queue was agreed when it was grilled ([queue.md](queue.md)): it skips this grill.

Before any code, grill ([grill.md](grill.md)). Read the ADRs for the area first (step 2 says how):
a ticket that contradicts one is put to the person before the summary is written. Take the **short form** for a bug, a chore, or a
ticket whose *Done when* is already filled in: up to three questions, one at a time, then a
two-sentence summary the person agrees to, written at the top of *Why* as `**Agreed:**` (at the top
of the *Outcome* for a `decision` or `grilling` ticket). Take the **full form** when the ticket is a
new feature or changes a design. Say which form you took. Nothing is built before the yes. When the person has said "no questions this round", there is no one to say it: take the calls that are yours to take as step 2.3 says ("Calls made for an absent owner"), and go on.

## 2. Start

1. Read the ticket, the map's decisions, and every ticket and item it is blocked by or related to.
   Then read the ADRs (config `adr.dir`, default `docs/adr`) and the `GLOSSARY.md` entries for the
   area the ticket touches, and use the glossary's words. **If the ticket, or the way you would build
   it, contradicts an accepted ADR, stop and ask the person.** Never override one; the answer is
   either a change to the ticket or a new ADR that supersedes the old one
   ([conventions.md](conventions.md) section 10).
2. For a `decision` or `grilling` ticket, the work is answering its questions, with the **grill**
   role ([roles.md](roles.md)): ask the person the ones that are theirs, one at a time; take the
   ones that are yours as the architect and write the reason.
   Record each with `factory mark "<ref>#qN" answered --by <who> --text "…"`. A decision that is hard
   to reverse, would surprise a later reader, and had a real alternative is also an ADR, written now
   with `factory new adr --title "…"` and linked from where you record the answer.
3. **Deciding provisionally.** A question of a `decision` or `grilling` ticket may wait on someone
   who answers only in batches (a client, a business analyst: a set of questions days later, not one
   now). Then you may take the decision that rests on it instead of stopping, but only when all of
   these hold:
   - A person has said so: the person you work with told you this question (or this person) waits
     for a batch, or the ticket records it, `waiting_on` set to someone they have said answers in
     batches. You never judge on your own that someone is slow to reach; when it is not said, ask.
   - The decision is yours as the architect and only *rests on* their answer (a fact, a limit, a
     preference that shapes the design). A decision that is *theirs* (what the business wants, money,
     scope, a priority, a risk they accept) is asked and left open; never make it provisional on
     their behalf unless they told you to.
   - The question is still asked: it stays an open Q, written so they can answer it without you, and
     goes in their next batch (`factory waiting --who <who> --questionnaire`).
   - Undoing it is cheap if they answer otherwise, and you would decide it the same way today.

   Write the D with its reason, then `factory mark "<ref>#dN" provisional --on q3` (or `--on "<ref>#q3"`
   for a Q elsewhere). Work that can go on against it is blocked by the D, not the Q. Name each
   provisional decision in your reply, with whose answer it waits on. When the answer comes,
   `factory check` warns `PROVISIONAL_STALE` on each D that hangs on it: if the answer agrees,
   `factory mark "<ref>#dN" confirmed`; if not, supersede the D with a new one and tell the person
   what changes in the work built on it. Never confirm one the answer contradicts.

   **Calls made for an absent owner** apply to any ticket type, a build included (steps 1b and 3 point
   here). The person's own words, "no questions this round" or the like, are the only consent: you never
   infer it from silence, from an unattended run, or from a person being slow to answer. With those
   words, a product call that is theirs may be taken by you, but only when undoing it is cheap. A call
   that is not cheap to undo (data, money, a schema, anything published) still stops and waits. Each
   call you take is a provisional D on a Q you write too, never free text in an Outcome:
   1. `factory new item "<ref>" q --title "<what you assumed>" --waiting-on owner` (the Q goes under
      *Open questions (owner)*, which is where `factory waiting` reads its owner);
   2. `factory new item "<ref>" d --title "<the call>"`, with the reason under it;
   3. `factory mark "<ref>#dN" provisional --on qN --text "made for the absent owner"`.

   `factory waiting --who owner --questionnaire` then lists every call under its question as `Taken for
   now:`, with the `data.calls` refs in `--json`, even after the ticket is done. When the owner answers,
   read the answer, then `factory mark "<ref>#dN" confirmed` or supersede the D. `factory check` warns
   `FREE_TEXT_CALL` on a "(owner to confirm)" left in prose.

   **The end-of-run report** lists each call taken for an absent owner, one line each: `<ref> D<n>`, the
   call, and the Q it waits on. Read it from `factory waiting --who owner --questionnaire`; it names
   nothing the command does not list.

## 2b. Route by ticket type

The ticket's `type` says which role does the work ([roles.md](roles.md) has each role's fallback).
A ticket with a list of types (`[decision, build]`) takes its rows in order.

| Type | Role | If no skill resolves |
|---|---|---|
| `build` | **tdd** (with the project's `.factory/facts/tdd.md`); **design** first when a seam changes an interface; **security** first when the change crosses a trust boundary, **observability** first when a person on call must see it, and **performance** first when it touches a hot path (all three below); **browser** after it for a screen change (below) | one failing test, make it pass, refactor; paste its red run, and where the project has a `red-run` gate run `factory verify red` so each new test shows red or a declared guard |
| `bug` | **debug** ([debug.md](debug.md), with the project's `.factory/facts/debug.md`), then **tdd** for the regression test | stop on red, a loop that fails on the bug, name the layer, one hypothesis at a time |
| `spike` | **research** for a question a source answers; **prototype** for one only running code answers | cite sources; or the smallest throwaway, deleted after |
| `grilling` | **grill**; **domain** when a term or a hard choice comes up | one question at a time, each with your answer |
| `decision` | **grill**; **domain** when it passes the ADR tests | the same |
| `task` | none: do the *To do* | n/a |
| `verify` | none: run [verify.md](verify.md) and write what it shows | n/a |
| `incident` | **incident** ([incident.md](incident.md), with the project's `.factory/facts/incident.md`): mitigation first, then the cause through **debug** | stop the damage first, and a person changes the environment; then the cause, the repair as a `task` tagged `risk: [data]`, the review |

**A change that crosses a trust boundary** runs the **security** role ([security.md](security.md), with the
project's `.factory/facts/security.md`) before **tdd**, whatever its type: when the ticket is
tagged `risk: [security]`, or when the change touches a path the facts list under `## Trust boundaries`.
Its threat model comes before any code, and its abuse cases are the first tests tdd writes. A change
that adds a route, an upload, a login path, an outbound call or a dependency the facts do not list
yet: say so, and ask the person whether to tag the ticket `risk: [security]`. If no skill resolves:
write the trust boundaries, the assets and how each could be misused before the first test, and run
no scan against a running environment.

**A change a person on call must be able to see** runs the **observability** role
([observability.md](observability.md), with the project's `.factory/facts/observability.md`) before
**tdd** (after **security** when both apply), whatever its type: when the ticket is tagged
`risk: [observability]`, or when the change touches a path the facts list under `## Signals`, or a
file their `## Event contracts` or `## Alerts` name. Its on-call questions come before any code, and
the tests that read each signal's actual line are written beside the feature's. A change that adds a
job, an outbound call, a retry or an entry point the facts do not list yet: say so, and ask the
person whether to tag the ticket `risk: [observability]`. If no skill resolves: write two to four
on-call questions before the first test, log structured events with stable names through the logger
the code already uses, prove each line in a test, and change nothing in a live console.

**A change on a hot path** runs the **performance** role ([performance.md](performance.md), with the
project's `.factory/facts/performance.md`) before **tdd** (after **security** and **observability**
when they apply), whatever its type: when the ticket is tagged `risk: [performance]`, or when the
change touches a path the facts list under `## Hot paths`.
Its budget and a recorded baseline come before any change, and its regression test, on work done
rather than wall time, is written beside the feature's. For a feature on a hot path, steps 3 to 5 of
performance.md are skipped (there is no slowness to diagnose); once **tdd** has built it, go back to
performance.md step 6 and measure the path against the budget, the baseline being the path before the
feature. A `bug` ticket for slowness goes to **debug** first, whose steps 1 to 4 classify it; debug
then hands it to performance.md for the measure and the fix, so it is not run again here. A change that adds a query in a loop, a read
with no limit, or a new route or job on data that grows, which the facts do not list yet: say so, and
ask the person whether to tag the ticket `risk: [performance]`. If no skill resolves: ask the person
what fast enough is, record a baseline of several runs before the change, change one thing at a time,
assert on the work done, and run no load test.

**A change to a screen** runs the **browser** role ([browser.md](browser.md), with the project's
`.factory/facts/browser.md`) once **tdd** has built it, before the gates of step 4, whatever its type:
when the ticket is tagged `risk: [ui]`, or when the change touches a path the facts list under
`## Screens`. It starts the app as the facts say, confirms the build under test, and looks at each
changed screen in the agent's own browser; a fault it finds goes to **debug** before any fix. A change
that adds or changes a screen, a route or a control the facts do not list yet: say so, and ask the
person whether to tag the ticket `risk: [ui]`. If no skill resolves: ask the person how to start the
app and which browser is yours, never use the person's own, read the console and the requests as well
as the screen, and press nothing irreversible.

**A change to React code**, when the project's config has `react` (its `globs`, and `skip`, a list of
rule ids): when the change touches a path under `react.globs`, the builder reads the pinned
`skills/vercel/react-best-practices/SKILL.md` (in the installed pack, the same path under
`.claude/skills/factory/`) once, at the start of the ticket, before the first test. It opens a file under that
skill's `rules/` only when the change does what the rule covers, never `REFERENCE.md` (it is not copied), and
never a rule id listed in `react.skip`. A rule is applied where the change does what it is about, not to
simple code for no gain. A builder never adds a dependency for a rule unless the ticket says so. Never the
orchestrator, and never a change that touches no path under `react.globs`.

## 3. Do it

- Read the ticket's *Seams* first. If it has none and the ticket changes behaviour, propose them with
  the person (one line each, with the ACs it proves), write them into the ticket, and go on only
  after the yes.
- Build in the smallest steps that each leave the tests passing. Write the test that fails first
  when the ticket changes behaviour: the **tdd** role ([roles.md](roles.md)), with every test
  driving a seam from the ticket and nothing deeper. When doctor shows `tdd` on its pinned copy (not an
  override, not the fallback), read `.factory/facts/tdd.md` before the first test:
  where tests run and how to run one, what must never be mocked, the flaky-test policy, and its
  pointers to the project's testing guides; a section may be a pointer to another role's facts: follow it ([facts.md](facts.md#pointing-at-another-roles-facts)). When it is missing (doctor:
  `FACTS_MISSING`), or its *Commands* is empty, say so in your reply, once, take commands only from what the repo itself declares
  (package scripts, the config's gates, `AGENTS.md`, the README) and name them; never invent one. If the
  repo declares none, ask the person for the command that runs one test. A new seam found while building is added to
  *Seams*, said in your reply, and agreed with the person before its first test. When a seam means changing an interface, use the **design** role
  first. For a `bug` ticket, or a red you did not expect, find the cause with the **debug** role first
  ([debug.md](debug.md)): the cause is written down before the fix.
- Before a run of the end-to-end suite, check the shared test database and warm what the tests call, as [browser.md step 6](browser.md#e2e) says; it also says which failures may be rerun once and how to report them.
- When you approve a screenshot of your work, keep it with `factory evidence shot <ticket> <image file> --note "<what it shows>"`: it copies the image to the project's central build folder and links it in the ticket. Nothing here says when or how often; that is your call.
- **Record the choice** when the machine has a ledger. When you build the ticket yourself, or hand it to a Claude subagent (3b), run `factory ledger delegate "<ref>" --self --reason <label>` (or `--to build/subagent --reason <label>`) as you choose, where the label is one of `too-small`, `needs-judgment`, `bounded-build`, `worker-unavailable`, `budget`, `other`. It writes a label and a ticket ref, nothing else; if it fails, go on.
- Follow the project's `AGENTS.md` for everything about the codebase.
- A decision you take while building is a D item in this ticket (`factory new item "<ref>" d --title "…"`), with the reason under it. If the map should list it, add one linking line under the map's *Decisions so far*; never copy the text ([conventions.md](conventions.md) section 11). In a 3b batch, skip this; the orchestrator does it. Report the map line you would add.
- New questions you cannot answer: `factory new item "<ref>" q --title "…"`, then
  `factory status "<ref>" blocked --waiting-on <who> --note "<date>: <why>"` and stop. Step 2.3
  (deciding provisionally) is for `decision` and `grilling` tickets; a build stops here, **except**
  when the person has said "no questions this round": then take the call as step 2.3 says
  ("Calls made for an absent owner": a Q you write, a D, `factory mark … provisional`) and go on, unless
  it is not cheap to undo. In a 3b batch, skip this; the orchestrator does it. Report the status you want.
- **The ticket outgrows one session** (a second area of the code, an AC that stands alone, a refactor
  that must come first): stop building. Propose the split as a list in the shape of
  [slicing.md](slicing.md), say which part you would keep, and **wait for the person's yes**. On a
  yes, write the new tickets with `factory new ticket …` (blocking each other as the list says) and
  narrow this one's *To do* and *Done when* to its part, noting the change in *Outcome*. A ticket
  that needs the new work done first gets it with `factory status "<ref>" <its status> --blocked-by "<refs>"`; number the new tickets as the command gives them. Never split
  without the yes.
- Work you find that is not this ticket: `factory new ticket …` for it. Do not grow this one.

## 3b. Several build agents at once

An orchestrator that briefs build agents in parallel gives each its own working tree. "Add files by name"
is not enough: two agents still edit the same shared file, and one agent's commit then carries the other's
half-finished hunks (a commit that does not build on its own, and was pushed). In a batch of more than
one builder, the claim in step 1, the D, Q and status bullets of step 3, and step 5.3 of this file are the orchestrator's, not the builder's.

1. **One worktree each.** Parallel build agents get one worktree each, or run one at a time. The
   orchestrator first claims each ticket in its own checkout (`factory status "<ref>" in-progress`, the
   claim, [board.md](board.md)) and **commits that change before** `git worktree add "<folder>" -b "<branch>" <base>`,
   one at a time (creating them in parallel can fail), so each worktree starts with its ticket claimed.
   This is the one exception to "set the status in the same commit as the work": in a batch the status
   changes belong to the orchestrator, and the builder's commits carry no status. Put the folder and
   branch in the brief. If the project's facts say dependencies are installed per checkout, the builder
   installs them in its worktree first. Right after `git worktree add`, the orchestrator puts the worktree on the
   cleanup list: `factory cleanup add worktree "<folder>" --owner "<ref>"`.
2. **Shared files are written only by the orchestrator.** A space's map, a tracker, the changelog and a
   module's context file are touched by every ticket, so a builder does not write them. A builder reports
   the status it wants and the lines it would add; the orchestrator sets the status
   (`factory status`) and runs `map --write` once per batch, after the merges.
3. **The brief.** Every builder in a batch gets this block, with `<folder>` and `<branch>` filled in:

   ```text
   Work only in <folder>, on branch <branch>. Never edit any other working tree.
   Do not run `factory status`, `factory claim` or `map --write`.
   Do not edit a map.md, a tracker or the changelog.
   Commit only on your own branch. Push only your own branch; never push to a protected branch, never merge.
   Never delete a branch, local or remote.
   Report the status you want for the ticket and the map lines you would add.
   If the facts say so, install dependencies in <folder> before the first test.
   ```
4. **Merge back one branch at a time.** The orchestrator merges each builder's branch into the working
   branch, reads the diff itself, runs the tests after each merge, and removes the worktree
   (`factory cleanup remove --owner "<ref>"`, once the merge is done and nobody needs to look at the worktree;
   it refuses a worktree with uncommitted or untracked files and keeps the branch). The builders themselves never
   remove a worktree. At the end of the batch `factory cleanup` must show nothing the orchestrator does not mean to
   keep, and `factory cleanup scan` names what nobody listed: remove from it only what this session's agents made,
   and ask the person about the rest, since another session may be using it. It never relies on "add files by name" to keep builders apart.
   When a merge conflicts: `git merge --abort`; the builder rebases its branch in its own worktree onto
   the updated working branch and runs the tests there; then the orchestrator merges with `--ff-only`.
   The orchestrator never hand-resolves a builder's code. Planning keeps two tickets that touch the same
   code file out of one batch.
5. **Check for contention.** `factory check` warns `CONTENDED` when two worktrees both changed the same
   ticket or space map since they diverged: split the work or serialise the two agents before merging.
6. **Every commit builds on its own.** Before a push, find a commit that does not build alone:

   ```text
   git worktree add --detach "<tmp>" <base>
   git -C "<tmp>" rebase --exec "<type-check command>" <base> <branch>
   git worktree remove --force "<tmp>"
   ```

   The rebase stops at the first commit whose check fails. Dependencies must be installed in `<tmp>`
   first, as the facts say. Use the project's type-check command from its facts or gates.
7. **A review's findings.** Who fixes them, where the report is written, and when a fix is reviewed
   again are in section 4 (When a review comes back). The orchestrator gives the fix agent the report's
   file, never the findings pasted in.
8. **A follow-up never resumes a finished worker.** A follow-up to a finished worker (a merge, one test, one fix)
   goes to a fresh agent with a short brief that names the branch and the change, or the orchestrator does it
   itself when it is a few tool calls. A worker is resumed only while its own ticket is unfinished and its
   context is small (under about 150k). Each turn re-reads the whole context, so a large resumed worker costs
   most of a batch.
9. **Batch size.** A batch is 4 to 6 workers, one ticket each. Tiny tickets are grouped into one worker.
10. **Briefs link a digest, not every lesson.** A brief does not tell a worker to read the whole lessons
    folder or several long docs: every later turn re-reads them. A project keeps one short digest
    (under about 40 lines) of the lessons that cost workers a retry, and the brief links that file. Start it from
    `templates/lessons-digest.md`.
11. **Do not narrate a running worker.** The main agent never reads a running worker's `events.jsonl` or pane to
    narrate its progress: that puts the worker's output into the main agent's input and pays again for the
    narration. It reads the outcome, the report and the diff when the worker ends, and may read the events after a
    failed run.
12. **Compact between tickets.** An orchestrator's context is re-read on every call, so it passes 250k tokens
    only at a cost. Between tickets in a batch (after one ticket's merge and before the next is briefed), the
    session compacts, or hands the batch on in a short handoff, and then re-reads the batch's state from files
    with `factory where` and the ticket files, not from memory. A project may add the warning hook
    (`factory install --hook context`, or `factory upgrade --hook context`): it prints one line when the context
    is over 250k, and the line means "do this now". It warns and never stops a session.
13. **Chain the fast checks in one call.** A worker runs its fast checks (build, lint, type or vet, and the
    tests for the files it changed) as one command that chains the tools, each keeping its own exit code
    (`a && b && c`), filtered to its summary lines and the first failure's first lines (about 40), in one call, not
    one call per tool. Run the tests for the files you changed; the full suite runs once, in the integration pass or CI. After
    a fix, re-run only what failed, then the chained checks.

<a id="processes"></a>
## 3c. What a build agent's brief says about processes

Every brief for a build or evidence agent carries these lines:

- **Run tests once, to the end.** Never leave a watcher running: use `vitest run`, `jest --watchAll=false`
  or `CI=true npm test`, or the one-shot command in the facts. A test watcher or file watcher never exits,
  and the agent that started it waits on it forever.
- **Chain the fast checks in one call.** Build, lint, vet and the tests for your files go in one command
  (`a && b && c`, each tool's own exit code), filtered to its summary lines, not one call each. Run the tests for the files you changed; the full
  suite runs once, in the integration pass or CI. After a fix, re-run only what failed.
- **Run tests through the queue.** Put every test command in `factory test run -- <command>` (for example `factory test run -- go test ./pkg/...`) and a full suite in `factory test run --heavy -- <command>`. Several workers share one machine, and the queue lets only as many runs go at once as the machine file's `testQueue.slots` allows (default 2); a full suite runs alone. It exits with the command's own code. `factory test queue` shows what runs and what waits.
- **Never leave a process running when you report.** A server you need may be started, in the
  background, on the port `.factory/facts/browser.md` `## App` names, after checking the port is free;
  record its PID when you start it, and stop it before you report.
- **Stop what nobody will look at; list what must stay up.** Stop it before you report. Anything that must
  outlive you (a server, a database container, a folder) goes on the cleanup list as soon as you start it:
  `factory cleanup add <process|container|worktree|folder> <target> --owner "<ticket>"`, and your report names it.
  The orchestrator removes it after the merge (`factory cleanup remove --owner "<ticket>"`). `factory test run`
  removes its own test containers and Go build folder when the command ends; add `--keep` when someone must look
  at the database, and the containers are listed for you.
- **Stop only what you started.** If the port is busy before you start, report it and ask; never kill
  it. A port that fails with `EACCES` on listen is not busy: on Windows it is a range the system reserved,
  which no process holds. Do not look for a process or retry it; see "A port that will not open" below. After the run, check the port is free again, and stop the listener only if it is the PID you
  recorded.
- **Look at `git status` before each commit.** Remove any file you did not mean to create (a stray
  redirect, a log, a screenshot outside its folder).
- **Never finish "waiting on background work".** A report that says a job is still running is not a
  report: stop it. Say it is the person's to stop only for a process the person asked you to keep.

To find and stop what holds a port, and to find what a builder left behind:

```text
Windows (PowerShell):
  Get-NetTCPConnection -LocalPort <port> -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique
  Get-Process -Id <pid>
  Stop-Process -Id <pid>
  taskkill /PID <pid> /T /F            only for the PID you recorded when you started it
  Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*<folder>*' } | Select-Object ProcessId, Name
macOS and Linux:
  lsof -nP -iTCP:<port> -sTCP:LISTEN -t
  kill <pid>                           then kill -9 <pid> only if it still listens
  ss -ltnp 'sport = :<port>'           when lsof is missing
  pgrep -af "<folder>"
```

Check that the `Get-Process` line names the process you started before you stop it. Never match a port
by text (`findstr :<port>` also matches longer ports and client connections, and could end a browser).

**A port that will not open.** `listen EACCES: permission denied 127.0.0.1:<port>` is a refusal, not a
busy port (`EADDRINUSE`, "Port <port> is already in use"). On Windows the usual cause is a range the system
reserved, often after an update or when Hyper-V or WSL is on:

```text
netsh int ipv4 show excludedportrange protocol=tcp      the port is in a listed range: nothing holds it
```

Stopping a process does not free it. Use another port: `factory ports` prints a free port, reserved ranges skipped,
for each port variable the project's config lists (`ports`), one set per worktree, and `factory verify` and
`factory-worker run` already set those variables for what they start. `factory verify` ends a failed gate with
a hint when its output has either error.

After each agent, the orchestrator checks for leftovers: a listener on each port the facts name, and the
process list filtered to the builder's worktree folder (the last line of each list above), and it
stops what it finds by its port or PID. Instructions come first; a serve command that records and stops
processes is built only if they fail in practice.

## 3d. Handing a build or fix to a Copilot worker

**When.** `factory workers --role <r>` resolves `build` or `fix` to a `copilot-cli` account, and the work is a bounded, well-specified build or fix with a runnable acceptance check. Not for a design ticket, a spike, a decision, a grilling, or a fix of a few lines you make directly. Planning, slicing, design calls, the merge, ticket status and `map --write` stay with the session. When a role resolves to `claude-code`, the Claude subagent flow above applies unchanged.

A `factory-worker run` records its own delegation; the choice to build a ticket yourself or hand it to a subagent is recorded in step 3.

**How.**

- Write the brief from `templates/worker-brief.md` to `.factory/runs/briefs/<ticket>.md`. The worker loads no `AGENTS.md` or skill on its own, so the brief names each file to read, by path.
- The acceptance check in the brief is one command that starts with `git` (a subcommand the build role may run, with no option before it) or a name in `workers.shell`, with no pipes or redirects (the worker's shell is PowerShell on Windows and refuses anything else).
- Run `factory-worker run --role build --brief <file> --ticket <ref>` (`--role fix` for a fix, and for a fix round after a review: section 4 step 2's fresh fix agent is itself a `fix` run when that role resolves to Copilot). Add `--tier mixed` or `--tier thinker` for a harder job. Read its outcome.
- `committed` (a build or fix) and `reported` (a review) are the successes (exit 0). `uncommitted`, `no_change` (for a review: no answer was given), `failed` and `budget_exceeded` are not: read the transcript and decide to re-brief, raise the tier, or do it with a Claude subagent.
- `factory-worker show <run-id>` prints a run's outcome, cost, refused calls, commits, files and report, from any folder of the repo. Use it instead of changing directory into the worker's worktree.
- After any run you are done with, accept or reject: `factory-worker clean <run-id>`, with `--branch` once merged or rejected.

**The review.** When `review` resolves to Copilot, brief the reviewer cold with the *For a review* part of the template (a reviewer may run only `git status`, `git log`, `git show`, `git diff`, `git rev-parse` and `git ls-files`, so it cannot run the acceptance check: you run it in the spot-check), and run `factory-worker run --role review --brief <file> --ticket <ref> --base <the branch under review, e.g. worker/<id>>`. The `--base` matters: the reviewer's worktree is made from it, so it must hold the change, not the code before it. Copy `<run>/review.md` to `<main checkout>/.factory/runs/reviews/<space>-<NN>-r<round>.md`, the name section 4 step 1 gives, so the round counts like a Claude review.

**The spot-check** before you accept a worker's change:

1. Read the diff stat.
2. Read the review report.
3. Read the test counts the worker reported.
4. Run the acceptance check yourself.
5. Read every hunk the review flags.
6. Write one line in the ticket's *Outcome* saying it was spot-checked, and by what.

**A full Claude review instead of the spot-check** when any of these holds:

- The ticket has a `risk` tag.
- The diff is over `workers.fullReviewLines` changed lines (default 400).
- The Copilot review found a must-fix twice (a second round).
- The acceptance check fails after the worker said it passed.

A review may also be raised to tier `thinker` on a risk tag or a second must-fix round.

## 3e. Handing builds to a Codex worker, and the queue

**When.** `factory workers --role build` resolves to a `codex-cli` account, and the work is a bounded build with a brief and a ticket (the same limits as 3d). Planning, slicing, the merge, ticket status and the final read of the diff stay with the session.

**How.**

- Write the brief (or let the queue make it from `workers.codex.brief` or the factory's template). It names the ticket, the files to read, the gates, and "do not stop until committed and pushed": nobody answers during the run.
- One build now: `factory-worker run --role build --brief <file> --ticket <ref>`. The runner builds on the account's `worker` tier and judges on the `thinker` tier for up to `workers.codex.rounds` rounds, waiting out the plan's usage limit. A build that is done but not judged: add `--judge-first`; a build to restart with known findings: `--resume <verdict.json>`; a build in a worktree you made: `--worktree <dir> --base <ref>`.
- Many builds: `factory-worker queue add --ticket "<space> NN"` for each, then `factory-worker queue run --all`. It runs **one at a time** unless `workers.codex.concurrency` or `--concurrency` says more: parallel loops use the plan's window fast. Stop it with Ctrl-C; running it again resumes where it was (`queue list` shows an item whose process is gone as `interrupted`).
- Read `queue list`, then `factory-worker show <run-id>` for each item: `done` means the judge passed, `needs-claude` means rounds were used up or the loop stopped (the report names the cause: not signed in, usage limit, a model the plan does not have).
- **The judge passing is not the review.** Read the diff yourself (or with a Claude reviewer, per 3d's spot-check rules) before merging. A person merges.

## 4. Verify

Run `/factory verify`'s procedure ([verify.md](verify.md)). Every AC in *Done when* needs a proof: a
test name, a recorded gate, an evidence scenario, or "not run, because …".

**Retries are capped.** When a gate fails, `factory verify` prints `TRIES_LEFT <ticket> <gate> <n>`
(config `work.maxTries`, default 3, counted per gate since it last passed). Fix the cause and run it
again while `n` is above 0. At `TRIES_LEFT … 0` (also the `TRIES_EXHAUSTED` finding), or when a
review you ran has come back with findings that many times, **stop building**:

1. `factory status "<ref>" blocked --waiting-on owner --note "<date>: <gate> failed <n> times"`;
2. reply with what each try changed and what the failure said, in a few lines, and what you think the
   cause is;
3. do not try again until the person answers. Their answer may raise the limit for this ticket in
   your next run (`work.maxTries` in the config), or change the plan.

After the second review, only a must-fix starts another round; should-fix findings and notes become a follow-up ticket.

**When a review comes back.** For whoever runs the loop, an orchestrator or one agent alone.

1. **Report.** The reviewer writes its report to `<main checkout>/.factory/runs/reviews/<space>-<NN>-r<round>.md` (round counts this ticket's reviews from 1), its only write.
2. **Who fixes.** A fresh fix agent, whose brief names the report file; findings are never pasted. The builder fixes only when its last reported token figure is under about 100k, no finding is must-fix, and every finding is in files it changed.
3. **Every fix is reviewed again.** A re-check reads every hunk of the fix against the last report. It passes only when every finding is closed and every hunk is a finding's fix. A hunk beyond the findings, or a design change, makes it FINDINGS naming them, and a full cold review is owed; its report says `full cold review owed` on the line after the verdict. A re-check's brief names the last report's path, the fix's commit range and this rule, not who fixes.
4. **Ticket records.** Edits to the ticket's status, To-do ticks, the owner's quoted answers, `factory mark … confirmed` marker lines, entries between the `build-shots` markers and the Outcome are read but are not extra hunks. A new or changed D or AC, method text, code and tests always count, and so does an Outcome edit in a `decision` ticket.
5. **Retry cap.** Each review that comes back with findings counts, except a re-check whose only findings are in those records. At the cap, stop as above. A rebuild does not reset the count.
6. **A review that overturns the design ends the round:** rebuild, or cut the scope with the person's yes. Under step 2.3's terms, the cut may be a provisional D, the cut part a new ticket; otherwise the ticket is blocked, waiting on the owner.

## 5. Finish

1. Write the ticket's *Outcome*: what was built (files), each AC with its proof, choices made and why,
   anything found on the way. A choice you made for an absent owner is a D marked provisional (step 2.3), not a sentence here; never write "(owner to confirm)" in prose. Counts are pasted from `factory verify status`, never retyped. Give
   each AC its own bullet whose bold text starts with the AC, e.g. `- **AC1** — …` or
   `- **AC2, in a browser:** …`; `pr body` reads the proof from that bullet's first sentence.
2. Tick the *To do* boxes that are done.
3. Set the status in the same commit as the work. In a 3b batch, skip this; the orchestrator does it. Otherwise:
   - built and verified, not merged, and the ticket has evidence (a scenario the owner must see):
     `factory status "<ref>" needs-verification` and **stop** for the owner's verdict
     ([verify.md](verify.md) records it with `factory accept` or `factory reject`); a plain `status`
     cannot move it on from there;
   - built and verified, not merged, code only: `factory status "<ref>" in-review --note "<date>: on branch <b>"`
     or `--pr <n>` once a pull request exists;
   - a decision ticket with its *Outcome* written: `factory status "<ref>" done --note "<date>: …"`.
4. `factory check` must pass.
5. Commit only if the person asked; say what you would commit otherwise.
6. **Stale branches: ask once.** A branch you made is stale when it is merged into the base branch, or its run
   ended as `escalate` or was superseded. Unless the project's `branches.delete` is `"merged"`, you do not delete
   one. Run `factory-worker clean --stale` and list the branches you created in this work in one message: the
   branch, local or remote, merged or unmerged, the last commit. Ask: "These branches are stale. Delete them
   yourself, or may I?" Never delete before the yes, never ask again per branch, and a yes covers only that
   list. Name an unmerged branch as unmerged in the question. Never touch a branch you did not create or a
   protected branch. A remote branch goes only with `branches.deleteRemote: true`, or a yes that names it.
   After the yes, delete a run's branch with `factory-worker clean <run-id> --branch --approved` (add `--remote`
   for the copy on the remote when the yes named it), and the other branches on the list with git.

## 6. Learn

Skip it, and say so in one line, when the person corrected nothing and nothing failed twice. Otherwise
do this before you end the turn, after the ticket is finished (the *Outcome* is written, the status
set).

1. Call the **retro** role ([roles.md](roles.md)): read the pinned copy as a file and follow it for
   this session. Its input is what went wrong here: each correction the person made, each gate or
   review that failed, each question you had to ask twice. Fallback: three questions. What did I get
   wrong? Did a person correct me? Has that happened before?
2. Each fix is **one of three kinds**. Name the kind, then file it:

   | Kind | When | The ticket is |
   |---|---|---|
   | A gate or a test | a mechanical mistake: a fixed pattern, a banned call, a wrong file location | `factory new ticket <space> --type task --title "Check: …"`; its *To do* names the gate or test |
   | A standards line | a judgement call no script can make | a `task` whose *To do* is one line for the project's standards file (`CODING_STANDARDS.md`), with how to tell it is broken |
   | A procedure edit | a step of a `/factory` procedure sent you the wrong way | a `task` that names the procedure file and the change |

   Never add the fix as a new line of prose in `AGENTS.md` unless no check could ever catch it.
3. Show the person the list, one line each: the kind, the ticket title. File the ones they accept
   with `factory new ticket …` and the criterion with `factory new item "<ref>" ac --title "…"`. The
   role never writes a ticket of its own. Say which fixes you did not file, and why.
