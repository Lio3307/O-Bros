import { useEffect, useState } from 'react'

export function useLoaded<Value>(load: () => Promise<Value>, whenFailed: Value | null, reloadWhenChanged: unknown[] = []): [Value | null, (value: Value) => void] {
  const [value, setValue] = useState<Value | null>(null)

  useEffect(() => {
    let isCurrent = true
    load()
      .then((loaded) => isCurrent && setValue(loaded))
      .catch(() => isCurrent && setValue(whenFailed))
    return () => {
      isCurrent = false
    }
  }, reloadWhenChanged)

  return [value, setValue]
}
