import { act, render, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PRICES } from './__fixtures__/prices'
import { makeLeagueEvents } from './test/league-events'
import { useCurrencyData } from './useCurrencyData'

function makeCtx(overrides: Record<string, unknown> = {}) {
  return {
    getPoeVersion: () => 1 as const,
    prices: {
      getPrices: vi.fn(async () => ({ prices: PRICES, updatedAt: 123 })),
      refresh: vi.fn(async () => {}),
      onChange: vi.fn(() => () => {}),
    },
    ...makeLeagueEvents(),
    ...overrides,
  } as unknown as import('@scalpelpoe/plugin-sdk').ScalpelPluginContext
}

function Probe({ ctx, sink }: { ctx: any; sink: (v: ReturnType<typeof useCurrencyData>) => void }) {
  sink(useCurrencyData(ctx))
  return null
}

describe('useCurrencyData', () => {
  it('loads currency prices on mount and exposes names + updatedAt', async () => {
    const ctx = makeCtx()
    let latest: ReturnType<typeof useCurrencyData> | undefined
    render(<Probe ctx={ctx} sink={(v) => (latest = v)} />)
    await waitFor(() => expect(latest?.loading).toBe(false))
    expect(ctx.prices.getPrices).toHaveBeenCalledWith()
    expect(latest?.names).toContain('Divine Orb')
    expect(latest?.updatedAt).toBe(123)
    expect(latest?.index.get('Divine Orb')?.chaosValue).toBe(200)
  })

  it('offers currency-like items in both pickers and uniques/div cards in From only', async () => {
    const ctx = makeCtx({
      prices: {
        getPrices: vi.fn(async () => ({
          prices: [
            { name: 'Divine Orb', category: 'currency', chaosValue: 200 },
            { name: 'Ambush Scarab', category: 'scarab', chaosValue: 3 },
            { name: 'Mageblood', category: 'unique-accessory', chaosValue: 100000 },
            { name: 'The Doctor', category: 'divination-cards', chaosValue: 50000 },
            { name: 'Awakened Multistrike', category: 'skill-gem', chaosValue: 800 },
            { name: 'Abandoned Mire', category: 'valdo-map', chaosValue: 120 },
          ],
          updatedAt: 1,
        })),
        refresh: vi.fn(async () => {}),
        onChange: vi.fn(() => () => {}),
      },
    })
    let latest: ReturnType<typeof useCurrencyData> | undefined
    render(<Probe ctx={ctx} sink={(v) => (latest = v)} />)
    await waitFor(() => expect(latest?.loading).toBe(false))
    expect(latest?.names).toEqual(['Divine Orb', 'Ambush Scarab'])
    expect(latest?.fromNames).toEqual(['Ambush Scarab', 'Divine Orb', 'Mageblood', 'The Doctor'])
    expect(latest?.index.get('Mageblood')?.chaosValue).toBe(100000)
    expect(latest?.index.get('Awakened Multistrike')).toBeUndefined()
  })

  it('refresh() calls ctx.prices.refresh then reloads', async () => {
    const ctx = makeCtx()
    let latest: ReturnType<typeof useCurrencyData> | undefined
    render(<Probe ctx={ctx} sink={(v) => (latest = v)} />)
    await waitFor(() => expect(latest?.loading).toBe(false))
    await act(async () => {
      await latest?.refresh()
    })
    expect(ctx.prices.refresh).toHaveBeenCalled()
    expect((ctx.prices.getPrices as any).mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it('surfaces an error when getPrices rejects', async () => {
    const ctx = makeCtx({
      prices: {
        getPrices: vi.fn(async () => {
          throw new Error('boom')
        }),
        refresh: vi.fn(async () => {}),
        onChange: vi.fn(() => () => {}),
      },
    })
    let latest: ReturnType<typeof useCurrencyData> | undefined
    render(<Probe ctx={ctx} sink={(v) => (latest = v)} />)
    await waitFor(() => expect(latest?.error).toBe('boom'))
  })

  it('reloads prices when the league changes', async () => {
    const league = makeLeagueEvents('Forbidden Rites')
    const getPrices = vi
      .fn()
      .mockResolvedValueOnce({ prices: PRICES, updatedAt: 123 })
      .mockResolvedValueOnce({ prices: PRICES, updatedAt: 456 })
    const ctx = makeCtx({
      ...league,
      prices: { getPrices, refresh: vi.fn(async () => {}), onChange: vi.fn(() => () => {}) },
    })
    let latest: ReturnType<typeof useCurrencyData> | undefined
    render(<Probe ctx={ctx} sink={(v) => (latest = v)} />)
    await waitFor(() => expect(latest?.updatedAt).toBe(123))
    act(() => league.switchLeague('HC Forbidden Rites'))
    await waitFor(() => expect(latest?.updatedAt).toBe(456))
  })

  it('stops listening for league changes after unmount', async () => {
    const league = makeLeagueEvents()
    const ctx = makeCtx({ ...league })
    let latest: ReturnType<typeof useCurrencyData> | undefined
    const { unmount } = render(<Probe ctx={ctx} sink={(v) => (latest = v)} />)
    await waitFor(() => expect(latest?.loading).toBe(false))
    unmount()
    league.switchLeague('HC Forbidden Rites')
    expect(ctx.prices.getPrices).toHaveBeenCalledTimes(1)
  })
})
