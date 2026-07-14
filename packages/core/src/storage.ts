/*
 * discord-typed — modern, type-safe Discord framework
 * Copyright (C) 2026 naruko_hstk
 * Copyright (C) 2026 Anthropic, PBC
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import {
  createStorage as createUnstorageStorage,
  prefixStorage,
  type Driver,
  type Storage,
  type StorageValue,
} from "unstorage"
import memoryDriver from "unstorage/drivers/memory"

export type { Driver, Storage, StorageValue }

// ── Global singleton ─────────────────────────────────────────────────────────

let _globalStorage: Storage | null = null

/**
 * Wire up the process-wide storage instance.
 * Called by `startApp()` before any user code runs.
 * @internal
 */
export function setGlobalStorage(storage: Storage): void {
  _globalStorage = storage
}

function getGlobalStorage(): Storage {
  // Lazily initialise with memory driver so tests / standalone scripts work
  // without calling startApp() first.
  _globalStorage ??= createUnstorageStorage({ driver: memoryDriver() })
  return _globalStorage
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Return a namespace-scoped view of the global storage.
 *
 * All keys written through this instance are prefixed with `<namespace>:`,
 * keeping different concerns isolated without requiring separate stores.
 *
 * **Per-guild pattern:**
 * ```ts
 * const storage = useStorage(`guild:${guildId}`)
 * await storage.setItem("coins", 100)
 * // Stored as  "guild:987654321:coins"
 * ```
 *
 * **Global (no prefix):**
 * ```ts
 * const storage = useStorage()
 * await storage.setItem("global:counter", 0)
 * ```
 */
export function useStorage(namespace?: string): Storage {
  const base = getGlobalStorage()
  return namespace ? prefixStorage(base, namespace) : base
}

/**
 * Create a standalone storage instance, independent of the global singleton.
 * Useful for testing or for features that manage their own isolated store.
 */
export function createStorage(driver?: Driver): Storage {
  const resolvedDriver: Driver = driver ?? (memoryDriver() as Driver)
  return createUnstorageStorage({ driver: resolvedDriver })
}
