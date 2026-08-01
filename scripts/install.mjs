import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PLUGIN_ID = 'currency-exchange'
const distDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const pluginsRoot = join(
  process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'),
  'Scalpel',
  'plugins',
)
const destDir = join(pluginsRoot, PLUGIN_ID)

function addId(listPath, id) {
  let ids = []
  if (existsSync(listPath)) {
    try {
      const raw = JSON.parse(readFileSync(listPath, 'utf-8'))
      if (Array.isArray(raw)) ids = raw.filter((x) => typeof x === 'string')
    } catch {
      ids = []
    }
  }
  if (!ids.includes(id)) ids.push(id)
  mkdirSync(pluginsRoot, { recursive: true })
  writeFileSync(listPath, JSON.stringify(ids))
}

if (!existsSync(join(distDir, 'manifest.json')) || !existsSync(join(distDir, 'plugin.js'))) {
  console.error('dist/ is missing manifest.json or plugin.js — run npm run build first')
  process.exit(1)
}

mkdirSync(destDir, { recursive: true })
for (const name of readdirSync(distDir)) {
  copyFileSync(join(distDir, name), join(destDir, name))
}

// Prefer keeping the user's pairs under the game they match. The pre-versioning
// blob was shared; if it still exists and we have no versioned keys yet, put it
// on PoE2 when it looks like the PoE2 seed (Divine→Exalt present), else PoE1.
const storagePath = join(destDir, 'storage.json')
if (existsSync(storagePath)) {
  try {
    const storage = JSON.parse(readFileSync(storagePath, 'utf-8'))
    const hasV1 = Object.prototype.hasOwnProperty.call(storage, 'pairs-v1')
    const hasV2 = Object.prototype.hasOwnProperty.call(storage, 'pairs-v2')
    if (!hasV1 && !hasV2 && Array.isArray(storage.pairs)) {
      const looksPoe2 = storage.pairs.some(
        (p) => p && p.from === 'Divine Orb' && p.to === 'Exalted Orb',
      )
      if (looksPoe2) {
        storage['pairs-v2'] = storage.pairs
        storage['pairs-v1'] = [
          { from: 'Divine Orb', to: 'Chaos Orb' },
          { from: 'Mirror of Kalandra', to: 'Divine Orb' },
        ]
      } else {
        storage['pairs-v1'] = storage.pairs
      }
      delete storage.pairs
      writeFileSync(storagePath, JSON.stringify(storage))
      console.log('Migrated legacy pairs → versioned keys in storage.json')
    }
  } catch {
    // leave storage alone
  }
}

addId(join(pluginsRoot, 'installed.json'), PLUGIN_ID)
addId(join(pluginsRoot, 'unpacked.json'), PLUGIN_ID)

console.log(`Installed ${PLUGIN_ID} → ${destDir}`)
console.log('Restart Scalpel so it picks up the new plugin.')
