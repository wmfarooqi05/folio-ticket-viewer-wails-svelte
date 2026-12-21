# Ticket providers: contract version 1

A project's tickets are always files under `docs/modules/`. A **provider** is an executable the
project names (`tickets.providers` in the config) so an outside ticketing system can follow the
tickets and say what it thinks should change. The factory does not know what is behind the
command. This file is the whole contract; the machine-readable form is
[providers.schema.json](providers.schema.json), and `lib/provider-contract.mjs` checks messages
against it.

Version 1 has three operations, `describe`, `event` and `propose`, and nothing else. A field only one
provider needs is that provider's own business and does not belong here.

## Transport

- The factory starts the command, writes **one JSON request** to its stdin, closes stdin, and reads
  **one JSON reply** from its stdout. Then the process ends.
- Exit 0 with a reply on stdout is an answer. Any other exit, no reply, a reply that is not one JSON
  value, or a reply that breaks this contract is a failure. Anything on stderr is for a person to read.
- Every request has `v` (the version, `1`) and `op`. Every reply has `v` and `result`.
- `result` is `ok`, `retry` (only for `event`) or `unsupported`.
- An unknown `op`, or a `v` the provider does not speak, is answered with `unsupported`, never with a
  crash:

```json reply unsupported
{ "v": 1, "result": "unsupported", "reason": "op frobnicate is not part of version 1" }
```

- Times are ISO 8601 with a zone. Ids are ULIDs (26 characters of `0-9` and `A-Z` without `I L O U`).
- A reply may carry extra keys; the factory ignores them. A request never does.

## describe

Asks who the provider is. Sent before anything else, so the factory can tell a provider that speaks
another version from one that is broken.

```json request describe
{ "v": 1, "op": "describe" }
```

The reply gives the provider's `name` (lowercase letters, digits and `-`), the contract `versions` it
speaks, and the `events` it wants: the ticket fields whose changes it should be told about
(`status`, `claim`, and so on). An empty list means it wants none and only proposes.

```json reply describe
{ "v": 1, "result": "ok", "name": "example", "versions": [1], "events": ["status", "created"] }
```

## event

The factory tells the provider that one change has already happened. The local write is done; the
provider cannot refuse it.

```json request event
{
  "v": 1,
  "op": "event",
  "id": "01JEF8Z3Q4R5S6T7V8W9X0Y1Z2",
  "ts": "2026-12-07T09:30:00Z",
  "actor": "agent",
  "ref": "billing 04",
  "uid": "01JEF8Z3Q4R5S6T7V8W9X0Y1Z3",
  "field": "status",
  "from": "in-progress",
  "to": "in-review"
}
```

- `id` is the event's own ULID. The factory may send the same event again (a retry, a flush of an
  outbox), so **a repeated `id` must be harmless**: the provider answers `ok` and changes nothing.
- `ref` is `<space> NN`, the ticket as the factory names it. `uid` is the ticket's identity, or
  `null` when the project does not use one.
- `from` and `to` are strings, or `null` for a field that did not exist before or no longer does.

The reply is `ok`, or `retry` with a `reason` when the provider could not take the event now (its
system is down) and the factory should keep it and send it again later:

```json reply event
{ "v": 1, "result": "ok" }
```

```json reply event
{ "v": 1, "result": "retry", "reason": "the board is not reachable" }
```

## propose

Asks what the provider thinks should change in the tickets, for instance a status someone moved in
the provider's own board.

```json request propose
{ "v": 1, "op": "propose" }
```

The reply is a list of changes. Each names the ticket by `ref`, by `uid`, or both, then the `field`,
the new value `to`, and `why`:

```json reply propose
{
  "v": 1,
  "result": "ok",
  "changes": [
    { "ref": "billing 04", "uid": "01JEF8Z3Q4R5S6T7V8W9X0Y1Z3", "field": "status", "to": "done", "why": "closed in the example board by a person" }
  ]
}
```

**Nothing is applied by the reply.** The factory prints the list; a person or an agent applies a
change with the ordinary commands (`factory status`, `factory mark`, ...), so every guard still holds
(a `done` ticket needs a merge, an accepted verdict needs evidence). An empty `changes` list is a
valid answer.

## Statuses

A provider maps its own columns or labels to the factory's statuses and never hard-codes the list. Ask
the factory: `factory statuses --json` prints `data.ticket` (each ticket `status` with its `category`,
one of `open`, `active`, `review`, `done`, `closed`, and what it `requires`), `data.map` (map
statuses, listed apart; `retired` is a map status, never a ticket status) and `data.categories`. The
checks read the same table, so the list cannot drift from what `factory check` accepts. Mapping the
table into the provider's own config is the provider's job.

## Rules a provider keeps

- **Never write a ticket file.** Not to add a line, not to fix a typo, not to reformat. The ticket
  files are the truth, and a command in the factory
  is the only thing that changes one, because only the command runs the guards (status order, merge
  proof, evidence, claims) and the check that follows. A provider that writes a file skips all of them
  and makes a second writer on a file the factory edits in place. If a change belongs in a ticket,
  `propose` it.
- **Read the conventions, do not copy them.** Statuses, item markers and the readiness rule are the
  factory's. A provider reads them from the factory
  and agrees with `factory ready`.
- **Be quick and quiet.** The factory gives each call a time limit and treats a slow, failing or
  missing provider as a warning. It never undoes the local write. No prompts: stdin is closed after
  the request, so a provider that asks a question hangs until the limit.
- **No network from the factory.** Any network call is the provider's business, made inside the process.
- **Print only the reply on stdout.** Logs and progress go to stderr.

## Running a provider on Windows, macOS and Linux

- The `command` is an array run **without a shell**: the first item is the program, the rest are its
  arguments. A path with spaces is one item, never quoted by hand. No pipes, no `&&`, no `~`, no `$VAR`.
- On Windows a program that is a `.cmd` or `.bat` shim (what `npm` makes for a command) cannot be
  started like an `.exe`, and the factory takes care of that. The provider itself must
  not assume a Unix path, a `/` separator or a `\n`-only line end. Write JSON in UTF-8 and end the
  reply with a newline or not; both are read.
- Read stdin to its end before answering, and write the reply in one piece, so a pipe closing early
  on any system does not cut it.

## What the factory does with a provider

**Which commands tell a provider.** After `new ticket`, `status`, `mark`, `claim`, `release`, `accept` and
`reject` have written, the command sends one `event` per changed field: `status`, `waiting_on`,
`blocked_by`, `superseded_by` and `pr` (from a status change), `created` (a new ticket, `from` null,
`to` `open`), `item.<id>` (a `mark`: `item.q3`, from the old state to the new one), and `claim` (the
holder, or null). A claim that is only refreshed sends nothing. `actor` is `agent` when `FACTORY_AGENT` is
set, `owner` for `accept` and `reject`, and `person` otherwise. A provider that does not want a field
answers `unsupported`; that is not a failure.

**Nothing named, nothing happens.** With `tickets.providers` absent or empty no provider code is loaded:
no process, no file read, no file written, and the output of every command is what it was.

**The local write comes first and never waits for the result.** Each provider runs without a shell; the
call is limited by its `timeoutMs` (**default 10 000 ms**), and a provider that runs out of time has its
whole process tree killed (on Windows `taskkill /T`, elsewhere the process group). A provider that
times out, is missing, exits non-zero, prints a reply that is not valid or answers `retry` is a
`PROVIDER_FAILED` **warning**: the ticket stays written and the command exits as it would have.

**Providers run in parallel.** The wait is the largest `timeoutMs` among them, never the sum. Within one
provider the events of a command go in order inside its limit; the first that fails sends itself and the
rest of that command's events to the outbox.

**The outbox.** A failed event is appended, as one JSON line with the reason, to
`<git-common-dir>/factory/providers/<name>/outbox.jsonl`: the shared git folder, the same place as claims,
never committed. While a provider has events waiting, newer events are queued behind them without being
tried, so the order holds. `factory provider flush <name>` sends them oldest first, stops at the first
that fails, sends a repeated `id` once, and removes what was delivered (an empty outbox removes the file).
The provider must still treat a repeated `id` as harmless.

## The `factory provider` commands

Every one takes `--json`; exit 0 ok, 1 findings that are errors, 2 misuse (no verb, an unknown provider name).

- `factory provider list`: each configured provider, its limit, how many events wait and its last result.
- `factory provider check <name>`: runs `describe` and validates the reply against this contract; an
  invalid reply, a provider that speaks no version 1 or one that cannot be started is exit 1.
- `factory provider flush <name>`: redelivers the outbox as above.
- `factory provider pull <name>`: runs `propose` and prints the list. It applies nothing and writes no
  file; apply a change with `factory status` or `factory mark`.
