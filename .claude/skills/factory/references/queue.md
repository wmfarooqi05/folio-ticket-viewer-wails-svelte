# /factory queue

**Loop steps:** Build, Prove.

Keep build agents busy from a work queue: 6 to 10 tickets the person has agreed to, so one open
question never stops the others. The person may be away. `factory` only keeps the list; this session
starts its own subagents. `queue` is not the test queue (`factory test queue`) and not the Codex
queue (`factory-worker queue`).

## 1. Start

Run `factory queue fill`, then `factory queue`. Say in one line what is queued and what is not, and
why (a ticket that is not `afk` and was not agreed, one that is blocked or waiting on the person).

## 2. Keep builders busy

Run several builders at once as [work.md](work.md) 3b says: its batch size, worktrees, brief and
process rules apply, and are not repeated here. For each free builder:

1. `factory queue next` names the next ticket that can start (`--count <n>` names more). It claims
   nothing.
2. `factory status "<ref>" in-progress` takes the claim. If it refuses, take the next ticket.
3. Brief a subagent as 3b says.

Two tickets that touch the same code file never go in one batch: take the following one
(`factory queue next --count 3`, and pick).

A queued ticket was agreed when it was grilled (`afk: true`, or added after a grill), so it starts
with no second grill.

## 3. When a builder needs an answer

The builder reports the question. You, the orchestrator:

1. Write it: `factory new item "<ref>" q --title "…" --waiting-on owner`.
2. Park the ticket: `factory status "<ref>" blocked --waiting-on owner --note "…"`.
3. Tell the person in one line, and **at once start the next ticket** (step 2).

Never wait for an answer while a ticket is startable. The work done so far stays committed on its
branch. When the answer comes, mark the question answered (`factory mark`), set the ticket `open`
again with `--waiting-on null`, and it is startable again.

## 4. When a builder finishes

Prove, review and merge back as [work.md](work.md) and [verify.md](verify.md) say, then run
`factory queue next` for the next ticket. Once a ticket's merge is done and nobody needs to look at its worktree,
database or server, `factory cleanup remove --owner "<ref>"` takes down what its builder listed
([work.md](work.md) 3b and 3c).

## 5. When the queue is low

When a command prints the reminder (fewer than 5 ready to start), ask the person once, naming the
tickets it lists: "N tickets left in the queue. Can we grill the next batch?" Keep working while you
wait for the reply; ask again only after the number drops further, or at the end.

On a yes, grill them with [grill.md](grill.md), one ticket at a time, then `factory queue add "<ref>"`
for each ticket the person agreed to. A ticket the person did not agree to never goes in. When the
reminder says nothing is left to grill, say so: new work is charted with `/factory new`.

## 6. Stop

Stop only when nothing is startable and no builder is running. Report what was finished, what waits
on the person (the questions, by ref), and the reminder if there is one. Run `factory cleanup` first: it must show
nothing you do not mean to keep, and `factory cleanup scan` names what nobody listed (ask the person before removing
what this session did not start).

## Never

- Queue a ticket the person did not agree to.
- Answer the person's questions for them.
- Merge or push unless the project's rules say so.
