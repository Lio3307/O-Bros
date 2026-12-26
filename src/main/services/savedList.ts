import { app } from 'electron'
import { join } from 'node:path'
import { readJsonIfExists, writeJson } from './fileSystem'

export interface SavedList<Item> {
  load: () => Promise<Item[]>
  change: (update: (items: Item[]) => Item[]) => Promise<void>
  save: () => void
}

export function createSavedList<Item>(fileName: string, readItems: (saved: unknown) => Item[], keepNewest: (items: Item[]) => Item[]): SavedList<Item> {
  let items: Item[] = []
  let loading: Promise<void> | null = null
  let saving: Promise<void> = Promise.resolve()
  const filePath = () => join(app.getPath('userData'), fileName)

  async function load(): Promise<Item[]> {
    loading ??= readJsonIfExists<unknown>(filePath())
      .catch(() => null)
      .then((saved) => {
        items = keepNewest(readItems(saved))
      })
    await loading
    return items
  }

  function save(): void {
    const snapshot = items
    saving = saving.then(() => writeJson(filePath(), snapshot)).catch(() => undefined)
  }

  async function change(update: (items: Item[]) => Item[]): Promise<void> {
    await load()
    items = keepNewest(update(items))
    save()
  }

  return { load, change, save }
}
