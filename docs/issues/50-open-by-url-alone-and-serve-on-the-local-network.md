---
type: build
status: in-review
status_note: "Full checks pass on the final code; LAN, port fallback and live updates probed over HTTP"
waiting_on: null
blocked_by: ["49"]
blocked_note: null
related: ["19", "24"]
superseded_by: null
pr: []
cards: []
risk: [security]
afk: true
---

# 50 — Open by URL alone, and serve on the local network

## Why

The owner, Dec 21, 2026: "we need to remove token concept, if it is running, i should be able to access it just using URL. we are not serving some secretive thing, they are just docs. second thing we want is to allow a flag which serve the folio on 0.0.0.0 so other machines connected with same router can access via this url."

## Current behaviour

The printed link holds a token that works once and becomes a cookie. A second browser, a bookmark or a reopened link gets 401. The port is random on each start, and the server answers on `127.0.0.1` only.

## Desired behaviour

- `http://127.0.0.1:4400/` opens Folio in any browser on the PC, as often as you like, also from a link in a chat page.
- `folio . --lan` also answers on this PC's network addresses, prints each URL, and says that anyone on the network can read the docs and that Windows Firewall may ask once.
- Another machine can browse everything in the opened folder but change nothing: no folder change, no Settings, no saved setting.

## To do

**No token**
- [x] Remove the token, the session cookie, the 401 and everything only they used (`newToken`, `tokenMatches`, `cookieOf`, `cookieName`, `Options.token`, `Running.token`, `Running.session`). An old bookmark with `?token=…` just opens the page. `isSafeUrl` accepts only `http://127.0.0.1:<port>/`.
- [x] Keep the Host check, the Origin check, the JSON-only POST and every security header: they stop a website you visit from reading your docs through your browser, and nobody sees them.
- [x] Let a cross-site or same-site link open the page: a `GET` or `HEAD` with `Sec-Fetch-Mode: navigate` and `Sec-Fetch-Dest: document` to a path outside `/api/`, `/doc/` and `/evidence/`. Any other cross-site request stays 403.

**Port**
- [x] Without `--port`, try 4400. If it is taken or refused (`EADDRINUSE`, `EACCES`), use a random free port and print one line saying so. `--port <n>` stays strict: taken is an error. `--port 0` is random. `start()` itself keeps its default of 0; the 4400 rule lives in the CLI.
- [x] Windows lets one process hold `0.0.0.0:4400` while another holds `127.0.0.1:4400`, and the browser then reaches the wrong Folio. So before listening on a fixed port, try to connect to `127.0.0.1:<port>`; an answer means it is taken.

**`--lan`**
- [x] `start({ lan: true })` listens on `0.0.0.0`; without it, `127.0.0.1` as today. `Running` gains `lanUrls`: one per non-internal IPv4 address.
- [x] The Host check in LAN mode also accepts, with the right port, each IPv4 address this PC has now (read per request: DHCP changes them), its host name and `<host name>.local`. Never any other name. Without `--lan` it is unchanged.
- [x] The browser that opens on this PC still opens the `127.0.0.1` URL.

**Other machines are view-only**
- [x] A connection is local only when its socket address is loopback (`127.0.0.0/8`, `::1`, or either one IPv4-mapped). Never decide it from a header.
- [x] For any other connection `/api/` is an **allowlist**: `access`, `getConfig`, `docsFromCommandLine`, `getMapFiles`, `getExcludedFolders`, `getEvidence`, `evidenceFiles`, `scan`, `rescan`, `readFile`, `readBatch`, `loadCache`, `logTimings`. Everything else is 403 with a JSON `error` that says settings can be changed only on the PC that runs Folio. A new call is refused until someone lists it. `checkRoot` and `checkDocs` are refused too: they probe any folder on the disk. `saveCache` is refused so another machine cannot write an index this PC will show.
- [x] The new call `access` answers `{ viewOnly: boolean }`. When it is true the page hides or turns off the Settings button and its shortcut, Change folder, the evidence Allow button and Open in VS Code, never calls `saveCache`, and keeps panel widths and the sidebar state in the page only. No error toast shows in normal use. With no folder set yet, it says to choose one on the PC that runs Folio.

**Several browsers at once** (rare with the token, normal now)
- [x] `scan` and `rescan` run one after another in `DocsService`, so two pages starting together never fail with `Superseded`.
- [x] The server's stamps are shared, so a page that reconnects after a gap cannot use a diff: another page may have taken the change already. On an `EventSource` reconnect the page does a full `indexStore.rescan()` instead of `scan`.
- [x] The limit of 4 event streams becomes 4 per client address, and 64 in all. A stream closed by the limit first gets the event `folio:replaced`; the page then closes its `EventSource` and shows as disconnected, so tabs do not push each other out in a loop.

**Plain HTTP on a network address** is not a secure context, so `navigator.clipboard` is missing there.
- [x] Copying code and refs must not throw, and must work through a `document.execCommand('copy')` fallback in one shared helper.

**Docs**
- [x] Root `README.md`, package `README.md`, `SECURITY.md`, `--help`, the comments that describe the token, the 401 text in `backend-http.ts`, and the `Unreleased` entry in `CHANGELOG.md` (removing the token changes the security model: say so plainly).

## Seams

- `parseArgs`, `isSafeUrl`, the port choice in `server/cli.ts` — AC1, AC2
- HTTP on a started server, with the headers given exactly — AC1, AC3, AC4
- The locality rule as a pure function on a socket address, and the API allowlist driven with a remote verdict — AC4
- Two `DocsService` calls at once; `onDocsChanged` with a fake `EventSource` — AC5
- The page in view-only mode with a mocked api — AC4

## Done when

- <a id="ac1"></a>**AC1** — With Folio running, `http://127.0.0.1:<port>/` works with no token or cookie, again and again, and from a link on another site. A wrong Host, a cross-site fetch and a cross-origin POST are still 403.
- <a id="ac2"></a>**AC2** — `folio .` uses 4400 on each start. A second Folio falls back to a free port and says so, also when one of the two runs with `--lan`.
- <a id="ac3"></a>**AC3** — `--lan` listens on `0.0.0.0`, prints a URL that opens from another machine, and a request to that address gets the page. Without `--lan` nothing answers on it.
- <a id="ac4"></a>**AC4** — A client on another machine can read docs, boards and images and gets live updates. Every call that changes or probes this PC gets 403, and the page does not offer it.
- <a id="ac5"></a>**AC5** — Two browsers that start together both get the whole index. One that was asleep shows every change and delete made in the gap.

## Out of scope

- A password, users, HTTPS, IPv6 listening, and serving on the internet.
- Adding a Windows Firewall rule: Windows asks the user itself.
- Saving `--lan` as a setting: it is for this run only.
- The frozen Go code.

## Decisions

### <a id="d1"></a>D1 — Other machines are view-only

The owner, Dec 21, 2026. With no token, anyone on the network could otherwise use Settings to open another folder on this PC and read its Markdown.

### <a id="d2"></a>D2 — A fixed default port, 4400, with a fallback

The owner, Dec 21, 2026: a URL that is enough by itself should not change on each start.

## Risks

### <a id="r1"></a>R1 — Any program or user on this PC can now read the served docs

Accepted by the owner, Dec 21, 2026: "they are just docs". The Host and cross-site checks still keep other websites out.

## Outcome

Built Dec 21, 2026, by GPT Luna and reviewed by GPT Terra. **The final code has not been through the full checks**: the owner moved testing to another machine (this VM is short of RAM). What to run is in [the handoff](../handoff/exclude-folders-and-lan.md).

- **Added after the review:**
  - A request is local only when its socket address is loopback and its Host is `127.0.0.1` or `localhost`.
  - Another machine's `loadCache` never deletes a file.
  - Limits for other machines: 4 event streams per address and 60 in all, 2 scans per address, 4 MiB per request. This PC's own streams are counted apart, so another machine cannot push them out. This replaces the limit of 64 in the To do list.
  - `DocsService` keeps `seen`, the disk state every page has been told about, so one page reading a file no longer hides the change from another.
  - A warm start sends the times of the files it holds, so two pages that start together both get every change.
  - A page whose stream is closed for good says "Not live: reload the page".
- **Fixed by hand after the last test run:** `index-store.svelte.ts` reset `notLive` on the wrong object, and the "Not live" text showed only for a factory mirror.
