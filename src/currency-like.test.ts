import { describe, expect, it } from 'vitest'
import type { PriceEntry } from '@scalpelpoe/plugin-sdk'
import { currencyLikeEntries, isCurrencyLike, itemKind, pickerEntries } from './currency-like'

describe('isCurrencyLike', () => {
  it('keeps currency and the misc currency-ish categories', () => {
    for (const c of [
      'currency',
      'fragment',
      'scarab',
      'essence',
      'fossil',
      'resonator',
      'oil',
      'breach-catalyst',
      'delirium-orb',
      'vial',
      'omen',
      'tattoo',
    ]) {
      expect(isCurrencyLike(c)).toBe(true)
    }
  })

  it('drops uniques, gems, divination cards, base types, maps, and enchants', () => {
    for (const c of [
      'unique-weapon',
      'unique-armour',
      'unique-accessory',
      'unique-flask',
      'unique-jewel',
      'unique-map',
      'skill-gem',
      'cluster-jewel',
      'divination-card',
      'divination-cards',
      'base-type',
      'map',
      'blighted-map',
      'helmet-enchant',
      'beast',
      'valdo-map',
      'imbued-gem',
      'forbidden-jewel',
      'incursion-temple',
      'scrying-orb',
      'corpse',
      'viscera',
      'flask',
    ]) {
      expect(isCurrencyLike(c)).toBe(false)
    }
  })

  it('normalizes slug format so PascalCase and kebab-case match the same rule', () => {
    expect(isCurrencyLike('DivinationCard')).toBe(false)
    expect(isCurrencyLike('UniqueWeapon')).toBe(false)
    expect(isCurrencyLike('DeliriumOrb')).toBe(true)
  })
})

describe('itemKind', () => {
  it('classifies uniques and div cards for the To-only picker', () => {
    expect(itemKind('currency')).toBe('currency')
    expect(itemKind('scarabs')).toBe('currency')
    expect(itemKind('unique-weapons')).toBe('unique')
    expect(itemKind('UniqueAccessory')).toBe('unique')
    expect(itemKind('divination-cards')).toBe('divination')
    expect(itemKind('DivinationCard')).toBe('divination')
    expect(itemKind('skill-gem')).toBeNull()
    expect(itemKind('map')).toBeNull()
  })
})

describe('pickerEntries', () => {
  it('keeps currency-like, unique, and div card rows only', () => {
    const entries = [
      { name: 'Divine Orb', category: 'currency', chaosValue: 200 },
      { name: 'Mageblood', category: 'unique-accessory', chaosValue: 100000 },
      { name: 'The Doctor', category: 'divination-cards', chaosValue: 50000 },
      { name: 'Awakened Multistrike', category: 'skill-gem', chaosValue: 800 },
      { name: 'Strand Map', category: 'map', chaosValue: 1 },
    ] as PriceEntry[]
    expect(pickerEntries(entries).map((e) => e.name)).toEqual(['Divine Orb', 'Mageblood', 'The Doctor'])
  })
})

describe('currencyLikeEntries', () => {
  it('filters a mixed snapshot down to the currency-like rows', () => {
    const entries = [
      { name: 'Divine Orb', category: 'currency', chaosValue: 200 },
      { name: 'Sacred Orb', category: 'fragment', chaosValue: 5 },
      { name: 'Ambush Scarab', category: 'scarab', chaosValue: 3 },
      { name: 'Mageblood', category: 'unique-accessory', chaosValue: 100000 },
      { name: 'The Doctor', category: 'divination-card', chaosValue: 50000 },
      { name: 'Awakened Multistrike', category: 'skill-gem', chaosValue: 800 },
    ] as PriceEntry[]
    expect(currencyLikeEntries(entries).map((e) => e.name)).toEqual([
      'Divine Orb',
      'Sacred Orb',
      'Ambush Scarab',
    ])
  })
})
