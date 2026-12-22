# Slicing: how to cut work into tickets

Read by `new.md` step 4 and `work.md` when a ticket outgrows one session. Not a procedure; it has
no loop step of its own.

A ticket is a **vertical slice**: a thin cut through every layer the change touches (data, logic,
interface), small enough to finish and whole enough that a person can check it. Never cut by layer
("the database part", "the screen part"): nothing a person can check exists until all the layers are
done.

## Rules

1. **Checkable end to end.** Each ticket ends with something a person can run, open or read and say
   "yes, that works". If you cannot write its *Done when* as something observable, it is a layer, not
   a slice.
2. **One fresh context.** One agent in one session can hold all of it: the ticket, the code it touches,
   the tests. If you cannot say in a sentence what it changes, or the ACs pass about six, cut it.
3. **Make the change easy first.** When the code resists the feature, the refactor that makes room
   is its own ticket and goes first, with no change in behaviour and the existing tests as its proof.
   The feature ticket is then blocked by it.
4. **A breaking change is three tickets.** *Expand*: add the new beside the old, both work. *Migrate*:
   move each caller or row to the new. *Contract*: remove the old. Each is a ticket, each blocked by
   the one before; the system works after every one.
5. **Order by what unblocks.** The thinnest path that proves the idea goes first. Anything only a
   person can answer comes as a `Q` or a `decision` ticket that blocks the slices that need it.
6. **Say what each proves.** One clause per ticket: "a lead can approve a refund". A ticket with
   nothing to prove is a task; say so, or fold it into the slice that needs it.

## Showing the breakdown

A list the person can read in half a minute, one line per ticket:

`NN  <title>  (<type>; blocked by <NN or none>)  seams: <interface, ACs>  proves: <one clause>`

A **seam** is an interface a test drives. Tests written at the seams survive a rewrite of what is
behind them; tests written against internals do not.

Ask for a yes on the list as a whole. Write no ticket file before it.

## When a ticket grows

If, while building, a ticket turns out to be more than one session (a second area of the code, a
fourth AC that stands alone, a refactor that must come first), stop. Propose the split as a list in
the same shape, say which part you finished or would keep, and wait for the person. Never split by
yourself, and never keep building past the point where you can no longer hold it all.
