import { useSyncExternalStore } from 'react'

/** Store mínimo en memoria (reemplaza al backend mientras no exista). */
export function createStore<T>(initial: T) {
  let state = initial
  const subs = new Set<() => void>()
  return {
    get: () => state,
    set(next: T | ((s: T) => T)) {
      state = typeof next === 'function' ? (next as (s: T) => T)(state) : next
      subs.forEach((f) => f())
    },
    use: () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state),
  }
}
