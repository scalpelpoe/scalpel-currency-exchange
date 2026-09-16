/** Test double for Scalpel's league capability: getLeague() plus an
 *  onLeagueChange() that really registers and unregisters handlers, so tests
 *  can assert on what the plugin does when the league switches. */
export function makeLeagueEvents(initial = 'Forbidden Rites') {
  let current = initial
  const handlers = new Set<(league: string) => void>()
  return {
    getLeague: () => current,
    onLeagueChange: (h: (league: string) => void) => {
      handlers.add(h)
      return () => {
        handlers.delete(h)
      }
    },
    /** Simulate Scalpel switching league. */
    switchLeague: (next: string) => {
      current = next
      for (const h of handlers) h(next)
    },
  }
}
