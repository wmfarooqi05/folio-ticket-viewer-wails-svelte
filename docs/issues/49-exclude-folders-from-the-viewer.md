---
type: build
status: in-review
status_note: "Dec 21, 2026: built; checked in a browser"
waiting_on: null
blocked_by: []
blocked_note: null
related: ["46", "47"]
superseded_by: null
pr: []
cards: []
afk: true
---

# 49 — Exclude folders from the viewer

## Why

The owner, Dec 21, 2026: "We need to include concept of exclude folder. any folder which will be added in exclude will not be rendered. This will require a small UI change in settings popup and backend change."

Since ticket 46 Folio reads the whole opened folder, so vendored docs, fixtures and archives reach the tree and the boards, and there is no way to take one out.

## Desired behaviour

- Settings › Docs folder has an **Excluded folders** field: a box with an Add button, and each excluded folder as a chip that can be removed. Add and remove save at once and rebuild the index, like Map files.
- An excluded folder, with everything beneath it, is gone from the tree, boards, graph, search, Waiting on and Open questions. The server does not walk it, watch it for changes, read a file in it, or serve an image from it. A link into it behaves like a link to a missing file.
- Removing the entry brings the folder back.

## To do

- [x] The rule, in `server/paths.ts`: an entry without `/` matches every folder of that name at any depth; an entry with `/` matches that one folder, counted from the opened docs folder. Both match in any case, and only whole path parts (`arch` does not match `archive`). A `.md` file is never matched by its own name, only by its folders.
- [x] The setting: the extra key `excludedFolders` in `settings.json` through `ShellService`, built like `mapFiles` (ticket 47): the key is written only when the list is not empty, and a bad saved value gives a load warning and an empty list. Own calls `getExcludedFolders` and `setExcludedFolders`, not part of `getConfig`. The desktop stub (`backend-wails.ts`) returns an empty list and refuses to set, as it does for map files.
- [x] Normalise: trim, `\` to `/`, drop a leading `./` and trailing `/`, drop repeats in any case. Refuse with a clear message: more than 50 entries, over 200 characters, an absolute path or drive, `.` or `..` parts, control characters, and `< > : " | ? *`.
- [x] `Roots` carries the list. `sameRoots`, the cache envelope and `loadCache` compare it, so a changed list is a cache miss and a scan already running with the old list is superseded.
- [x] Applied in the walk, the watcher (a changed file, a new folder, `walkNew`, `judge`), `readFile`, `readBatch`, `vscodeUrl` and `/doc/` images. Reads check both the asked-for path and the real path relative to the real docs root, so a Windows short name, a trailing dot or a link does not get around it. One path in an excluded folder in `readBatch` counts as missing; it does not fail the batch.
- [x] An excluded folder wins over a docs root chosen in Settings, a hidden one included.
- [x] The Settings field: `components/ExcludedFoldersField.svelte`, web mode only, beside Map files, in the same style. Its hint says how a name and a path differ, and that it is saved on this computer, not in the repo.
- [x] Docs: the root `README.md`, the package `README.md`, the `--help` text for the folder, and an `Unreleased` entry in `CHANGELOG.md`.

## Seams

- `ShellService.getExcludedFolders` / `setExcludedFolders` and the settings file — AC3
- `DocsService` scan, watcher, `readFile`, `readBatch`, `loadCache` on a real temp folder — AC1, AC2, AC4
- `GET /doc/…` on a started server — AC2
- `ExcludedFoldersField.svelte` with a mocked api — AC3

## Done when

- <a id="ac1"></a>**AC1** — With `archive` excluded, no file under any `archive` folder at any depth is in the index; with `modules/old` excluded, only that folder is gone and `other/modules/old` stays.
- <a id="ac2"></a>**AC2** — A file or image in an excluded folder cannot be read through any call or route, and an edit or a new file in one sends no change event.
- <a id="ac3"></a>**AC3** — Adding and removing an entry in Settings rebuilds the view at once and lasts over a restart. A bad entry shows its message and saves nothing.
- <a id="ac4"></a>**AC4** — A restart with a changed list does not show the old cached index.

## Out of scope

- Glob patterns, `.gitignore` and a command-line flag.
- Excluding single files.
- A different list per opened folder: the list is per computer, like map files.
- The frozen Go code.
- Files in the evidence folder: they are listed by a ticket and have their own rules (ticket 39).

## Decisions

### <a id="d1"></a>D1 — A name matches at any depth, a path matches one folder

The owner, Dec 21, 2026, chose this over exact paths only: `archive` takes out every folder of that name, `modules/old` only that one.

## Outcome

Built Dec 21, 2026, by GPT Luna and reviewed by GPT Terra.

- **The rule:** `isExcludedPath` in `server/paths.ts`, used by the walk, the watcher, every read, `/doc/` images, `vscodeUrl` and the folder chips in Settings.
- **Found in review and fixed:** a rebuild during a scan could lose files or save the old index under the new list; the open document stayed on screen; Add before the list had loaded could overwrite it; Esc did not close Settings from the field.
- **Found in a browser and fixed:** with more than 100 files, adding an exclusion cleared an open document that still existed, because partial indexes were judged as complete.
- **Not done, on purpose:** one watcher per folder (the watcher still covers the whole root, and events from an excluded folder are dropped before any file is touched), and a separate cache for the retired desktop app.
- **Checked** in headless Edge on a scratch folder of about 300 files: add by Enter, a refused entry, Esc, the open document kept or cleared, a restart, and remove (AC1, AC3, AC4). AC2 is proven by `excluded-folders.test.ts` and `excluded-folders-http.test.ts`.
- **Known limit:** another tab that is already open keeps the old view until it is reloaded.
