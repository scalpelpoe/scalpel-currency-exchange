import type { PriceEntry } from '@scalpelpoe/plugin-sdk'

/** Ninja-derived category slugs that are NOT currency-like: uniques (any
 *  `unique*` slug), gems, divination cards, base types, maps, enchants, and the
 *  per-item PoE1 families (Valdo maps, imbued gems, Forbidden jewels, temples,
 *  Scrying Orb areas, corpses, viscera, flasks, ...).
 *  Everything else the host prices — fragments, scarabs, essences, fossils,
 *  resonators, oils, catalysts, delirium orbs, vials, omens, tattoos, … — is
 *  treated as currency-like and offered in the pickers. Slugs are normalized
 *  (lowercased, non-alphanumerics stripped) so this matches whether the host
 *  emits kebab-case ('divination-card') or PascalCase ('DivinationCard'). */
const EXCLUDED = new Set([
  'skillgem',
  'clusterjewel',
  'divinationcard',
  // PoE1's host slug is plural ('divination-cards').
  'divinationcards',
  'basetype',
  'map',
  'blightedmap',
  'blightravagedmap',
  'helmetenchant',
  'beast',
  'valdomap',
  'scourgedmap',
  'imbuedgem',
  'forbiddenjewel',
  'incursiontemple',
  'scryingorb',
  'corpse',
  'viscera',
  'flask',
  'shrinebelt',
  'memory',
  'coffin',
])

/** What a priced item is, as far as the pickers care: plain currency-like, a
 *  unique, or a divination card. Uniques and div cards are offered in the From
 *  picker only (you price them in currency, never price currency in them). */
export type ItemKind = 'currency' | 'unique' | 'divination'

function normalize(category: string): string {
  return category.toLowerCase().replace(/[^a-z0-9]/g, '')
}

/** Whether a price entry's category slug counts as a currency-like item the
 *  pickers should list. Exclusion-based so new currency-ish categories are
 *  included by default; only the known non-currency families are dropped. */
export function isCurrencyLike(category: string): boolean {
  const c = normalize(category)
  if (c.startsWith('unique')) return false
  return !EXCLUDED.has(c)
}

/** The picker kind of a category, or null when it isn't offered at all. */
export function itemKind(category: string): ItemKind | null {
  const c = normalize(category)
  if (c.startsWith('unique')) return 'unique'
  if (c === 'divinationcard' || c === 'divinationcards') return 'divination'
  return isCurrencyLike(category) ? 'currency' : null
}

/** Kind of a named item per the price index; 'currency' when unpriced. */
export function kindOf(index: Map<string, PriceEntry> | undefined, name: string): ItemKind {
  const e = index?.get(name)
  return (e && itemKind(e.category)) ?? 'currency'
}

/** Narrow a full price snapshot to the currency-like rows. */
export function currencyLikeEntries(entries: PriceEntry[]): PriceEntry[] {
  return entries.filter((e) => isCurrencyLike(e.category))
}

/** Narrow a full price snapshot to every row a picker offers: currency-like,
 *  uniques, and divination cards. */
export function pickerEntries(entries: PriceEntry[]): PriceEntry[] {
  return entries.filter((e) => itemKind(e.category) !== null)
}
