# Handoff: exclude folders, URL-only access and `--lan`

Branch `exclude-folders-and-lan`, Dec 21, 2026. No pull request yet. Tickets: [49](../issues/49-exclude-folders-from-the-viewer.md) and [50](../issues/50-open-by-url-alone-and-serve-on-the-local-network.md).

## State

| Part | State |
|---|---|
| DOMPurify 3.5.1 (security) | Done. All checks passed and `npm audit` showed 0 vulnerabilities. Replaces Dependabot's PR 24 |
| 49, excluded folders | Done. 849 unit and 37 contract tests passed at its commit; checked in headless Edge |
| 50, no token, port 4400, `--lan` | **Written and reviewed, final code not verified.** The builder ran single test files while fixing the review findings. The full suite, the type check, the build and a browser have not run on the final code |

The branch also holds the "Install ai-software-factory" commit from `factory-install`, which was never pushed on its own.

## 1. Run the checks

Node 22 or newer, from the repo root, one at a time:

```
git fetch
git switch exclude-folders-and-lan
npm --prefix frontend ci
node scripts/restore-bindings.mjs
npm --prefix frontend run check
npm --prefix frontend test
npm --prefix frontend run test:contract
npm --prefix frontend run build:web
node scripts/size-check.mjs
npm --prefix frontend audit
```

Expect 0 errors and 0 warnings from `check`. One test listens on `0.0.0.0`, so Windows Firewall may ask once.

Most likely to fail, because they changed last: `src/server/docs.test.ts`, `src/server/security.test.ts`, `src/lib/index-store.test.ts`, `src/components/views/Board.test.ts`, and the contract suite (its change-event cases meet the new `seen` map in `server/docs.ts`).

## 2. Try it by hand

Start it with `node packages/folio-issues-kanban-viewer/folio-web.mjs . --lan` after the build.

- [ ] It prints `http://127.0.0.1:4400/` and one URL per network address.
- [ ] The `127.0.0.1` URL opens in two different browsers, and again after a restart.
- [ ] A second Folio started beside it says 4400 is unavailable and uses another port.
- [ ] From another device, a network URL opens. There is no Settings button, Change folder or Open in VS Code, and Ctrl+, does nothing.
- [ ] On that device, a document with an image shows it, and copying a code block works.
- [ ] With both open, edit, add and delete a `.md` file: both pages follow within about a second.
- [ ] Let the other device sleep, edit a file, wake it: the change appears.
- [ ] Resize the sidebar on the other device: no error, and this PC's width does not change.
- [ ] Without `--lan`, the network URL does not answer.
- [ ] Settings > Docs folder > Excluded folders: add `archive`, then a path, then remove both.

If another device cannot connect, allow Node.js in Windows Firewall for the current network type (Private or Public).

## 3. Known limits

- After a change to Excluded folders, another tab that is already open keeps the old view until it is reloaded.
- A reverse proxy or tunnel on this PC that rewrites the Host to `127.0.0.1` makes its visitors count as local, with Settings. Do not put Folio behind one.
- `--lan` has no password: anyone on the network can read the opened folder.

## 4. Then

1. Fix what fails, and commit on this branch.
2. `factory status "docs 50" in-review --note "..."`, then `factory check`.
3. Open the pull request to `main`; CI runs the same checks. Close PR 24 after the merge.
