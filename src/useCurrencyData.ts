import type { PriceEntry, ScalpelPluginContext } from '@scalpelpoe/plugin-sdk'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { currencyLikeEntries } from './currency-like'
import { buildRateIndex, currencyNames } from './rates'

export interface CurrencyData {
  index: Map<string, PriceEntry>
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

  const load = useCallback(async () => {
    const my = ++gen.current
    try {
      // Fetch the full snapshot (no category scope) and narrow to currency-like
      // items, so the pickers list fragments/scarabs/essences/etc. alongside orbs.
      const { prices, updatedAt: ts } = await ctx.prices.getPrices()
      if (my !== gen.current) return
      setEntries(currencyLikeEntries(prices))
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

  return { index, names: currencyNames(entries), league, updatedAt, loading, error, refresh }
}
