# Vendored skills

Other people's skills (and the owner's own generic ones), copied here verbatim and pinned in
`../skills.lock.json`. `/factory` reads a copy's `SKILL.md` at the step that needs it
(`references/roles.md`); no harness lists these as skills of their own.

- One folder per source: `<source>/SOURCE.md` (the source line: repository, tag, commit, licence),
  `<source>/LICENSE` (the upstream licence), and `<source>/<skill>/` (the skill's whole folder).
- Never edit a copied file: `npm test` fails when one differs from its hash in the lock. A change the
  factory needs goes in a factory procedure around the skill, or upstream.
- A source moves to a new tag only on purpose, and the commit carries a CHANGELOG line. In the
  factory's repo: `node scripts/vendor.mjs update <source> --to <tag> [--dry-run]`, or
  `node scripts/vendor.mjs add <source> <skill>` for one more skill at the pinned tag. The script
  refuses a licence outside the allowed list, a skill gone upstream, and a pinned tag that moved.
- To add a source or an owner skill, see `references/skills-sources.md`.
