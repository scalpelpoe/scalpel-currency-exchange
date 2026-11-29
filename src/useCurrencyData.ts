import type { PriceEntry, ScalpelPluginContext } from '@scalpelpoe/plugin-sdk'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isCurrencyLike, pickerEntries } from './currency-like'
import { buildRateIndex, currencyNames, pinFirst } from './rates'
import { expandUniqueVariants } from './unique-variants'

export interface CurrencyData {
  index: Map<string, PriceEntry>
  /** Currency-like names plus uniques and divination cards: the From picker. */
  fromNames: string[]
  /** Currency-like names: the To picker. Divine, Chaos, Mirror first. */
  names: string[]
  /** Scalpel's active league; '' when no profile is active. */
  league: string
  updatedAt: number | null
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
}

/** Loads currency prices from ctx.prices, reloads on host onChange or a league
 *  switch, and exposes the active league plus a refresh() that forces a host
 *  refetch. All ninja access is the host's; this hook never fetches. */
export function useCurrencyData(ctx: ScalpelPluginContext): CurrencyData {
  const [entries, setEntries] = useState<PriceEntry[]>([])
  const [league, setLeague] = useState(() => ctx.getLeague())
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Drop stale loads when several overlap (mount + onChange + manual refresh).
  const gen = useRef(0)
  const index = useMemo(() => buildRateIndex(entries), [entries])
  const names = useMemo(() => pinFirst(currencyNames(entries.filter((e) => isCurrencyLike(e.category)))), [entries])
  const fromNames = useMemo(() => currencyNames(entries), [entries])

  const load = useCallback(async () => {
    const my = ++gen.current
    try {
      // Fetch the full snapshot (no category scope) and narrow to picker items:
      // currency-like rows (fragments/scarabs/essences/etc. alongside orbs) for
      // both sides, plus uniques and div cards for the From side. Uniques with
      // price-defining variants (Mageblood flask count) split into own rows.
      const { prices, updatedAt: ts } = await ctx.prices.getPrices()
      if (my !== gen.current) return
      setEntries(expandUniqueVariants(pickerEntries(prices)))
      setUpdatedAt(ts)
      setError(null)
    } catch (e) {
      if (my === gen.current) setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (my === gen.current) setLoading(false)
    }
  }, [ctx])

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      await ctx.prices.refresh()
    } catch {
      // refresh failures fall through to load(), which surfaces any error
    }
    await load()
  }, [ctx, load])

  useEffect(() => {
    void load()
    const offPrices = ctx.prices.onChange(() => {
      void load()
    })
    // prices.onChange only fires after a successful host refetch, so also reload
    // on a league switch: getPrices() re-attempts the fetch for the new league.
    const offLeague = ctx.onLeagueChange((next) => {
      setLeague(next)
      void load()
    })
    return () => {
      offPrices()
      offLeague()
    }
  }, [ctx, load])

  return { index, names, fromNames, league, updatedAt, loading, error, refresh }
}
