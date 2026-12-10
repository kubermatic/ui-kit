/*
 * Copyright 2026 The Kubermatic Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/** Registers for every write, whatever its kind. */
export const ANY_KIND = '*';

export type Refresh = () => void;

export interface Registry {
  /** Registers `refresh` for writes of `kind`, or of any kind with `'*'`. Returns its removal. */
  register: (kind: string, refresh: Refresh) => () => void;
  /**
   * Calls every refresh registered for one of `kinds` or for any kind, each once. A refresh that
   * throws is reported with `console.error` and does not stop the others.
   */
  invalidate: (kinds: readonly string[]) => void;
}

// Entries are wrapped so that registering one function twice yields two removable entries,
// while `invalidate` still calls it once.
type Entry = { refresh: Refresh };

export function createRegistry(): Registry {
  const byKind = new Map<string, Set<Entry>>();
  const anyWrite = new Set<Entry>();

  return {
    register(kind, refresh) {
      let set = anyWrite;
      if (kind !== ANY_KIND) {
        set = byKind.get(kind) ?? new Set();
        byKind.set(kind, set);
      }
      const entry: Entry = { refresh };
      set.add(entry);
      return () => {
        set.delete(entry);
        if (set !== anyWrite && set.size === 0 && byKind.get(kind) === set) byKind.delete(kind);
      };
    },
    invalidate(kinds) {
      const due = new Set<Refresh>();
      for (const { refresh } of anyWrite) due.add(refresh);
      for (const kind of kinds) for (const { refresh } of byKind.get(kind) ?? []) due.add(refresh);
      for (const refresh of due) {
        try {
          refresh();
        } catch (error) {
          console.error(error);
        }
      }
    },
  };
}
