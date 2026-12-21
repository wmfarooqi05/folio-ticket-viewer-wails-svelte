# /factory where

**Outside the loop.** It reads the board; it covers no step.

Say what is in flight and what is next. Use it at the start of a session and after the context was
compacted.

1. `factory where` — tickets in progress, in review or blocked, and how many are ready.
2. `factory waiting --who owner` — what is waiting on the person you are talking to.
3. `factory ready` — what can start.

When `factory where` prints a `work queue:` line that asks about grilling the next batch, pass that question on to the person ([queue.md](queue.md) step 5). When it prints a `cleanup:` line, say so too: those are things agents started that are still up (`factory cleanup` lists them).

Report in at most six lines (the last is the move below): what you were doing (if anything is in progress), what is waiting on
the person (by question, not by ticket count), and the one ticket you would take next with
`/factory work`. If there is nothing in flight, waiting or ready, say so in one line and suggest
`/factory new <space>`. Do not start anything unless asked.

## The move to the next piece of work

After the status lines, add one line: the boundary you are at and the move across it, with a reason.
Take the first row that fits.

| Where you are | Move | Reason to give |
|---|---|---|
| Mid-ticket, the context is still on topic and small | Continue | Nothing has gone stale. |
| A ticket just closed and the next one is unrelated | Clear the context | The old ticket's files and reasoning would only mislead the next one. |
| Stopping with work half done, or the next piece needs what this session learned | Write a handoff: `factory new handoff <slug>` (durable, in the repo); a temp-dir note is fine for a throwaway one | The next session starts from the file, not from memory. |
| The next piece is a self-contained read, search or check whose answer is a short report | Hand it to a subagent | Its bulk stays out of this context. |
| The same task continues but the context is long and noisy | Compact | Keep the thread, drop the clutter. |

At the end of a ticket (in-review or done) the answer is usually to clear the context, or to write a
handoff when the next ticket depends on something you learned and have not written down. Name one
move, not a menu. This line only advises; do not run the move unless asked.
