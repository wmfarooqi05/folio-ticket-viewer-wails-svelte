# Skill sources

**Outside the loop.** It covers no step; a maintainer reads it to add skills to the pack.

Every skill the pack carries sits in a **source**: one folder under `skills/<source>/` and one entry
in `skills.lock.json`. A source is another author's repository pinned to a tag, or `own`. Adding one
takes a lock entry and a folder, with no code change. `npm test` checks the result.

## Add another author's source

1. Check the licence first. It must be one of MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause or ISC.
   GPL, AGPL, no licence and anything unknown are refused by the update script and by the test. Never
   copy text from a GPL source.
2. Add the source to the lock, with its `id` (lowercase letters, digits, dashes), `repo`, `tag`,
   `commit` (the full 40-character sha the tag points at), `licence` and an empty `skills` object.
3. Run `node scripts/vendor.mjs add <source> <skill>` for each skill to copy. It clones the tag,
   copies the folder byte for byte, writes `SOURCE.md` and `LICENSE`, and records a hash per file.
   `update <source> --to <tag>` later moves the whole source to a new tag and prints the diff.
4. Add the licence text to `THIRD_PARTY_NOTICES.md`, a CHANGELOG line naming the source and the tag,
   and commit. Copies are never edited: a change the factory wants goes in a procedure around the
   skill, or upstream.
5. If a copy names a skill of its source that is not copied, `npm test` reports `VENDOR_REF`. Copy
   it, map it to a factory verb in `maps_to`, or list it in `left_out` with a reason.

## Add the owner's own skill

`own` is a source with no upstream: no `repo`, `tag` or `commit`. Write the skill under
`skills/own/<skill>/SKILL.md`, add `SOURCE.md` and a `LICENSE` to `skills/own/` once, and add the
lock entry with a licence from the list above:

```json
{ "id": "own", "licence": "MIT", "skills": { "<skill>": { "path": "skills/<skill>", "files": { "SKILL.md": "<sha256>" } } } }
```

Write the hashes with `hashFolder` in `lib/vendor.mjs`, or copy them from the `VENDOR_DRIFT` line
the test prints. The hashes make an accidental edit fail the test. An edit on purpose is an ordinary
commit that also rewrites the hash. A skill that names a project's words does not belong here: it
lives in that project (below).

## Map a role to a source

A role resolves in this order:

1. The project's config `skills.<role>`.
2. The pack's pinned copy for that role.
3. The role's fallback in [roles.md](roles.md).

`skills.<role>` takes three shapes:

| Value | Resolves to |
|---|---|
| `"<source>/<skill>"` (for example `"own/triage"`) | The pinned copy in that source. The source names which one, so two sources may hold the same skill name. Doctor lists the file |
| `"<plugin>:<skill>"` or a bare name | An installed skill. A bare name found under the project's `.claude/skills` is a **project override**; doctor shows it as one |
| not set | The pack's own mapping for a pack role |

A source and skill the lock does not pin warn `ROLE_SKILL_MISSING`. To give a pack role (one in
`roles.md`) another default, map it in the project's config; to change the pack's default, change
`ROLES` in `lib/skills.mjs`, which names a source and a skill for each role.

## Project skills stay in the project

A skill that uses one project's names, hosts or rules goes in that project's `.claude/skills/`, and
its config maps a role to it. It never goes in this pack. `factory doctor` lists such a role as a
project override and says it follows the project's commits, not the pack's lock.
