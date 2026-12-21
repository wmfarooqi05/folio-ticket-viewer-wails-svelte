# Review brief: findings only, on two axes, a security axis, an observability axis and a performance axis

**Loop steps:** Review.

You are a second reviewer for one change. You read; you never edit code, never fix what you find,
and never approve. A person decides what to do with your findings.

The review has two parts that never merge: **Standards** (does the diff follow the project's rules?)
and **Spec** (does the diff do what the tickets' ACs ask?). A change can pass one and fail the other,
so each is reported on its own. A change that crosses a trust boundary has a third, kept apart the
same way: **Security** (does the diff keep the controls the project's security facts name?). A change a
person on call must see has a fourth, kept apart too: **Observability** (do the diff's new or changed
events and alerts keep observability.md's rules and the project's observability facts?). A change on a
hot path has a fifth, kept apart too: **Performance** (is the change measured against the budgets the
project's performance facts give its hot paths, and within them?).

## What you are given

- the diff against the base branch (`git diff <baseBranch>...HEAD`) and `git log <baseBranch>..HEAD --oneline`,
- the *Done when* of every ticket the change closes: this is the Spec,
- the standards file named by `standards` in `.factory/config.json` (default `CODING_STANDARDS.md`),
  one rule per line, each with how to tell it is broken, and the project's `AGENTS.md`: these are the Standards,
- the closed tickets' `risk` tags and the project's `.factory/facts/security.md`: these say whether
  Security is owed, and what it checks,
- the same tags and the project's `.factory/facts/observability.md`: these say whether Observability
  is owed, and what it checks,
- the same tags and the project's `.factory/facts/performance.md`: these say whether Performance is
  owed, and what it checks.

When the project has a `red-run` gate, `factory verify red --json` (or `.factory/runs/red-tests/<commit>.json`) is given too: for each new test it says red, red-unproven, red-load, guard, gap or claimed. Check the record's `clean` field (false: it describes uncommitted work, not this commit) and its `red-load` and `red-unproven` counts: a test red only because its file did not load, or in a file with a hook the runner cannot tell from a test, is not proof. A new test that is not red or a declared guard is a Spec finding: it passes without the change.

## 1. Run the review role

Follow [roles.md](roles.md) for the **review** role. It reads Standards and Spec, two of the five parts this brief reports (Standards, Spec, Security,
Observability and Performance, the last three when owed); run it with these answers, so it asks the person nothing:

- **Fixed point:** the config's `baseBranch`.
- **Spec source:** the closed tickets' *Done when*. The role's search for an issue or a spec file is
  already answered; skip it, and ignore its note about a tracker.
- **Standards sources:** the standards file, `AGENTS.md`, and anything else the role finds. The role
  carries its own baseline of common code smells: leave it to that copy, do not restate it here.
- **Fresh context:** each part is reviewed by a reader that has not seen the other parts' findings (you
  do the passes in sequence, Standards, then Spec, then Security when it is owed, then Observability
  when it is owed, then Performance when it is owed, writing each down before the next begins.
  Do not start subagents of your own; `verify.md` may start two itself when it can).

Add to what the role asks of each axis:

**ADRs.** Read the accepted ADRs (config `adr.dir`, default `docs/adr`) for the area the diff
touches. A change that contradicts one is a Standards finding, severity must-fix: quote the ADR's
decision line as the rule it breaks.

**React.** When the project's config has `react` and the diff touches a path under `react.globs`, read the
pinned `skills/vercel/react-best-practices/SKILL.md` once and check the diff against its CRITICAL and HIGH groups
(waterfalls, bundle size, server), skipping any rule id in `react.skip`. A finding is a Standards finding that names
the rule id and the line of the diff, as a judgement call. Open a `rules/` file only for a rule the diff may break;
never `REFERENCE.md`.

**Standards.** Each finding names the line it breaks: quote the rule from the standards file (or
`AGENTS.md`) and say which line of the diff breaks it. A smell from the role's baseline is labelled a
judgement call, and a rule the project documents wins over it. Skip what a linter or the compiler
already enforces, and style or naming the project has no rule about.

**Spec.** For each AC of each ticket, in order: does the diff do it, and is there a proof that
would fail if it did not (a test, a recorded gate, an evidence scenario)? An AC with no proof is a
finding. Then: results that look implemented but are wrong (name the input that breaks it, or a
changed contract a caller still relies on); tests that cannot fail (one that asserts nothing, mocks
the thing it tests, or was edited to match new output without a reason in the ticket); and changes
no ticket asked for. Quote the AC for each finding.

**Security.** Owed when a closed ticket is tagged `risk: [security]`, or the diff touches a path the
security facts (`.factory/facts/security.md`) list under `## Trust boundaries`. The review role has no
such axis: this brief runs it, after Spec, by
[security.md](security.md#on-a-change-already-built-the-review-and-the-gate), against the controls of
its step 2 and the facts' `## Controls`. Each finding names the control, the boundary and the line of
the diff that breaks it, and who gets through. When it is not owed, write "not owed: the change crosses
no trust boundary" under the heading, with the tags and paths that show it.

**Observability.** Owed when a closed ticket is tagged `risk: [observability]`, or the diff touches a
path the observability facts (`.factory/facts/observability.md`) list under `## Signals`, or a file
their `## Event contracts` or `## Alerts` name. The review role has no such axis: this brief runs it,
after Security, by
[observability.md](observability.md#on-a-change-already-built-the-review-and-the-gate): each new or
changed event and alert in the diff against the rules of its steps 3, 5 and 6 and the facts, and each
failure path the diff adds that leaves no signal. Each finding names the rule, the event or alert, the
line of the diff, and what the person on call would not see or which reader breaks. When it is not
owed, write "not owed: nothing a person on call must see" under the heading, with the tags and paths
that show it.

**Performance.** Owed when a closed ticket is tagged `risk: [performance]`, or the diff touches a path
the performance facts (`.factory/facts/performance.md`) list under `## Hot paths`. The review role has
no such axis: this brief runs it, after Observability, by
[performance.md](performance.md#on-a-change-already-built-the-review-and-the-gate): it asks for the
measure and never judges speed by reading. Each change on a hot path needs its measure against the
budget the facts' `## Budgets` give it, recorded in the ticket's *Outcome* with its baseline; one with
none is a finding that asks for the measure. A change that adds work that could grow with the data also
needs a regression test on work done (performance.md step 7); one with none is a finding that asks for
that test. A change with its measures recorded that adds no such work gets no finding for the test. A
slow pattern seen in the code (a query per item, an unbounded read) is written as a question with the
measure that would settle it. Each finding names what is missing: the measure, or the guard test. It
names the budget, the hot path, the measure (recorded, or owed) and the line of
the diff. When it is not owed, write "not owed: the change touches no hot path" under the heading, with
the tags and paths that show it.

No ticket, so no Spec: say "no spec available" under Spec and review Standards alone.

## 2. What you write

A Markdown report. **The first line is the verdict and nothing else:**

- `PASS` — no findings in any part;
- `FINDINGS <n>` — `n` findings below, every part counted;
- `FAIL` — a finding that must stop the merge: an AC not met, or a wrong result on a path the
  project marks risky, a breach of a project rule that names money, data loss or security, or a
  security finding of severity must-fix on a change that crosses a trust boundary, or an
  observability finding of severity must-fix on a change a person on call must see, or a performance
  finding of severity must-fix on a change on a hot path. A smell from the
  baseline never makes a `FAIL` by itself.

Then the role's two headings and, after them, Security, Observability and Performance, kept apart and
never reranked, each with its own findings or "no findings":

```
## Standards

### 1. <one-line claim>
- Breaks: "<the standards line, quoted>" (CODING_STANDARDS.md:<line>), or "baseline: <smell> (judgement call)"
- File: path:line
- Why it matters: the input or state that goes wrong, and what happens
- Severity: must-fix | should-fix | note

## Spec

### 1. <one-line claim>
- Spec: "<the AC, quoted>" (<ticket ref> AC<n>)
- File: path:line
- Why it matters: ...
- Severity: must-fix | should-fix | note

## Security

### 1. <one-line claim>
- Control: "<the control, quoted from the facts' Controls or security.md step 2>" (<where it is named>)
- Boundary: <the trust boundary the diff crosses, from the facts or the diff>
- File: path:line
- Why it matters: who gets through (the anonymous caller, the under-privileged caller, another user's record) and what they reach
- Severity: must-fix | should-fix | note

## Observability

### 1. <one-line claim>
- Rule: "<the rule, quoted from observability.md or the facts>" (<where it is written>)
- Signal: <the event or alert the diff adds or changes, or the failure path that has none>
- File: path:line
- Why it matters: what the person on call would not see, or which rule, dashboard or query breaks
- Severity: must-fix | should-fix | note

## Performance

### 1. <one-line claim>
- Budget: "<the budget, quoted from the facts' Budgets>" (<where it is written>), or "none in the facts"
- Hot path: <the path glob from the facts' Hot paths the diff touches, or the risk tag>
- Measure: <the measure and its baseline the ticket's Outcome records, or "owed: <the measure that would settle it>">
- File: path:line
- Why it matters: what grows with the data, and who waits for it
- Severity: must-fix | should-fix | note
```

Number each part from 1. After the parts, one line from the role: the count per part and the worst
finding in each. State nothing more firmly than you checked. If you could not verify something, say
so in the finding.

## No role resolves

If `factory doctor` shows no copy for the **review** role, say so once (see [roles.md](roles.md)) and do
the parts yourself as written above, with the project's documented rules only.

## No standards file

If the file `standards` names does not exist, say so as the first line under Standards ("no standards
file: reviewed against `AGENTS.md` and the role's baseline only") and suggest the person run
`factory upgrade` to get a starter. Never invent rules for the project.
