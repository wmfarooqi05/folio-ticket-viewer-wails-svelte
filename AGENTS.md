# Agent guide

## Factory

This repo uses the software factory: one skill, `/factory <verb>`, and one CLI. Type `/factory`
in the chat to see the verbs. The project's facts the factory reads are in `.factory/config.json`
(the CLI here is `npx --yes github:wmfarooqi05/ai-software-factory#v0.1.25`). Tickets and maps under `docs/` follow
the convention in `.claude/skills/factory/references/conventions.md`: write them with
`factory new …`, change status with `factory status …`, and run `factory check` after.
Proof for a change comes from `factory verify`; a person signs human gates and merges.
