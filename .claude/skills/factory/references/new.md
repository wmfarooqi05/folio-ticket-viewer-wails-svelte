# /factory new <space>

**Loop steps:** Align, Shape, Slice.

Chart a module: where it ends, what is decided, what is open, and the numbered tickets to get there.
**This verb builds nothing.** Charting is one session; building starts with `/factory work`.

`<space>` is a kebab-case name for the module (`billing`, `refund-approvals`). If the person gave a
sentence instead, propose a name and confirm it.

## 1. Name the destination with the person

This is the **full form** of the grill ([grill.md](grill.md)): rounds of numbered questions with your
recommended answers, through the **grill** role ([roles.md](roles.md)), with the **domain** role
writing glossary and ADR lines as terms and hard choices come up. Work towards two sentences the
person agrees with. Cover:

- **What is true when this is finished?** A state of the world, not a list of tasks.
- **How will we know?** Two to five *Reached when* lines a person could check.
- **What is it not?** What would look like progress but is not the goal.

Then ask what they already know is decided, and what they know is undecided.

The agreed two sentences become the map's *Destination* in step 4.

Push back when the destination is a task ("add a button") rather than an outcome ("a lead can
approve a refund without leaving the queue"). Stop when they say it is right; do not grill past
agreement. If they gave all of this in one message, restate the destination in two sentences and
ask for a yes before going on.

## 2. Read before you chart

Read what already exists that the module touches: the routing table (the file named by `docsMap` in
the config), any map whose space overlaps, and the code paths the person named. Note what is
**already true**, each with the file it is true in. In an empty repo, write that nothing exists yet.
Never chart work that is already done. Read the accepted ADRs and `GLOSSARY.md` for the area too; a
destination or ticket that contradicts an ADR is shown to the person before it is charted.

**Search for the request itself** before charting it: every `out-of-scope.md` (`<features.dir>/*/out-of-scope.md`; an older project's `.out-of-scope/` files are read the same: item heading and
*Why*), every existing map's *Out of scope* section, and dropped or superseded
tickets whose note says why. If the request, or a close paraphrase, was rejected before, show the
person the entry, its reasons and its date, and ask whether the reasons still hold, and have them answer "still out" or "no longer". On "no longer",
delete the entry (never edit it into a yes) and chart; on "still out", add a dated line (who asked, where, the answer) to the item's
**Prior requests** and stop.

## 3. Breadth pass

Sort what you know into six lists. Each has one place in the files:

| You know | It becomes |
|---|---|
| a decision you can take now, with its one-line reason | a `D` item in the map (*Decisions so far*) when it shapes the whole module, otherwise a `D` item in the ticket it belongs to with one linking line in the map; the reason is its body, written once. If it is hard to reverse, would surprise a later reader, and had a real alternative, also an ADR written now: `factory new adr --title "…"`, linked from the D item |
| a question only a person can answer (the owner, a client, a DBA, an infra owner) | a `Q` item in the map's *Open questions (owner)*, or in the ticket that needs it. When the person you chart with has said that this question waits for a batch (you never judge that yourself) and a decision of yours as the architect rests on the answer, the decision can be a `D` marked provisional on the `Q` (`factory mark "<ref>#dN" provisional --on "<ref>#qN"`), under the same rules as [work.md](work.md) step 2.3: the `Q` is still asked, and a decision that is the person's own is never made provisional for them unless they said to |
| a step that needs no answer yet | a ticket |
| something that could go wrong | an `R` item in the map |
| a known unknown that is not yet a question (what a vendor allows, how big the data is) | a line in the map's *Not yet specified*: the fog. When it becomes a question a person can answer, make it a `Q` and delete the line |
| something that would look like progress but is not this module | a line in the map's *Out of scope*. A rejected idea with durable reasons is an item in its feature's `out-of-scope.md`: `factory new out-of-scope <feature> --title "…"`, linked from that line |

Each ticket is one session's work for one agent or person. A set of questions that blocks builds is
its own `decision` or `grilling` ticket.

**Research in parallel.** When two or more fog lines or questions can be answered from primary
sources, start one subagent per question at the same time, each with the **research** role
([roles.md](roles.md)) and one question. Each returns its answer with sources, marked verified,
inferred or unverified. Fold the answers in: a settled one becomes a `D` item or a fact in the
destination; one that stays open stays in the fog or becomes a `Q`.

**No map needed.** If the breadth pass leaves nothing unclear (no `Q`, no fog, no decision with a
real alternative, at most one ticket) and the module the work belongs to already has a space, do not
chart a map. Say so in one line, write the single ticket in the existing space
(`factory new ticket <existing-space> …`, step 4.5, after the person says yes to the one-line
breakdown), and stop at step 6. A new space always gets a map.

## 4. Write the map and tickets with the CLI

1. `factory new map <space> --title "<title>" --source "<the person's own words for what they want>"`
2. Edit the map's prose: *Destination*, *Reached when*, *What is already true*, *Not yet specified*,
   *Out of scope*, *Order*. Delete a section or bullet that has nothing in it.
3. Items, one command each. The template holds one empty placeholder per kind (`D1 — `). The first
   `new item` of a kind fills it; later ones are added after it:
   - `factory new item <map> d --title "…"` (`<map>` is the map file's path, as `new map` printed it;
     a bare space name is refused), then write the reason under the heading;
   - `factory new item <map> q --title "…"`;
   - `factory new item <map> r --title "…"`, then the mitigation under it.
4. **Slice, then ask.** Cut the work into tickets by the rules in [slicing.md](slicing.md). Show the
   breakdown as a list, one line per ticket: its title, its type, what blocks it, and its **seams**.
   A seam is an interface the tests drive (a command, a function, an HTTP route, a page), named with
   the ACs it proves. Say what each ticket proves in one clause. A ticket with nothing to test (a
   decision, a doc) has no seams; say so. When a seam means changing an interface, use the **design**
   role ([roles.md](roles.md)) to place it, and say so in the list. The yes covers the seams too. **Write no ticket file until the person says yes to the list.** A
   change to the list (a ticket added, split, merged, reordered, retyped) is shown again and asked
   again; "yes" to the old list is not "yes" to the new one. The map and its items may exist by now;
   only ticket files wait. Write the map's *Order* from the approved list, after the yes.
5. Tickets, in the approved order. For each:
   `factory new ticket <space> --type <type> --title "<title>" [--blocked-by "01,02"] [--related "<refs>"] [--waiting-on <who>] [--afk]`
   - `factory new --help` lists the types and the people `--waiting-on` accepts.
   - A decision or grilling ticket that answers map questions gets `--related "<space>#q1,<space>#q2"`,
     and a ticket that needs one answer gets `--blocked-by "<space>#q1"`, so `factory ready` can tell
     when it unblocks. A ticket that can go on against a provisional decision is blocked by the `D`
     instead (`--blocked-by "<space>#d2"`): a `D` never blocks, and `factory ready` names it.
   - `--waiting-on <who>` with status `open` means the ticket is worked *with* that person (a
     grilling). If it cannot move until they act outside a session, set it afterwards with
     `factory status "<ref>" blocked --waiting-on <who> --note "<date>: <why>"`.
   - **Write an `--afk` ticket as a brief**: an agent works it with no conversation behind it. *Why*
     says the purpose; for a `bug` or `build`, *Current behaviour* and *Desired behaviour* say what
     happens today and what should; *Seams* name the interfaces; every AC is checkable; *Out of
     scope* says what it must not do. Name interfaces and behaviour, never file paths or line
     numbers: those rot before the ticket is worked. `factory check` warns `AFK_THIN` for an open
     `--afk` ticket with no *Why* or no AC, and `factory ready --afk` leaves it out.
   - Fill *Why*, *To do* and *Seams* (the agreed lines; delete the section for a ticket with none),
     and add each AC with `factory new item "<ref>" ac --title "…"`.
6. Delete what does not apply: an empty section, a placeholder item you did not fill, an empty
   to-do. `factory check --space <space>` warns `PLACEHOLDER` for each one left. Finish with no
   errors and no `PLACEHOLDER` warnings.

## 5. Tracker and routing

- If the config's tracker is not `none`, follow the project's `AGENTS.md` for its card rule. Render
  the card text with `factory card body <space>` and post it with your tracker tool, only where the
  project's rules allow. Later progress: `factory card comment <space> --since <ref>`.
- If the config names a `docsMap`, add one entry for the new map there, in the shape its routing
  table already uses. If that file has no routing table, add a `## Docs map` heading with one line:
  `- [<title>](<path to map.md>): <one line on when to read it>`.

## 6. Stop

Report in a few lines: the destination, the decisions taken, the fog left, the questions waiting on
whom (`factory waiting --space <space>`), and what can start (`factory ready --space <space>`). Name
every ticket by its title as well as its number ("05, the refund queue filter"). Commit only if the
person asks.
