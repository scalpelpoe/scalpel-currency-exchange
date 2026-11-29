import { describe, expect, it } from 'vitest'
import { expandUniqueVariants, iconNameOf, type PickerEntry } from './unique-variants'

const u = (name: string, variant: string | undefined, chaos: number, div = chaos / 100): PickerEntry => ({
  name,
  category: 'unique-accessory',
  chaosValue: chaos,
  divineValue: div,
  variant,
})

describe('expandUniqueVariants', () => {
  it('splits price-defining variants into "Name (Variant)" rows, dropping the shared base', () => {
    const out = expandUniqueVariants([
      u('Mageblood', '5 Flasks, Heavy Belt', 350000),
      u('Mageblood', '2 Flasks, Heavy Belt', 10000),
    ])
    expect(out.map((e) => [e.name, e.chaosValue, e.baseName])).toEqual([
      ['Mageblood (5 Flasks)', 350000, 'Mageblood'],
      ['Mageblood (2 Flasks)', 10000, 'Mageblood'],
    ])
  })

  it('ignores links: rows differing only by 5L/6L collapse to the unlinked price', () => {
    const out = expandUniqueVariants([
      u('Fleshrender', 'Exquisite Blade, 6L', 1200),
      u('Fleshrender', 'Exquisite Blade, 5L', 100),
      u('Fleshrender', 'Exquisite Blade', 2),
    ])
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ name: 'Fleshrender', chaosValue: 2 })
  })

  it('keeps the plain name for a no-token variant and labels the others', () => {
    const out = expandUniqueVariants([
      u('Voices', 'Large Cluster Jewel', 150000),
      u('Voices', '3 passives, Large Cluster Jewel', 33000),
    ])
    expect(out.map((e) => e.name)).toEqual(['Voices', 'Voices (3 passives)'])
  })

  it('collapses to one cheapest row when fewer than two variants are worth a divine', () => {
    const out = expandUniqueVariants([
      u('Atziri\'s Splendour', 'Armour, Sacrificial Garb', 10),
      u('Atziri\'s Splendour', 'Evasion, Sacrificial Garb', 9),
    ])
    expect(out).toEqual([expect.objectContaining({ name: 'Atziri\'s Splendour', chaosValue: 9 })])
  })

  it('drops sub-divine variants when two or more are worth listing', () => {
    const out = expandUniqueVariants([
      u('The Squire', 'Gem Level, Elegant Round Shield', 36000),
      u('The Squire', 'No Requirements, Elegant Round Shield', 600),
      u('The Squire', 'Cheap, Elegant Round Shield', 50),
    ])
    expect(out.map((e) => e.name)).toEqual(['The Squire (Gem Level)', 'The Squire (No Requirements)'])
  })

  it('passes through currency and uniques without variant data', () => {
    const rows: PickerEntry[] = [
      { name: 'Divine Orb', category: 'currency', chaosValue: 120 },
      u('Headhunter', undefined, 9000),
    ]
    expect(expandUniqueVariants(rows)).toEqual(rows)
  })
})

describe('iconNameOf', () => {
  it('resolves a variant label to its real item name', () => {
    const idx = new Map<string, PickerEntry>([['Mageblood (5 Flasks)', { ...u('Mageblood', undefined, 1), name: 'Mageblood (5 Flasks)', baseName: 'Mageblood' }]])
    expect(iconNameOf(idx, 'Mageblood (5 Flasks)')).toBe('Mageblood')
    expect(iconNameOf(idx, 'Divine Orb')).toBe('Divine Orb')
  })
})
