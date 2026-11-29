import { describe, expect, it } from 'vitest'
import { PRICES } from './__fixtures__/prices'
import { buildRateIndex, currencyNames, historicalRate, pairTrend, pinFirst, rate, rateSeries } from './rates'

describe('currencyNames', () => {
  it('returns the entry names sorted alphabetically', () => {
    expect(currencyNames(PRICES)).toEqual(['Chaos Orb', 'Divine Orb', 'Exalted Orb', 'Orb of Annulment'])
  })

  it('de-duplicates names so each currency appears once', () => {
    // The host can return variant rows that share a display name (e.g. two
    // "Divine Orb"). Those must collapse to a single picker entry, matching the
    // way buildRateIndex keys by name.
    const withDupes = [
      PRICES[1], // Divine Orb
      PRICES[2], // Exalted Orb
      { ...PRICES[1] }, // Divine Orb (duplicate)
      { ...PRICES[2] }, // Exalted Orb (duplicate)
    ]
    expect(currencyNames(withDupes)).toEqual(['Divine Orb', 'Exalted Orb'])
  })
})

describe('pinFirst', () => {
  it('puts Divine, Chaos, Mirror first in that order and keeps the rest sorted', () => {
    expect(pinFirst(['Alchemy', 'Chaos Orb', 'Divine Orb', 'Exalted Orb', 'Mirror of Kalandra'])).toEqual([
      'Divine Orb',
      'Chaos Orb',
      'Mirror of Kalandra',
      'Alchemy',
      'Exalted Orb',
    ])
  })

  it('skips pinned names that are not priced', () => {
    expect(pinFirst(['Alchemy', 'Chaos Orb'])).toEqual(['Chaos Orb', 'Alchemy'])
  })
})

describe('buildRateIndex', () => {
  it('keys entries by name for O(1) lookup', () => {
    const idx = buildRateIndex(PRICES)
    expect(idx.get('Divine Orb')?.chaosValue).toBe(200)
    expect(idx.get('Nonexistent Orb')).toBeUndefined()
  })

  it('prices a unique at its cheapest variant and lets currency win a name collision', () => {
    const idx = buildRateIndex([
      { name: 'Tabula Rasa', category: 'unique-armour', chaosValue: 300 },
      { name: 'Tabula Rasa', category: 'unique-armour', chaosValue: 20 },
      { name: 'Tabula Rasa', category: 'unique-armour', chaosValue: 90 },
      { name: 'Clash', category: 'currency', chaosValue: 5 },
      { name: 'Clash', category: 'divination-cards', chaosValue: 1 },
    ])
    expect(idx.get('Tabula Rasa')?.chaosValue).toBe(20)
    expect(idx.get('Clash')?.category).toBe('currency')
  })
})

describe('rate', () => {
  it('computes from->to as chaosValue ratio', () => {
    const idx = buildRateIndex(PRICES)
    expect(rate(idx, 'Divine Orb', 'Chaos Orb')).toBe(200)
    expect(rate(idx, 'Chaos Orb', 'Divine Orb')).toBe(1 / 200)
  })
  it('returns null when either side is missing or non-positive', () => {
    const idx = buildRateIndex(PRICES)
    expect(rate(idx, 'Divine Orb', 'Nonexistent Orb')).toBeNull()
    expect(rate(idx, 'Nonexistent Orb', 'Chaos Orb')).toBeNull()
  })
})

describe('pairTrend', () => {
  it('is up when from outgained to over the window', () => {
    const idx = buildRateIndex(PRICES)
    const t = pairTrend(idx, 'Divine Orb', 'Exalted Orb')
    expect(t.dir).toBe('up')
    expect(t.pct).toBeGreaterThan(0)
  })
  it('is flat when a graph is missing', () => {
    const idx = buildRateIndex(PRICES)
    expect(pairTrend(idx, 'Orb of Annulment', 'Chaos Orb').dir).toBe('flat')
  })
  it('is flat (not Infinity) when the to-currency window change is -100%', () => {
    const idx = buildRateIndex([
      { name: 'A', category: 'currency', chaosValue: 10, graph: [0, 0, 0, 0, 0, 0, 5] },
      { name: 'B', category: 'currency', chaosValue: 10, graph: [0, 0, 0, 0, 0, 0, -100] },
    ] as never)
    const t = pairTrend(idx, 'A', 'B')
    expect(t.dir).toBe('flat')
    expect(Number.isFinite(t.pct)).toBe(true)
  })
})

describe('historicalRate', () => {
  it('returns the current rate at the point matching today', () => {
    // baseline = 220 / 1.10 = 200; the point at +10% lands back on 220.
    expect(historicalRate(220, 10, 10)).toBeCloseTo(220, 10)
  })
  it('reconstructs the baseline-anchored rate at another point', () => {
    // baseline = 220 / 1.10 = 200; a +50% point was 300.
    expect(historicalRate(220, 10, 50)).toBeCloseTo(300, 10)
  })
  it('treats a null today pct as 0 (current rate is the baseline)', () => {
    expect(historicalRate(100, null, 50)).toBeCloseTo(150, 10)
  })
  it('clamps today pct at -99 so the baseline divisor never hits zero', () => {
    // -100% would divide by zero; the -99 clamp yields baseline 100 / 0.01.
    expect(historicalRate(100, -100, 0)).toBeCloseTo(10000, 6)
    expect(Number.isFinite(historicalRate(100, -100, 50))).toBe(true)
  })
})

describe('rateSeries', () => {
  it('combines both currency graphs point by point; last point matches pairTrend', () => {
    const idx = buildRateIndex(PRICES)
    const s = rateSeries(idx, 'Divine Orb', 'Exalted Orb')
    expect(s).toHaveLength(7)
    expect(s[6]).toBeCloseTo(((1 + 10 / 100) / (1 + -10 / 100) - 1) * 100, 5)
  })
  it('is empty when a currency lacks a graph', () => {
    const idx = buildRateIndex(PRICES)
    expect(rateSeries(idx, 'Orb of Annulment', 'Chaos Orb')).toEqual([])
  })
})
