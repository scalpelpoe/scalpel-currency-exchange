import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { PRICES } from './__fixtures__/prices'
import { pairsKey } from './pairs'

function makeCtx(
  opts: {
    version?: 1 | 2
    /** Preload under the versioned key for `version`. */
    storedPairs?: unknown
    /** Preload under the legacy shared `pairs` key. */
    legacyPairs?: unknown
    /** Extra keys already in storage. */
    store?: Record<string, unknown>
  } = {},
) {
  const version = opts.version ?? 1
  const store = new Map<string, unknown>(Object.entries(opts.store ?? {}))
  if (opts.storedPairs !== undefined) store.set(pairsKey(version), opts.storedPairs)
  if (opts.legacyPairs !== undefined) store.set('pairs', opts.legacyPairs)
  return {
    getPoeVersion: () => version,
    storage: {
      get: vi.fn(async (k: string) => (store.has(k) ? store.get(k) : null)),
      set: vi.fn(async (k: string, v: unknown) => {
        store.set(k, v)
      }),
      delete: vi.fn(async (k: string) => {
        store.delete(k)
      }),
      keys: vi.fn(async () => [...store.keys()]),
    },
    prices: {
      getPrices: vi.fn(async () => ({ prices: PRICES, updatedAt: 123 })),
      refresh: vi.fn(async () => {}),
      onChange: vi.fn(() => () => {}),
    },
    _store: store,
  } as any
}

describe('App', () => {
  it('seeds the default pair on first run and persists it under pairs-v1', async () => {
    const ctx = makeCtx({ version: 1 })
    render(<App ctx={ctx} />)
    await waitFor(() => expect(screen.getByText(/1\s*:\s*P200/)).toBeTruthy())
    expect(ctx.storage.set).toHaveBeenCalledWith('pairs-v1', [
      { from: 'Divine Orb', to: 'Chaos Orb' },
      { from: 'Mirror of Kalandra', to: 'Divine Orb' },
    ])
  })

  it('seeds PoE2 defaults under pairs-v2', async () => {
    const ctx = makeCtx({ version: 2 })
    render(<App ctx={ctx} />)
    await waitFor(() => expect(ctx.storage.set).toHaveBeenCalledWith('pairs-v2', expect.any(Array)))
    expect(ctx.storage.set).toHaveBeenCalledWith('pairs-v2', [
      { from: 'Divine Orb', to: 'Exalted Orb' },
      { from: 'Divine Orb', to: 'Chaos Orb' },
      { from: 'Mirror of Kalandra', to: 'Divine Orb' },
    ])
  })

  it('renders stored pairs from the versioned key', async () => {
    const ctx = makeCtx({
      version: 1,
      storedPairs: [{ from: 'Divine Orb', to: 'Exalted Orb' }],
    })
    render(<App ctx={ctx} />)
    await waitFor(() => expect(screen.getByText(/1\s*:\s*P25/)).toBeTruthy())
  })

  it('migrates legacy pairs into the active version key once', async () => {
    const legacy = [{ from: 'Divine Orb', to: 'Exalted Orb' }]
    const ctx = makeCtx({ version: 1, legacyPairs: legacy })
    render(<App ctx={ctx} />)
    await waitFor(() => expect(screen.getByText(/1\s*:\s*P25/)).toBeTruthy())
    expect(ctx.storage.set).toHaveBeenCalledWith('pairs-v1', legacy)
    expect(ctx.storage.delete).toHaveBeenCalledWith('pairs')
  })

  it('does not re-read legacy when a versioned key already exists', async () => {
    const ctx = makeCtx({
      version: 1,
      storedPairs: [{ from: 'Divine Orb', to: 'Chaos Orb' }],
      legacyPairs: [{ from: 'Divine Orb', to: 'Exalted Orb' }],
    })
    render(<App ctx={ctx} />)
    await waitFor(() => expect(screen.getByText(/1\s*:\s*P200/)).toBeTruthy())
    expect(ctx.storage.delete).not.toHaveBeenCalled()
    expect(screen.queryByText(/1\s*:\s*P25/)).toBeNull()
  })

  it('shows an error banner when prices fail to load', async () => {
    const ctx = makeCtx({ version: 1, storedPairs: [] })
    ctx.prices.getPrices = vi.fn(async () => {
      throw new Error('offline')
    })
    render(<App ctx={ctx} />)
    await waitFor(() => expect(screen.getByText(/offline/i)).toBeTruthy())
  })
})
