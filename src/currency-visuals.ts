import { RARITY_COLORS, defaultPoeItem, getItemIcon } from '@scalpelpoe/plugin-sdk'
import type { ItemKind } from './currency-like'

/** PoE's currency text gold. Not a Scalpel CSS var, so shared here as a constant
 *  for every currency label (cards, dropdown rows). */
export const CURRENCY_GOLD = '#FEEAAF'

/** Label color per picker kind: currency gold, unique orange, div-card blue. */
export function nameColor(kind: ItemKind | undefined): string {
  if (kind === 'unique') return RARITY_COLORS?.Unique ?? CURRENCY_GOLD
  if (kind === 'divination') return RARITY_COLORS?.Divination ?? CURRENCY_GOLD
  return CURRENCY_GOLD
}

export type Denomination = 'chaos' | 'exalted' | 'divine'

/** Display metadata per denomination: the orb whose icon represents it, a
 *  readable word for tooltips/alt text, and the curated short label. */
export const DENOM_META: Record<Denomination, { word: string; short: string; orb: string }> = {
  chaos: { word: 'chaos', short: 'c', orb: 'Chaos Orb' },
  exalted: { word: 'exalted', short: 'ex', orb: 'Exalted Orb' },
  divine: { word: 'divine', short: 'div', orb: 'Divine Orb' },
}

/** Resolve an item's icon URL by name via Scalpel's icon cache. Div cards route
 *  through the card-art map; uniques resolve by name. Returns null before the
 *  renderer has its icon map, or for an unknown name. */
export function currencyIcon(name: string, version: 1 | 2, kind: ItemKind = 'currency'): string | null {
  const itemClass = kind === 'divination' ? 'Divination Cards' : 'Currency'
  const rarity = kind === 'unique' ? 'Unique' : 'Currency'
  return getItemIcon(defaultPoeItem({ name, baseType: name, itemClass, rarity }, version))
}
