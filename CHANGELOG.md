# Changelog

What changed for users in each release of [`folio-issues-kanban-viewer`](https://www.npmjs.com/package/folio-issues-kanban-viewer). Versions follow [Semantic Versioning](https://semver.org) (while it is 0.x, a breaking change raises the minor number). Each release's files, checksums and provenance are on [GitHub Releases](https://github.com/wmfarooqi05/folio-ticket-viewer-wails-svelte/releases).

Each entry has a **Security** line. It names every publicly known vulnerability fixed in that release, with its advisory or CVE, or says there were none.

## 0.1.5 — 2026-12-23

- **Open by URL; optional LAN access** (ticket 50): local links work repeatedly without a token or cookie. Folio tries port 4400 first, then picks a random free port if it is busy or refused. `--lan` prints network URLs and lets other devices read the opened docs, images and live updates; they cannot change settings, choose another folder or write the cache. This changes the security model: anyone on this PC can open the URL, and anyone on the local network can read the docs when `--lan` is used. Host and cross-site checks remain; Windows Firewall may ask once.
- **Excluded folders** (ticket 49): Settings can hide a folder name at any depth or one docs-relative folder path from the tree and every view. Excluded files are not watched, read, cached or served as images. Add or remove takes effect at once; the list is saved on this computer, not in the repo.
- **Security:** DOMPurify (used by Mermaid) is updated to 3.5.1, which fixes [GHSA-hrxw-jjj6-2g2j](https://github.com/advisories/GHSA-hrxw-jjj6-2g2j) (high).

## 0.1.4 — 2026-12-01

Folio now reads the whole folder you open, not only its `docs/`, and you can add hidden folders such as `.factory`. The version is a patch number by the owner's choice; it adds features and changes what an opened project shows.

- **The whole folder is read:** `folio <folder>`, `--docs` and the path box read every Markdown file in the folder and its subfolders, except under `node_modules` and folders that start with `.` or `_`. Before, a project showed only its `docs/`, or only `modules/`, `handoffs/` and `patterns/`. A project's `docs/` stays out of space names, so ticket keys are as before; a space under `docs/` with the same name as one outside it is marked `(docs)`.
- **What you may notice:**
  - Markdown in `fixtures/`, `dist/`, `vendor/` and the like now shows too, and its tickets reach the boards and Waiting on.
  - A large project takes longer to scan and watch, and the index cache holds all of its Markdown.
  - A folder saved before this release keeps its old setting until you open it again.
  - Opening a folder selects all of it again, so folders you unticked come back.
  - In Settings, the repo root is the opened folder's parent and the docs folder name is the folder's own.
- **Hidden folders:** type one, such as `.factory`, under Settings › Docs folder, then Add and Save.
  - Each is added on its own: a hidden folder inside it stays skipped until you add it too.
  - It stays added when you open that folder again, and applies to any other folder you open that has one with the same name.
  - "Change folder" to a folder without it forgets it.
  - `node_modules` and folders that start with `_` still can't be added.
- **Security:** no vulnerabilities fixed.

## 0.1.3 — 2026-11-23

Folio now opens any local folder, not only one laid out the Folio way, and a folder's `README.md` can be its board when tickets sit beside it. Nothing changes for folders Folio already opened. The version is a patch number by the owner's choice; it adds features and breaks nothing. One small change in matching: `Map.md` or `MAP.md` now counts as a map too, since names match in any case.

- **Open any folder** (ticket 46): `folio <folder>`, `--docs` and the path box open any local folder. Folio reads its `docs/` when that has Markdown, else the folder itself, and says so in the sidebar; a folder with no Markdown opens empty. Non-folders, network paths and drive roots are still refused.
- **Map files** (ticket 47): a folder's `README.md` is its map (board, graph) when an `issues/` folder of tickets sits beside it. `map.md` still always is, and wins when both are there. Names match in any case. A README.md beside issues/ becomes its space's map, so refs like `x#q1` point at it. Settings › Docs folder › Map files (web mode only) changes the list; it is saved on this computer only.
- **Fixed** (ticket 48): on Windows, a quoted folder that ends in a backslash, such as `'C:\my folder\'`, failed with "that is not a folder", and any option after it was lost. Windows reads `\"` as a literal quote; Folio now drops it and keeps the options.
- **Security:** no vulnerabilities fixed.

## 0.1.2 — 2026-11-22

Folio can now show the work of AI agents from ai-software-factory as it happens: a live board, a status for tickets waiting on your verification, and each ticket's screenshots and videos beside it. Nothing changes for ordinary tickets. It also adds `folio .`. The version is a patch number by the owner's choice; it adds features and breaks nothing.

- **New status: Needs verification.** A ticket with `status: needs-verification` (built, waiting for the owner to check its evidence) gets its own colour and a Board column between Blocked and In review.
- **A status Folio doesn't know** now shows as written on the card and in the header, for example `needs-review`. Before, only "unknown" was shown. The ticket still sits in Open.
- **The factory board block:** Folio reads the generated `<!-- factory:board begin v1 -->` block that ai-software-factory adds to tickets in its mirror. A card shows the ticket's branch.
- **Mirror folders:** `--docs` works for a docs folder inside `.git`, such as the factory's mirror. A file replaced by a rename now always counts as changed, even when it keeps the same size and modified time.
- **The board, as designed** (ticket 38):
  - Needs verification is orchid, with a solid pill and a ringed dot;
  - its cards show what was built, the hint to say "verified" in the agent's chat, and a copy-ref button;
  - on a narrow window, columns fold into rails (Done first), and In progress and Needs verification never fold;
  - long branch names keep their ending;
  - a card that arrives in Needs verification while you watch gets a short ring.
- **Evidence files** (ticket 39): with `--evidence <folder>`, or a folder saved in Settings, Folio serves the screenshots, videos and scenario files a ticket's board block lists. It serves them only from inside that folder, only of those types, and videos can seek. Without a folder, nothing is served.
- **The evidence panel** (ticket 40): a ticket with evidence shows it under its header:
  - the video, playable and seekable;
  - thumbnails that open full size (← → to move, Esc to close);
  - the scenarios and write-up as tabs;
  - the owner's verdict when there is one;
  - the branch and the agent's worktree in the header.
  - It says plainly when the folder can't be read, a file is missing, or no evidence folder is set.
- **Fixed:** numbered and bulleted lists in documents showed no numbers or bullets.
- **Needs you** (ticket 41):
  - Waiting on lists what needs your verification first, with what was built, the evidence, copy ref and how long it has waited;
  - the tree shows "N to verify";
  - on the factory's mirror, the board and footer say "Mirror live · updated 10:14", or "reconnecting";
  - a mirror ticket's age comes from its `Waiting since:` line, and with no such line it shows none.
- **Several videos on a ticket** (ticket 42): the factory records one video per scenario, so each video now shows its scenario above the player, taken from its file name, for example "S1 approve flow" from `pay-05-S1-approve-flow.webm`. A gap separates the players.
- **Evidence by testing round** (ticket 43): when the factory groups a ticket's evidence under `#### S1 — <title>` sub-headings, each round shows together: its heading, its video with the note that the agent checked the screenshots and not the video, then its screenshots.
- **`folio .`** (ticket 44): the docs folder can be given without `--docs`, so `folio .` opens the folder you're in and `folio <path>` any other. `--docs <path>` still works; give the folder once.
- **Allow an evidence folder from the ticket** (ticket 45): with no evidence folder set, a ticket's evidence panel offers its folder and its parents (for every ticket, this project, or this ticket), with the exact path on each button. One click saves it to Settings and shows the evidence. A drive root or network path is never offered.
- **For contributors:** a pull request that changes only docs skips the test and security jobs in CI.
- **Security:** no vulnerabilities fixed.

## 0.1.1 — 2026-11-21

No change to how Folio works. This release brings the new README to the npm page, and it is the first version published by the release workflow, with npm provenance ("Built and signed on GitHub Actions").

- **Package page:** the README now shows badges (npm version, licence, Node, CI, dependencies, size, Socket, OpenSSF Scorecard, OpenSSF Best Practices) and explains the 4.4 MB unpacked size, and links to the changelog, the contribution guide and the issues page.
- **Project:** added `CONTRIBUTING.md` and this changelog. `LICENSE` is now the plain MIT text, so GitHub and npm detect it.
- **Security:** no vulnerabilities fixed.

## 0.1.0 — 2026-11-21

The first release on npm.

- **Run it with `npx folio-issues-kanban-viewer --docs <path>`.** It starts a small server on 127.0.0.1 and opens your browser. It has no dependencies and needs only Node 22 or newer.
- **Read your Markdown tickets.** It shows a tree of the docs folder, each ticket with its status, and a kanban board for a `map.md` plus `issues/` layout. Mermaid diagrams, maths and code highlighting load only when a document uses them.
- **Read-only and local.** It never writes to your docs, only to its own settings file and index cache. The link it prints works once; after that only the browser that used it gets in.
- **Options:** `--docs`, `--port`, `--app` (an Edge app window on Windows), `--no-open`, `--version` and `--help`.
- **Replaces the Windows desktop app** (`folio.exe`), which is retired ([RETIRED.md](RETIRED.md)).
- **Security:** first release, so no vulnerabilities fixed.
