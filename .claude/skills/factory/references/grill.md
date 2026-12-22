# Grill: align before a change

**Loop steps:** Align.

Called by `work.md` step 1b and `new.md` step 1. Never run on its own. Two forms; pick one, say which,
and say why in a few words. When unsure, take the short form and switch to the full one the moment
the change turns out to be a feature or a design change.

| | Short form | Full form |
|---|---|---|
| For | a bug, a chore, a ticket that already has ACs | a new feature, a design change, a new module (`/factory new`) |
| Style | **one question at a time** | **rounds**: every open question that can be asked now, numbered, in one message |
| Length | at most three questions | until nothing is left open |
| Roles | none needed | `grill` for the interview, `domain` for glossary and ADR lines |
| Ends with | a two-sentence summary the person agrees to | the destination in two sentences, agreed |

## Short form

1. Read the ticket (or the person's message) and the code it names first. Anything you can look up,
   look up. Never ask the person for a fact you can find.
2. Ask up to **three** questions, one per message, each with your recommended answer worded so that
   "yes" accepts it. Ask only what changes what you will build: what is wrong or wanted, what counts
   as done, what must not change. Skip a question the ticket already answers. Stop early when
   the person says it is clear.
3. Write the summary in **two sentences**: what changes, and how we will know. Ask for a yes.
   Nothing is built before the yes.
4. Record it. In a `bug`, `build` or `task` ticket, put the summary at the top of *Why*, under the
   heading `**Agreed:**`. In a `decision` or `grilling` ticket, it goes at the top of the *Outcome*
   instead. If the person answers "no, it is bigger than that", switch to the full form.

## Full form

1. Call the **grill** role ([roles.md](roles.md)): read the pinned copy and follow it. Its rounds are
   the style here: number each question, give a recommended answer, wait for the answers, then ask
   the next round of what they unlocked.
2. Call the **domain** role the same way, alongside. When a term comes up that the glossary does not
   define, or the person uses a word two ways, settle it with them and write the line in the project's
   glossary (`GLOSSARY.md`, or where the role's copy says). When a choice is hard to reverse, would
   surprise a later reader, and had a real alternative, write an ADR with `factory new adr --title
   "…"`. Write each as it comes up, not at the end. The role never writes a ticket or a map of its own;
   those go in through `factory new …`.
3. Facts come from the code and the docs, not from the person. Read them while the round is open.
4. The interview ends when nothing is left open and the person confirms. Then write the agreed
   summary: two sentences, plus the glossary and ADR lines written. The caller says where it goes
   (`new.md`: the map's *Destination*; `work.md`: the ticket's *Why*, under `**Agreed:**`).

## When no role resolves

Say so once, as `roles.md` shows. The short form needs no role. For the full form, use the fallbacks
in `roles.md` for `grill` and `domain`: one question at a time, each with a recommended answer, until
the person agrees with a two-sentence summary.

## Never

- Grill past agreement. A person who says "that's right" is done.
- Ask a question whose answer is in the repo.
- Write code, a ticket or a map before the person's yes.
