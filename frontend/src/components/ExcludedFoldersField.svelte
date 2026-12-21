<script lang="ts">
  import { onMount } from 'svelte'
  import * as api from '../lib/api'

  let { onchanged }: { onchanged?: () => void } = $props()

  let folders = $state<string[]>([])
  let typed = $state('')
  let error = $state<string | null>(null)
  let busy = $state(false)
  let loaded = $state(false)

  onMount(() => {
    void api
      .getExcludedFolders()
      .then((saved) => {
        folders = saved
        loaded = true
      })
      .catch((err) => {
        error = err instanceof Error ? err.message : String(err)
      })
  })

  async function save(next: string[], clearInput: boolean) {
    if (!loaded || busy) return
    busy = true
    error = null
    try {
      folders = await api.setExcludedFolders(next)
      if (clearInput) typed = ''
      onchanged?.()
    } catch (err) {
      error = (err instanceof Error ? err.message : String(err)).replace(/^excluded folders: /, '')
    } finally {
      busy = false
    }
  }

  function add() {
    if (!loaded || busy) return
    const value = typed.trim()
    if (value) void save([...folders, value], true)
  }
</script>

<div>
  <label class="lbl" for="excluded-folders-input">Excluded folders</label>
  <form class="row" onsubmit={(e) => (e.preventDefault(), add())}>
    <input
      id="excluded-folders-input"
      class="inp mono"
      style="flex:1;min-width:0"
      spellcheck="false"
      aria-label="Folder name or path"
      aria-describedby="excluded-folders-hint"
      placeholder="archive or modules/old"
      bind:value={typed}
      disabled={!loaded || busy}
      onkeydown={(e) => {
        if (e.key === 'Enter' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) e.stopPropagation()
      }}
    />
    <button type="submit" class="btn" disabled={!loaded || busy || !typed.trim()}>Add</button>
  </form>
  {#if folders.length > 0}
    <div class="chips" aria-label="Excluded folders list">
      {#each folders as folder (folder)}
        <span class="chip">
          <span class="mono">{folder}</span>
          <button
            type="button"
            class="remove"
            aria-label="Remove {folder}"
            title="Remove {folder}"
            disabled={!loaded || busy}
            onclick={() => void save(folders.filter((entry) => entry !== folder), false)}
          >
            ×
          </button>
        </span>
      {/each}
    </div>
  {/if}
  {#if error}
    <div class="hint" role="alert" style="margin-top:6px;color:var(--s-block)">{error}</div>
  {/if}
  <div id="excluded-folders-hint" class="hint" style="margin-top:6px;line-height:1.5">
    A name such as <span class="mono">archive</span> excludes every folder with that name. A path such as
    <span class="mono">modules/old</span> excludes only that folder. Saved on this computer, not in the repo.
  </div>
</div>

<style>
  .lbl {
    display: block;
    margin-bottom: 6px;
    font-size: 12px;
    font-weight: 500;
  }
  .row {
    display: flex;
    gap: 8px;
  }
  .btn {
    height: 32px;
    padding: 0 12px;
    border: 1px solid var(--line2);
    border-radius: 7px;
    background: var(--card);
    color: var(--fg);
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
  }
  .btn:hover,
  .remove:hover {
    border-color: var(--fg3);
  }
  .inp {
    height: 32px;
    box-sizing: border-box;
    padding: 0 10px;
    border: 1px solid var(--line2);
    border-radius: 7px;
    background: var(--card);
    color: var(--fg);
    font-size: 12px;
    outline: none;
    user-select: text;
  }
  .inp:focus {
    border-color: var(--acc);
    outline: 2px solid var(--sel);
  }
  .mono {
    font-family: var(--font-mono);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-height: 28px;
    padding: 0 4px 0 9px;
    border: 1px solid var(--line2);
    border-radius: 7px;
    background: var(--sel);
    color: var(--fg);
    font-size: 12px;
  }
  .remove {
    width: 20px;
    height: 20px;
    border: 1px solid transparent;
    border-radius: 5px;
    background: transparent;
    color: var(--fg2);
    font-size: 15px;
    line-height: 1;
    cursor: pointer;
  }
  .hint {
    margin-top: 5px;
    font-size: 11.5px;
    color: var(--fg3);
  }
</style>
