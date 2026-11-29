import type { PriceEntry } from '@scalpelpoe/plugin-sdk'
import { itemKind } from './currency-like'

/** A picker row. `variant` is ninja's variant label (newer hosts only);
 *  `baseName` is set on a split-out unique variant ("Mageblood (5 Flasks)") and
 *  holds the real item name for icon lookups. */
export type PickerEntry = PriceEntry & { variant?: string; baseName?: string }

/** Variants worth at least this many divines get their own picker row. */
export const VARIANT_MIN_DIVINE = 1

const LINKS = /^\d+L$/i

/** Split uniques whose ninja variants matter (Mageblood 2-5 Flasks, Voices
 *  passives, Foulborn mod combos) into their own "Name (Variant)" rows.
 *
 *  - Link tokens ("5L", "6L") are dropped: socket links aren't a variant here,
 *    and rows that differ only by links collapse to the cheapest (unlinked).
 *  - The base type ninja appends last is dropped when every row shares it, and
 *    kept as the label when it's what tells the variants apart.
 *  - Only variants worth VARIANT_MIN_DIVINE or more are listed; if none (or
 *    only one) qualify, the unique stays a single row at its cheapest price.
 *
 *  Non-unique rows and uniques without variant data pass through unchanged. */
export function expandUniqueVariants(entries: PickerEntry[]): PickerEntry[] {
  const out: PickerEntry[] = []
  const groups = new Map<string, PickerEntry[]>()
  for (const e of entries) {
    if (itemKind(e.category) !== 'unique' || !e.variant) {
      out.push(e)
      continue
    }
    const g = groups.get(e.name)
    if (g) g.push(e)
    else groups.set(e.name, [e])
  }

  for (const [name, rows] of groups) {
    const tokens = rows.map((r) =>
      (r.variant ?? '')
        .split(',')
        .map((t) => t.trim())
        .filter((t) => t && !LINKS.test(t)),
    )
    const last = tokens[0]?.[tokens[0].length - 1]
    const sharedBase = last !== undefined && tokens.every((t) => t.length > 0 && t[t.length - 1] === last)
    const byKey = new Map<string, PickerEntry>()
    rows.forEach((r, i) => {
      const key = (sharedBase ? tokens[i].slice(0, -1) : tokens[i]).join(', ')
      const prev = byKey.get(key)
      if (!prev || r.chaosValue < prev.chaosValue) byKey.set(key, r)
    })

    const important = [...byKey].filter(([, r]) => r.divineValue == null || r.divineValue >= VARIANT_MIN_DIVINE)
    if (byKey.size < 2 || important.length < 2) {
      const cheapest = [...byKey.values()].reduce((a, b) => (b.chaosValue < a.chaosValue ? b : a))
      out.push(cheapest)
      continue
    }
    for (const [key, r] of important) {
      out.push(key ? { ...r, name: `${name} (${key})`, baseName: name } : r)
    }
  }
  return out
}

/** The real item name behind a picker name, for icon lookups. */
export function iconNameOf(index: Map<string, PickerEntry> | undefined, name: string): string {
  return index?.get(name)?.baseName ?? name
}
