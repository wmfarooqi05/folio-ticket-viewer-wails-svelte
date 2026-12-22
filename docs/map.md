---
status: active
card: null
superseded_by: null
---

# Ticket viewer — Wayfinder Map

Label: wayfinder:map
Charted: Nov 19, 2026.
Source: owner: "we just need a simple ui where i can read my file based tickets"; "i want this to be very light"; v1 scope "Everything in §7" of [the handoff](handoff/handoff.md).

## Destination

A build-ready spec for a **read-only Wails desktop ticket viewer** (Go backend, plain-HTML/JS frontend): parser contract, UI design, rendering and index strategy, and a build order. Reached when no decision remains before someone starts coding. This map plans; it does not build the viewer.

Reached when:
- The Wails shell is confirmed light enough (RAM measured) and its version and frontend approach are chosen.
- The UI design is locked from a mockup.
- The parser and index shape are decided, with a fixture corpus to test against.

## Notes

- **Repo (owner, Nov 20, 2026):** [wmfarooqi05/folio-ticket-viewer-wails-svelte](https://github.com/wmfarooqi05/folio-ticket-viewer-wails-svelte), private. Go module path: `github.com/wmfarooqi05/folio-ticket-viewer-wails-svelte`.
- **Releasing (Nov 21, 2026):** every npm update after 0.1.0 follows [releasing.md](releasing.md): version bump and checks in the PR, then tag, then the `publish-npm` workflow.
- **Badges and trust signals (Nov 21, 2026):** [credibility.md](credibility.md): what each badge proves, where it stands, and the order to get them (npm provenance comes with 0.1.1).
- **Source of truth for conventions:** [conventions.md](handoff/conventions.md) (CONVENTIONS) and [handoff.md](handoff/handoff.md) §1–3 (what it parses), §7 (what it shows).
- **The real ticket repo is not on this PC.** The viewer owns its parser, written from the conventions and the legacy-fallback table. Keep it one self-contained module so it can move into the other repo as `scripts/tickets/lib.mjs` later.
- **Stack (owner, decided Nov 19, 2026):** Wails **v3.1.0** (stable; pins are in [01](issues/01-wails-shell.md)). Go backend (file walk, `fsnotify`, config) exposed as typed Wails services, so v3 generates TypeScript bindings into `frontend/bindings/`. WebView2 frontend. Very low RAM is the priority. Electron was ruled out. A Node/Vite build step is fine, because it costs nothing at runtime.
- **Frontend framework (owner, decided Nov 19, 2026):** **Svelte 5 + Tailwind.** React and Preact are out. Reasons: smaller runtime, fine-grained updates. Confirmed working in 01.
- **Desktop feel:** `user-select: none` on chrome only (buttons, tree, toolbar). Document content and header-card values (IDs, PR numbers, paths) stay selectable. Native dialogs for the folder picker.
- **Parser stays TypeScript** with no React or DOM imports, compiled to plain JS, so it can move into the other repo as `lib.mjs`. Go does no parsing.
- **v1 scope (owner):** everything in handoff §7. The dependency graph comes last.
- **Ticket format:** these tickets follow the conventions they describe (frontmatter, `NN-slug.md`).
- **Design:** Folio, Indigo theme, including motion. The build spec is [03-design-spec.md](assets/03-design-spec.md), amended by [03](issues/03-ui-design.md)'s decisions.

## Order

**Planning destination reached on Nov 20, 2026.** Decisions 01–07 are closed. The build runs as slices 08–15 on the scaffolded app.

1. **Merged Nov 20, 2026:** 08–14. 08 is done; 09–14 wait on the owner's checks in the app (see each ticket's `status_note`).
2. **Merged Nov 20, 2026:** 15 (budgets, RAM check, installer config). The installer build and the VM run wait on the owner.
3. **Company VM (decided Nov 20, 2026):** Folio goes there as a public npm package, `npx folio-issues-kanban-viewer --docs <path>` (22). Now: 24 (Node web mode, published to npm), then 23 (first run on the VM). Security work for the desktop exe and both backends: 16, 17, 18 in any order, then 19 (focused review, which also covers the Node server).

## Tickets

<!-- tickets:begin view=kanban -->
| # | Ticket | Type | Blocked by | Waiting on | Status | PR |
|---|---|---|---|---|---|---|
| 01 | [Wails v3 + Svelte shell: confirm it builds, measure RAM](issues/01-wails-shell.md) | spike | — | — | done — decided Nov 19, 2026: stack confirmed; RAM tuning moved to 07 | — |
| 02 | [Build a fixture corpus from the conventions](issues/02-fixture-corpus.md) | task | — | — | done — corpus built Nov 19, 2026: 64 tickets, 78 files | — |
| 03 | [Lock the UI design from the mockup](issues/03-ui-design.md) | decision | — | — | done — decided Nov 19, 2026 (owner): Folio mockup, Indigo theme | — |
| 04 | [Parser module contract](issues/04-parser-contract.md) | decision | [02](issues/02-fixture-corpus.md) | — | done — decided Nov 19, 2026 (owner) | — |
| 05 | [Go/JS split, index cache and refresh](issues/05-index-cache-refresh.md) | decision | [01](issues/01-wails-shell.md) | — | done — decided Nov 20, 2026 (owner) | — |
| 06 | [Rendering pipeline and file-size budget](issues/06-rendering-and-size-budget.md) | decision | [01](issues/01-wails-shell.md) | — | done — decided Nov 20, 2026 (owner) | — |
| 07 | [Can WebView2 be tuned well below 240 MB?](issues/07-webview2-tuning.md) | spike | — | — | done — decided Nov 20, 2026 (owner): GPU-off flags applied, B is about 160 MB | — |
| 08 | [Parser passes the fixture oracle](issues/08-parser.md) | build | — | — | done — merged Nov 20, 2026: 192 tests green, cold 1,000-file build about 25-42 ms | — |
| 09 | [Cache, warm start and live refresh](issues/09-cache-and-live-refresh.md) | build | [08](issues/08-parser.md) | owner | blocked — merged Nov 20, 2026; waiting on the owner: AC1 timings on the slow VM, and a live-refresh check in the app | — |
| 10 | [Document view: rendering, header card, tree and theme](issues/10-document-view.md) | build | [08](issues/08-parser.md) | owner | blocked — merged Nov 20, 2026; waiting on the owner: check the real exe once (CSP vs Wails IPC, pulse, theme fade, long scroll) | — |
| 11 | [Right side panel: link targets, fragments and back stack](issues/11-side-panel.md) | build | — | owner | blocked — merged Nov 20, 2026; waiting on the owner's check of the panel in the app | — |
| 12 | [Views: Waiting on, Board and Open questions](issues/12-cross-space-views.md) | build | [08](issues/08-parser.md) | owner | blocked — merged Nov 20, 2026; waiting on the owner's UI check in the app (AC2) | — |
| 13 | [Settings dialog and first-run flow](issues/13-settings-dialog.md) | build | — | owner | blocked — merged Nov 20, 2026; AC1 (five states match the mockup) and AC2 (first run through the UI) wait on the owner's check in the app | — |
| 14 | [Dependency graph, Mermaid and syntax highlighting](issues/14-graph-mermaid-highlight.md) | build | [10](issues/10-document-view.md), [12](issues/12-cross-space-views.md) | owner | blocked — merged Nov 20, 2026; waiting on the owner's look at Graph mode in the app; RAM re-measured in 15 | — |
| 15 | [Budgets enforced, installer, v1 release](issues/15-budgets-and-packaging.md) | build | — | — | superseded — superseded by ticket 26 (Nov 20, 2026): the desktop app is retired, so the owner checks that were waiting here (installer build, clean-profile install, VM run of the exe) are no longer needed. The code is frozen, not deleted. | — |
| 16 | [Harden the WebView2 host](issues/16-webview2-host-hardening.md) | build | — | — | superseded — superseded by ticket 26 (Nov 20, 2026): the desktop app is retired, so the WebView2 hand checks (right-click, F12, copy button), the NSIS install/uninstall and the upstream Wails issue are no longer needed. The code is frozen, not deleted. | — |
| 17 | [Reproducible build and CI release](issues/17-reproducible-ci-release.md) | build | — | — | done — v0.1.0 tagged at 88f480e (Nov 21, 2026); CI and local builds give the same tarball hash | — |
| 18 | [Input and data hardening](issues/18-input-and-data-hardening.md) | build | — | — | done — merged Nov 20, 2026; ticket 26 (Nov 20, 2026) retired the desktop app. Of the six hand checks that were waiting on the owner, 1-3 and 6 (UNC pick, Clear data across a restart, NSIS uninstall prompt, the bench exe and task desktop:ram) are desktop-only and no longer needed. 4 (a hand-edited bad field) and 5 (a 6 MB .md shown as too large) behave the same in web mode and are covered by the Node settings tests and Tree.test.ts. | — |
| 19 | [Focused security review](issues/19-security-review.md) | verify | — | — | done — merged Nov 21, 2026; the owner accepted the residual risks; finding 4 fixed afterwards | — |
| 20 | [Find out what company IT allows](issues/20-company-it-requirements.md) | task | — | — | dropped — Nov 20, 2026 (owner): Node and npm are installed and used daily on the VM; Folio goes there as an npm package (24), so there is nothing to ask IT | — |
| 21 | [Code signing: whether and how](issues/21-code-signing.md) | decision | — | — | dropped — Nov 20, 2026 (owner): no exe goes to the company VM; the desktop exe runs only on the owner's PC | — |
| 22 | [How Folio reaches the company VM](issues/22-distribution-channel.md) | decision | — | — | done — decided Nov 20, 2026 (owner): a public npm package, run with npx | — |
| 23 | [First run on the company VM](issues/23-first-company-vm-install.md) | verify | [24](issues/24-node-web-mode.md) | — | open | — |
| 24 | [Web mode: a zero-dependency Node server](issues/24-node-web-mode.md) | build | — | — | done — published Nov 21, 2026 as folio-issues-kanban-viewer 0.1.0 (ticket 27) | — |
| 25 | [Any docs layout, and choosing the docs roots in Settings](issues/25-generic-docs-layout.md) | build | — | owner | blocked — merged Nov 20, 2026; waiting on the owner: open E:\projects\ticket_ui in web mode (folio --app, AC1 by hand). The desktop half of that check is no longer needed: ticket 26 (Nov 20, 2026) retired the desktop app. | — |
| 26 | [Retire the Go desktop app, keep the code](issues/26-retire-the-desktop-app.md) | build | — | owner | blocked — merged Nov 20, 2026; waiting on the owner: AC3 by eye (folio --app --docs E:\projects\ticket_ui) | — |
| 27 | [Get the npm package ready for its first publish](issues/27-npm-publish-prep.md) | build | — | — | done — folio-issues-kanban-viewer 0.1.0 published Nov 21, 2026 and checked with npx | — |
| 28 | [GitHub recognises the licence, the About box is filled in, both READMEs show badges](issues/28-repo-basics-and-badges.md) | build | — | — | done — merged Nov 21, 2026 (PR 3) | — |
| 29 | [OpenSSF Scorecard: a workflow, a published score and a badge](issues/29-openssf-scorecard.md) | build | — | — | done — score 6.8 on Nov 21, 2026; the rest rises with time, 0.1.1 (31) and the badge (32) | — |
| 30 | [Protect main with a ruleset](issues/30-protect-main.md) | task | — | — | done — ruleset active Nov 21, 2026 | — |
| 31 | [Release 0.1.1 through the workflow, with npm provenance](issues/31-first-provenance-release.md) | build | — | owner | blocked — paused by the owner Nov 21, 2026: 0.1.1 published with provenance; only AC3 (disallow tokens) is left | — |
| 32 | [OpenSSF Best Practices badge ("passing" level)](issues/32-best-practices-badge.md) | task | — | — | done — passing, Nov 21, 2026 (project 16975) | — |
| 33 | [The `needs-verification` status and column, and the branch badge](issues/33-needs-verification-status-and-branch-badge.md) | build | — | — | done — Nov 22, 2026: merged in PR 10 | 10 |
| 34 | [A docs root under `.git`, and a mirror rewritten by renames](issues/34-mirror-docs-root-under-git.md) | task | — | — | done — Nov 22, 2026: merged in PR 10; the same-ms rename gap it found is fixed | 10 |
| 35 | [Parse the factory's board block (v1)](issues/35-factory-board-block-parser.md) | build | — | — | done — Nov 22, 2026: merged in PR 10 | 10 |
| 36 | [Serve the evidence, and show it in the ticket view](issues/36-evidence-route-and-panel.md) | build | [38](issues/38-board-verify-styling-rails-and-card.md), [39](issues/39-evidence-route-and-evidence-root.md), [40](issues/40-evidence-panel-in-the-ticket-view.md), [41](issues/41-needs-you-and-mirror-status.md) | — | done — Nov 22, 2026: delivered by 38 to 41, merged in PRs 10 and 11 | 10, 11 |
| 37 | [Close the gaps in the factory board design before building it](issues/37-factory-board-design-gaps.md) | decision | — | — | done — Nov 22, 2026: all ten answered as proposed; the build is tickets 38 to 41 | — |
| 38 | [The board: verify tokens, folding columns, and the card additions](issues/38-board-verify-styling-rails-and-card.md) | build | — | — | done — Nov 22, 2026: merged in PR 10; copy ref checked in a real Edge window | 10 |
| 39 | [The evidence route and the evidence root](issues/39-evidence-route-and-evidence-root.md) | build | [35](issues/35-factory-board-block-parser.md) | — | done — Nov 22, 2026: merged in PR 11 | 11 |
| 40 | [The evidence panel in the ticket view](issues/40-evidence-panel-in-the-ticket-view.md) | build | [38](issues/38-board-verify-styling-rails-and-card.md), [39](issues/39-evidence-route-and-evidence-root.md) | — | done — Nov 22, 2026: merged in PR 11 | 11 |
| 41 | [Needs you, the "to verify" count, and the mirror's live status](issues/41-needs-you-and-mirror-status.md) | build | [38](issues/38-board-verify-styling-rails-and-card.md) | — | done — Nov 22, 2026: merged in PR 11 | 11 |
| 42 | [The evidence panel names each video](issues/42-evidence-panel-names-each-video.md) | build | — | — | in-review — Nov 22, 2026: built; checked in a browser with five videos | — |
| 43 | [The evidence panel groups a round's files by scenario](issues/43-evidence-grouped-by-scenario.md) | build | [42](issues/42-evidence-panel-names-each-video.md) | — | in-review — Nov 22, 2026: built; checked in a browser with three rounds | — |
| 44 | [`folio .`: the docs folder without `--docs`](issues/44-folio-folder-argument.md) | build | — | — | in-review — Nov 22, 2026: built; checked from the built package | — |
| 45 | [Allow the evidence folder from the panel](issues/45-allow-evidence-folder.md) | build | — | — | in-review — Nov 22, 2026: built; one click checked in a browser | — |
| 46 | [Open any folder](issues/46-open-any-folder.md) | build | — | — | in-review — Nov 23, 2026: built | — |
| 47 | [Map files: map.md or README.md, set in Settings](issues/47-map-files.md) | build | — | — | in-review — Nov 23, 2026: built | — |
| 48 | [A quoted folder that ends in a backslash](issues/48-quoted-folder-backslash.md) | bug | — | — | in-review — Nov 23, 2026: fixed | — |
| 49 | [Exclude folders from the viewer](issues/49-exclude-folders-from-the-viewer.md) | build | — | — | in-review — Dec 21, 2026: built; checked in a browser | — |
| 50 | [Open by URL alone, and serve on the local network](issues/50-open-by-url-alone-and-serve-on-the-local-network.md) | build | [49](issues/49-exclude-folders-from-the-viewer.md) | — | in-review — Full checks pass on the final code; LAN, port fallback and live updates probed over HTTP | — |
<!-- tickets:end -->

## Decisions so far

- [Build a fixture corpus from the conventions](issues/02-fixture-corpus.md): 64 fake tickets in `fixtures/docs/`, with `expected.json` as the parser oracle and 21 legacy-rule ambiguities for the parser contract.
- [Parser module contract](issues/04-parser-contract.md): a pure TS module taking `{path, text, mtime}` records. It narrows the superseded rule, lets "merged" win, infers `waiting_on` for legacy tickets, and normalises typography only. No Web Worker in v1.
- [Wails v3 + Svelte shell](issues/01-wails-shell.md): the stack works on Wails v3.1.0 (stable). Idle cost is about 240 MB private, about 90% WebView2, so tuning goes to 07 before accepting it.
- [Lock the UI design from the mockup](issues/03-ui-design.md): Folio, Indigo theme, with motion kept. Geist fonts bundled, ages taken from mtime, map modes Doc/Board/Graph, no diagnostics panel in v1.
- [Go/JS split, index cache and refresh](issues/05-index-cache-refresh.md): Go stats, reads and watches, and JS holds the only index. A Go-owned JSON cache paints instantly on a warm start, with a debounced, stat-judged refresh. An **in-app Settings dialog behind a gear button** covers the repo root, the ADO and PR URLs and the theme, built to be extended.
- [Rendering pipeline and file-size budget](issues/06-rendering-and-size-budget.md): markdown-it joined to the parser by line, an allowlist sanitiser (no DOMPurify), lazy Mermaid and lazy highlight.js, a hand-rolled SVG graph. Initial JS ≤ 120 KB gzip, RAM ≤ B + 15 MB.
- [Can WebView2 be tuned well below 240 MB?](issues/07-webview2-tuning.md): GPU off cuts idle private memory from about 236 MB to about 160 MB (B), applied in `main.go`. No single-process mode, and no patched Wails for the Low memory target.

## Not yet specified

- **Upstream amendments:** D2 to D5 in ticket 04 change handoff §3. Someone has to carry them into the other repo's CONVENTIONS and the handoff when the parser moves there.
- **Distribution beyond the owner's VM:** whether anyone else installs Folio, and how to handle machines without WebView2. 15 covers only the NSIS installer for the owner.

## Out of scope

- Writing or editing tickets from the viewer (read-only by design).
- Part A of the handoff: the `tickets` CLI, `CONVENTIONS.md` edits, PR template, migrating modules.
- Hosting, auth, a database, GitHub Issues or Azure DevOps boards.

## Risks

### <a id="r1"></a>R1 — Wails may be heavier or rougher than hoped
**Closed 2026-11-20:** 07 cut idle private memory to about 160 MB with GPU-off flags. Tuned Edge `--app` reaches about 125 MB, so it remains a fallback if the real UI blows the budget.

## Open questions (owner)

### <a id="q1"></a>Q1 — Which browser do you use for this?
**Dropped 2026-11-19:** the stack is Wails, so the browser no longer matters.
