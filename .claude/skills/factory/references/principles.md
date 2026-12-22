# Principles

The rules every verb follows. A project may add to them in its `AGENTS.md`; it may not remove them.

1. **Effort goes top-down through the pyramid:** the codebase itself (types, structure, one way to do
   a thing), then static analysis and tests, then runtime checks, then prose rules, then human
   review. Each layer down costs more and is less certain. **A correction made twice becomes a lint
   rule, a type or a test, never another line of prose.**
2. **Scripts own bookkeeping, agents own judgment, people own the gates.** If a `factory` command can
   do a step, it does it. You write the prose and the code and read the failures. A person answers
   the open questions, signs the human gates and merges.
3. **Screenshots are evidence, not proof.** Proof is an assertion that fails when the behaviour is
   wrong, or an invariant checked against the data the change wrote.
4. **No self-healing tests.** Never rerun or edit a test until it passes. When a test fails, the code
   or the requirement changes, and the pull request says which.
5. **A person merges; nothing auto-merges.**
6. **Decide before building.** Work starts as a map with a destination and numbered tickets. Open
   questions are answered before the build that depends on them. Charting and building are
   separate sessions.
7. **Numbers and items are never reused.** A ticket number, and a Q, D, R or AC inside a file, keeps
   its number forever. It is marked answered, superseded, closed or dropped, never deleted.

## The loop

A change goes from an idea to merged code in nine steps. A step is skipped only by its rule below;
say which step you skipped and why. Each procedure says at its top which steps it covers.

| # | Step | Skipped when |
|---|---|---|
| 1 | **Align**: grill the person until the change is clear; new terms go in the glossary, hard-to-reverse choices in an ADR | never; a small change gets the short form |
| 2 | **Shape**: answer open questions with sources or a throwaway prototype | nothing is unclear |
| 3 | **Slice**: agree the test seams; split into vertical slices; the person approves the breakdown | the change is one ticket |
| 4 | **Build**: test-first at the agreed seams; a bug is diagnosed first; a trust-boundary, on-call, hot-path or screen change gets its `security`, `observability`, `performance` or `browser` method | never |
| 5 | **Prove**: gates run and record; evidence for what a test cannot show; the ticket stays in-progress | never |
| 6 | **Review**: a cold review against the standards and the ticket's ACs, plus the security, observability and performance axes when owed; passed, the ticket goes needs-verification, or straight to in-review when it has nothing to show | never |
| 7 | **Verdict**: the owner says pass or fail on a needs-verification ticket; a pass moves it to in-review | nothing to show (code only) |
| 8 | **Ship**: `factory pr body`, with a Release plan when the change owes a gate past the merge; a person merges | never; the Release plan and the checks when the change owes no gate past the merge |
| 9 | **Learn**: what the person corrected becomes a gate, a standards line, or a procedure edit | nothing was corrected |
