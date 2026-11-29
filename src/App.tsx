import { ErrorBanner, Notice } from '@scalpelpoe/plugin-sdk'
import type { ScalpelPluginContext } from '@scalpelpoe/plugin-sdk'
import { useEffect, useRef, useState } from 'react'
import { AddPairControl } from './AddPairControl'
import { Hero } from './Hero'
import {
  addPair,
  movePair,
  type Pair,
  pairsKey,
  removePair,
  sanitizePairs,
  seedDefault,
  swapPair,
} from './pairs'
import { useCurrencyData } from './useCurrencyData'
import { WatchlistRow } from './WatchlistRow'

const LEGACY_PAIRS_KEY = 'pairs'

function poeVersion(ctx: ScalpelPluginContext): 1 | 2 {
  return ctx.getPoeVersion() === 1 ? 1 : 2
}

export function App({ ctx }: { ctx: ScalpelPluginContext }): JSX.Element {
  const data = useCurrencyData(ctx)
  const version = poeVersion(ctx)
  const storageKey = pairsKey(version)
  const [pairs, setPairs] = useState<Pair[] | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  // Latest pairs, so the dragend handler can persist the final order (which the
  // live reorders have written to state during the drag).
  const pairsRef = useRef<Pair[] | null>(pairs)
  pairsRef.current = pairs
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])

  // Load the watchlist for the active game. Prefer pairs-v{1|2}; migrate the
  // pre-versioning "pairs" blob into the current game once, then drop it.
  useEffect(() => {
    let cancelled = false
    setPairs(null)
    void (async () => {
      const key = pairsKey(version)
      const raw = await ctx.storage.get(key)
      if (cancelled) return
      if (raw != null) {
        setPairs(sanitizePairs(raw))
        return
      }

      const legacy = await ctx.storage.get(LEGACY_PAIRS_KEY)
      if (cancelled) return
      if (legacy != null) {
        const migrated = sanitizePairs(legacy)
        setPairs(migrated)
        await ctx.storage.set(key, migrated)
        await ctx.storage.delete(LEGACY_PAIRS_KEY)
        return
      }

      const seeded = seedDefault(version)
      setPairs(seeded)
      await ctx.storage.set(key, seeded)
    })()
    return () => {
      cancelled = true
    }
  }, [ctx, version])

  function persist(next: Pair[]): void {
    setPairs(next)
    void ctx.storage.set(storageKey, next)
  }

  async function onRefresh(): Promise<void> {
    setRefreshing(true)
    try {
      await data.refresh()
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <div style={{ padding: 12, color: 'var(--text)' }}>
      <Hero
        league={data.league}
        updatedAt={data.updatedAt}
        now={now}
        refreshing={refreshing}
        onRefresh={() => void onRefresh()}
      >
        <AddPairControl
          names={data.names}
          fromNames={data.fromNames}
          version={version}
          index={data.index}
          onAdd={(p) => persist(addPair(pairs ?? [], p))}
        />
      </Hero>

      {data.error && <ErrorBanner message={`Could not load prices: ${data.error}`} tone="error" />}

      {pairs && pairs.length === 0 && (
        <Notice
          icon={null}
          title="No pairs yet"
          body="Pick two currencies above and press Add to start your watchlist."
        />
      )}

      <div
        onDragOver={(e) => {
          // Keep the gaps between rows droppable so the cursor stays a move
          // arrow instead of flickering to the red no-drop cross-out.
          e.preventDefault()
          e.dataTransfer.dropEffect = 'move'
        }}
      >
        {(pairs ?? []).map((pair, i) => (
          <WatchlistRow
            key={`${pair.from}->${pair.to}`}
            index={data.index}
            pair={pair}
            version={version}
            onSwap={() => persist(swapPair(pairs ?? [], i))}
            onRemove={() => persist(removePair(pairs ?? [], i))}
            rowIndex={i}
            onDragStartRow={(from) => setDragIndex(from)}
            onDragEnterRow={(to) => {
              if (dragIndex !== null && dragIndex !== to) {
                setPairs((prev) => (prev ? movePair(prev, dragIndex, to) : prev))
                setDragIndex(to)
              }
            }}
            onDragEndRow={() => {
              setDragIndex(null)
              if (pairsRef.current) void ctx.storage.set(storageKey, pairsRef.current)
            }}
          />
        ))}
      </div>
    </div>
  )
}
