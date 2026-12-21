# Facts files: the project's half of a method role

Not a procedure; it has no loop step. Read by [roles.md](roles.md) and by each method that reads facts.

A **method role** is one whose method the pack owns while the project supplies what only it knows:
`debug`, `tdd`, `release`, `incident`, `hunt`, `evidence`, `security`, `observability`, `performance` and `browser`. The project writes those facts once, in
`.factory/facts/<role>.md`, and the method reads them each time it runs. The file holds facts, never
method: how to debug is the pack's; *which layer fails first here, and what an agent must not run*
is the project's.

## Writing one

`factory new facts <role>` writes the file with the role's headings, each with a one-line comment
saying what goes there. Fill what you know and delete the headings you have nothing for.
`factory check` (without `--space`) validates every `.md` file in `.factory/facts/`; `factory doctor`'s
`facts` check shows each method role's file as found, missing or empty.

## The headings

Every method role shares these (the order is the starter's, not a rule):

| Heading | Holds |
|---|---|
| `## Layers` | the layers a fault can sit in, top to bottom, and how to tell which one it is |
| `## Commands` | the exact commands: one test, one file, the whole suite, types, lint. **Required** |
| `## Traps` | what has fooled people here before: a success status on failure, a time zone, a stale cache |
| `## Person only` | what an agent never runs or changes: deploys, migrations, data fixes, live jobs, shared databases. **Required** |
| `## Allowed read-only checks` | checks an agent may run against an environment, read-only, and where |
| `## Pointers` | links to the project's own guides; link, never copy their text here |

Some roles add their own, after those:

| Role | Adds |
|---|---|
| `release` | `## Order`, `## Rollback`, `## After deploy` |
| `incident` | `## Where to look`, `## Who to tell` |
| `hunt` | `## Lenses` |
| `evidence` | `## Capture`, `## Tracker fields` |
| `security` | `## Trust boundaries`, `## Assets`, `## Controls`, `## Secrets`, `## Ask first` |
| `observability` | `## Signals`, `## Alerts`, `## Event contracts` |
| `performance` | `## Hot paths`, `## Budgets`, `## Harness` |
| `browser` | `## App`, `## Screens` |

`tdd` adds none: the common six fit. Where tests run and how to run one go under `## Commands`; banned
mocks and the flaky-test policy under `## Traps`; the project's testing guides under `## Pointers`. The
pinned `tdd` copy is the method; its facts are read by `work.md`'s build route before the first test.

`incident`'s two are read by [incident.md](incident.md): `## Where to look` sizes the impact and shows
whether the mitigation holds; `## Who to tell` names who hears about it, and when. A project with
nothing running anywhere yet has no incident facts to write, and doctor does not ask for them.

`hunt`'s `## Lenses` is read by [hunt.md](hunt.md): each line is one more lens, hunted after the pack's
four over the whole target. A hunt's throwaway worktree goes where `## Commands` or
`## Allowed read-only checks` says, else in a temporary folder outside the repo. A project that has
never hunted has no hunt facts to write, and doctor asks for them only once a hunt report exists.

`evidence`'s `## Capture` and `## Tracker fields` are read by [evidence.md](evidence.md): `## Capture` holds
the project's capture steps in order, the environments where an agent may write to produce a
condition (load sample data, walk a flow), and what the person reviews, replacing the one command in the
config's `evidence.capture`; `## Tracker fields` says which tracker field holds the acceptance criteria,
per work item type. The pack keeps `evidence init`, `evidence check` and the per-scenario coverage rule.
A project that never stages evidence has no evidence facts to write, and doctor does not ask for them.

`release`'s `## Order`, `## Rollback` and `## After deploy` are read by [release.md](release.md): `## Order`
and `## Rollback` shape the pull request's *Release plan* before the merge, and `## After deploy` names
the checks after each deploy. The agent writes the plan for the change from them; `factory pr body`
only places the empty section and copies nothing from the facts. `## Order` also names the migration folder (or the schema file), the tool that applies it, and where the project records which database has which migration ([release.md](release.md#migrations)). A project that deploys nothing yet has
no release facts to write, and doctor does not ask for them.

`security`'s `## Trust boundaries`, `## Assets`, `## Controls`, `## Secrets` and `## Ask first` are read by
[security.md](security.md): `## Trust boundaries` lists, one per line, a path glob and who writes the
values that cross there, and [work.md](work.md) routes a change touching one of those paths to the
security role before tdd; `## Assets` and `## Controls` feed the threat model and the checks on the
change; `## Secrets` says where secrets come from and how the staged diff is grepped; `## Ask first`
lists the changes an agent states and waits on. The review's security axis, a security gate, the hunt's
security lens and `/factory security` read the same file ([security.md](security.md), [hunt.md](hunt.md)). The static checks the agent may run (the dependency
audit, the secret grep, the analyzer) go under `## Commands`; any scan against a running environment
is the person's, under `## Person only`. A project that never tags a ticket `risk: [security]` and has no
gate whose `when.risks` names `security` has no security facts to write, and doctor does not ask for
them; a security gate asks for them as a tagged ticket does.

`observability`'s `## Signals`, `## Alerts` and `## Event contracts` are read by
[observability.md](observability.md): `## Signals` says where each kind of signal lives here (the
logger, the typed events, the tracing setup) and lists the paths whose changes owe telemetry, each
path glob on its own line, then what it owes, never mixed into a line about where a signal lives, and [work.md](work.md) routes a change touching one of those paths, or a
file the other two name, to the observability role before tdd; `## Event contracts` says where typed
event names and their fields are registered and where the rules, dashboards and queries that read them
live, searched before any rename; `## Alerts` says where alerts are declared in code, what each must
carry (an owner, a meaning, a first check), and what only a person changes in a console. The commands
that run the tests capturing the telemetry go under `## Commands`; a live console and a live run of a
path a person owns go under `## Person only`. The review's observability axis, an observability gate,
the hunt's unseen-failure lens and `/factory observe` read the same file ([observability.md](observability.md),
[hunt.md](hunt.md)). A project that never tags a ticket
`risk: [observability]` and has no gate whose `when.risks` names `observability` has no observability
facts to write, and doctor does not ask for them; an observability gate asks for them as a tagged
ticket does.

`performance`'s `## Hot paths`, `## Budgets` and `## Harness` are read by
[performance.md](performance.md): `## Hot paths` lists the paths whose changes owe a measure, each
path glob on its own line, then what is measured there, and [work.md](work.md) routes a change touching
one of them to the performance role before tdd; `## Budgets` says what fast enough is on each (the
measure, its limit, the data size it holds at), so the agent asks the person only where it is silent;
`## Harness` says how a measure is taken here: the single-process benchmark and query-plan commands an
agent may run, where (its own machine, a throwaway database), and how the data is seeded to the
budget's size. The commands that run the tests, the work-done regression tests among them, go under
`## Commands`; any load test against a shared environment, and any timing of an irreversible write, go
under `## Person only`. The review's performance axis, a performance gate, the hunt's slow-path lens and
`/factory perf` read the same file ([performance.md](performance.md), [hunt.md](hunt.md)). A project
that never tags a ticket `risk: [performance]` and has no gate whose `when.risks` names `performance`
has no performance facts to write, and doctor does not ask for them; a performance gate asks for them
as a tagged ticket does.

`browser`'s `## App` and `## Screens` are read by [browser.md](browser.md): `## App` says how to start
the app and the port it answers on (required: agents check it is free before a start, and stop only the process they started, see [work.md step 3c](work.md#processes)), how to tell the running build is the one under test, the browser
the agent drives (its own, never a person's signed-in one), and the test personas with where their
sign-in comes from, never the secret itself; `## Screens` lists the paths whose changes change a
screen, each path glob on its own line, then the route it renders at, the personas who see it, the
widths it is checked at and whether it has light and dark themes, and [work.md](work.md) routes a
change touching one of them to the browser role once tdd has built it. The commands that start the
app and seed its test data go under `## Commands`, which also holds the end-to-end server command, the routes to warm and the production build and start commands, and the read-only schema-diff command for the test database ([browser.md step 6](browser.md#e2e)); every irreversible action in the UI (a submit
that moves money, a delete, a send, a purchase) is the person's, under `## Person only`. A project
that never tags a ticket `risk: [ui]` and has no gate whose `when.risks` names `ui` has no browser
facts to write, and doctor does not ask for them until it stages evidence and an evidence folder holds
an image or a video, which evidence.md shoots through the browser role; a folder of logs alone does
not ask, since evidence may be a log or a test.

`## Person only` is required because the factory never deploys, migrates or repairs data, and
never runs anything that changes an environment: a person does. This is where a project says what
that means here.

## Pointing at another role's facts

When a section would repeat another role's, for example `incident`'s `## Commands` holding the same
commands as `debug`'s, write one line in its place:

```markdown
## Commands

- see [debug facts](debug.md#commands)
```

- **The form.** A section whose whole content is one line holding one Markdown link to a `.md` file
  by a relative path is a pointer, whatever the words around the link (`see`, `see:`, none), its list
  marker, a link title, or `<…>` around the destination. So a broken pointer never passes as plain
  content. A line with two links is ordinary content, and so is any link under `## Pointers`.
- **The target** is written `<role>.md#<heading-slug>`: another method role's facts file, by its bare
  name, in `.factory/facts/` itself. Any path is refused, `./debug.md#commands` and
  `../../README.md#testing` alike; so is a file that is not a method role's (`notes.md`), the role's
  own file, and a target with no `#<heading-slug>`. A guide outside belongs under `## Pointers`, with
  the facts written here.
- **The slug** is the heading lower-cased, punctuation other than `-` and `_` dropped, each space a
  `-`: `## Person only` is `#person-only`, `## Allowed read-only checks` is `#allowed-read-only-checks`.
- **It resolves** when the file exists, has a `##` heading with that slug, and that section holds facts.
  Otherwise `factory check` says `FACTS_POINTER`, under whichever heading the pointer sits. Doctor shows
  the file as empty only when the broken pointer is under `## Commands` or `## Person only`, the two
  sections it counts.
- **One hop only.** A pointer to a section that is itself a pointer is refused, so a chain or a cycle
  never resolves.
- **A method that reads a facts file follows such a pointer:** it reads the section the link names, in
  the other role's file, as this section's facts, and reads nothing else of that file for it.

## What check and doctor say

| Code | Level | When |
|---|---|---|
| `FACTS_UNKNOWN_ROLE` | error | a file in `.factory/facts/` whose name is not a method role |
| `FACTS_HEADING` | error | a `##` heading the role does not have |
| `FACTS_DUPLICATE` | error | a `##` heading that appears twice |
| `FACTS_REQUIRED` | error | `## Commands` or `## Person only` is missing |
| `FACTS_EMPTY` | warning | one of them is there but empty: comments, blank lines and `###` subheadings are not content |
| `FACTS_POINTER` | error | a section's pointer to another role's facts does not resolve: a path, not a method role's file, its own file, no such file, no heading with that slug, an empty section, or a section that is itself a pointer ([above](#pointing-at-another-roles-facts)) |
| `FACTS_WITH_OVERRIDE` | warning (doctor) | `skills.<role>` replaces the whole role while its facts file exists, so the facts are never read |
| `FACTS_SECOND_METHOD` | warning (doctor) | the `## Capture` of `.factory/facts/evidence.md` names one of the project's own skills (`/<name>`, or its folder under `.claude/skills/` or `.github/skills/`), outside comments and fences, as the way to do the work: a second source of method. Move the skill's steps into the facts' headings, or map `skills.evidence` to it |
| `FACTS_MISSING` | warning (doctor) | a role whose method reads facts has neither a facts file nor an override in `skills`: `debug` ([debug.md](debug.md)), `tdd` ([work.md](work.md) step 3), `incident` ([incident.md](incident.md)), `hunt` ([hunt.md](hunt.md)), `evidence` ([evidence.md](evidence.md)), `release` ([release.md](release.md)), `security` ([security.md](security.md)), `observability` ([observability.md](observability.md)), `performance` ([performance.md](performance.md)) and `browser` ([browser.md](browser.md)). For `incident`, only once the project runs somewhere: a declared `environments` list, a gate with a stage after `merge`, or a ticket of type `incident`. For `hunt`, only once a hunt report exists (`<space>/hunts/`). For `evidence`, only once the project stages evidence: a scenario list in a folder under the evidence root, a gate whose `skill` is `factory evidence`, or an `evidence.capture` command. For `release`, only once the config has a gate with a stage after `merge` or an `environments` list. For `security`, only once a ticket is tagged `risk: [security]` or the config has a security gate, one whose `when.risks` names `security`. For `observability`, only once a ticket is tagged `risk: [observability]` or a gate's `when.risks` names `observability`. For `performance`, only once a ticket is tagged `risk: [performance]` or a gate's `when.risks` names `performance`. For `browser`, only once a ticket is tagged `risk: [ui]`, a gate's `when.risks` names `ui`, or the project stages evidence and an evidence folder holds an image or a video |

A missing facts file is a finding only for a role whose method reads facts; each method's own ticket
turns its warning on. The method also says in its reply when the file is missing.

## Rules

- One home per fact. A rule that every session needs stays in `AGENTS.md`; a facts file links to it
  under *Pointers* rather than repeating it.
- Write facts, not steps. "The health route answers 200 while the queue is stalled; read the queue
  depth" is a fact. "First reproduce the bug" is method, and belongs to the pack.
- A `### ` subheading inside a section is fine; only `## ` headings are fixed, and a `## ` line inside a
  fenced code block is not a heading.
