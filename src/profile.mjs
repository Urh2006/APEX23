// Pure profile defaults, schema migration (0.4-0.6 -> 0.7+) and garage state helpers.
// Keeps legacy 'apex23-01' untouched on upgrade so rolling back to Previous/Apex23.exe
// never encounters string vehicle IDs in an older build.

import {
 vehicles,
 defaultVehicleId,
 starterVehicleIds,
 parseVehicleRef,
 resolveVehicleId,
 getVehicle,
 normalizeColor
} from './vehicles.mjs'
import {isLanguage, SOURCE_LANGUAGE} from './i18n.mjs'

// Older releases discard unknown cars on save. Preserve all prior records on rollback.
export const STORAGE_KEY = 'apex23-04'
export const GARAGE10_KEY = 'apex23-03'
export const PREVIOUS_STORAGE_KEY = 'apex23-02'
export const LEGACY_STORAGE_KEY = 'apex23-01'
export const SCHEMA_VERSION = 4

/** @returns {Record<string, number>} */
export function defaultCarColors() {
 return Object.fromEntries(vehicles.map(v => [v.id, v.visual.defaultColor]))
}

/**
 * Reconstruct per-vehicle colors from either a v2 carColors map or legacy 0.4-0.6 fields.
 * @param {any} stored
 * @param {string | null} legacyActiveId
 * @returns {Record<string, number>}
 */
function migrateColors(stored, legacyActiveId) {
 const colors = defaultCarColors()
 if (stored?.carColors && typeof stored.carColors === 'object') {
  for (const [ref, col] of Object.entries(stored.carColors)) {
   const id = parseVehicleRef(ref)
   if (id) colors[id] = normalizeColor(col, colors[id])
  }
  return colors
 }

 // Legacy saves stored one shared color per group (rxColor, gtColor, stiColor),
 // plus c.color for whichever group was active at save time.
 const activeVehicle = legacyActiveId ? getVehicle(legacyActiveId) : null
 const activeGroup = activeVehicle?.visual.legacyColorGroup ?? null
 const hasActiveColor = typeof stored?.color === 'number' && Number.isInteger(stored.color)

 for (const v of vehicles) {
  if (v.legacyIndex === undefined) continue
  const group = v.visual.legacyColorGroup
  if (activeGroup === group && hasActiveColor) {
   colors[v.id] = normalizeColor(stored.color, v.visual.defaultColor)
  } else if (stored && group in stored) {
   colors[v.id] = normalizeColor(stored[group], v.visual.defaultColor)
  } else {
   colors[v.id] = v.visual.defaultColor
  }
 }
 return colors
}

/**
 * Migrate owned vehicle list from numeric indices or string IDs while guaranteeing
 * all free starter vehicles remain owned and deduplicated.
 * @param {unknown} rawOwned
 * @returns {string[]}
 */
function migrateOwned(rawOwned) {
 const owned = new Set(starterVehicleIds())
 if (Array.isArray(rawOwned)) {
  for (const item of rawOwned) {
   const id = parseVehicleRef(item)
   if (id) owned.add(id)
  }
 }
 return Array.from(owned)
}

/**
 * Preserve saved race results while normalizing optional vehicleId fields.
 * @param {unknown} rawHistory
 * @returns {Array<{head: string, lines: string[], vehicleId?: string, data?: object}>}
 */
function migrateHistory(rawHistory) {
 if (!Array.isArray(rawHistory)) return []
 return rawHistory
  .filter(item => item && typeof item === 'object' && typeof item.head === 'string' && Array.isArray(item.lines))
  .slice(0, 20)
  .map(item => {
   const entry = {head: item.head, lines: item.lines.map(String)}
   // 0.8.0+ keeps language-neutral data so the summary follows the chosen language.
   if (item.data && typeof item.data === 'object' && !Array.isArray(item.data) && item.data.v === 1) entry.data = item.data
   if (item.vehicleId !== undefined) {
    const id = parseVehicleRef(item.vehicleId)
    if (id) entry.vehicleId = id
   }
   return entry
  })
}

/**
 * Merge stored profile JSON onto a blank template and migrate vehicle data.
 * @param {any} stored
 * @param {any} blank
 * @param {readonly [string, string, string][]} binds
 * @param {Record<string, string>} basicBindings
 */
export function migrateProfile(stored, blank, binds, basicBindings) {
 const c = structuredClone(blank)
 const data = stored && typeof stored === 'object' ? stored : {}

 Object.assign(c, data)
 c.opponents = Number.isInteger(data.opponents) ? Math.min(5, Math.max(1, data.opponents)) : 3
 c.hornVol = Number.isFinite(data.hornVol) ? Math.min(100, Math.max(0, data.hornVol)) : 45
 c.carHornVol = Number.isFinite(data.carHornVol) ? Math.min(100, Math.max(0, data.carHornVol)) : 55
 if (data.profile === 2) {
  c.traffic = data.traffic ?? false
  c.coach = data.coach ?? false
 }
 if (data.tyre != null && data.groundVol == null) c.groundVol = data.tyre
 if (data.beacon != null && data.edgeVol == null && data.beacon !== 74) c.edgeVol = data.beacon
 if (data.profile >= 0 && data.sayGround == null) c.sayGround = data.profile !== 2

 const legacyActiveId = parseVehicleRef(data.car)
 c.owned = migrateOwned(data.owned)
 const candidateCar = legacyActiveId ?? defaultVehicleId
 c.car = c.owned.includes(candidateCar) ? candidateCar : c.owned[0] ?? defaultVehicleId

 c.carColors = migrateColors(data, legacyActiveId)
 // Keep c.color synchronized with the active vehicle's stored color.
 const activeDef = getVehicle(c.car)
 c.color = normalizeColor(
  data.carColors ? c.carColors[c.car] : (legacyActiveId === c.car && data.color != null ? data.color : c.carColors[c.car]),
  activeDef.visual.defaultColor
 )
 c.carColors[c.car] = c.color

 // Remove deprecated per-group color keys so carColors stays authoritative.
 delete c.rxColor
 delete c.gtColor
 delete c.stiColor

 c.history = migrateHistory(data.history)
 // Profiles saved before 0.8.0 were Slovenian only; keep them Slovenian instead of following Windows.
 if (!isLanguage(data.lang)) c.lang = Object.keys(data).length ? SOURCE_LANGUAGE : (isLanguage(blank.lang) ? blank.lang : SOURCE_LANGUAGE)
 // Windows voice chosen per language; '' or a missing entry means automatic.
 const voices = data.voiceNames && typeof data.voiceNames === 'object' && !Array.isArray(data.voiceNames) ? data.voiceNames : {}
 c.voiceNames = Object.fromEntries(Object.entries(voices).filter(([id, name]) => isLanguage(id) && typeof name === 'string'))
 delete c.voiceName
 c.custom = Array.isArray(data.custom) ? data.custom.map(entry => (entry && typeof entry === 'object' && !Array.isArray(entry) ? entry : {})) : []
 c.schemaVersion = SCHEMA_VERSION

 // Preserve assigned controls when adding shortcuts in later builds.
 const previousBindings = data.bindings && typeof data.bindings === 'object' ? data.bindings : {}
 c.bindings = {...basicBindings, ...previousBindings}
 for (const [id, , k] of binds) {
  if (!Object.hasOwn(previousBindings, id) && Object.values(previousBindings).includes(k)) {
   c.bindings[id] = Array.from('QWERTYUIOPASDFGHJKLZXCVBNM', x => 'Key' + x).find(v => !Object.values(c.bindings).includes(v)) || k
  }
 }
 return c
}

/**
 * Verify a parsed storage object looks like a real saved profile rather than an empty/corrupt stub.
 * @param {any} candidate
 * @param {string} storageKey
 * @returns {boolean}
 */
function isUsableStoredProfile(candidate, storageKey) {
 if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return false
 if (storageKey !== LEGACY_STORAGE_KEY) {
  const version = storageKey === STORAGE_KEY ? SCHEMA_VERSION : storageKey === GARAGE10_KEY ? 3 : 2
  return candidate.schemaVersion === version && typeof candidate.car === 'string' && Array.isArray(candidate.owned)
 }
 return Object.keys(candidate).length > 0
}

/**
 * Load profile from a Storage-like object (newest usable profile first).
 * @param {{getItem(key: string): string | null} | null | undefined} storage
 * @param {any} blank
 * @param {readonly [string, string, string][]} binds
 * @param {Record<string, string>} basicBindings
 */
export function loadStoredProfile(storage, blank, binds, basicBindings) {
 let parsed = {}
 for (const storageKey of [STORAGE_KEY, GARAGE10_KEY, PREVIOUS_STORAGE_KEY, LEGACY_STORAGE_KEY]) {
  let raw = null
  try {
   raw = storage?.getItem(storageKey)
  } catch {}
  if (!raw) continue
  try {
   const candidate = JSON.parse(raw)
   if (isUsableStoredProfile(candidate, storageKey)) {
    parsed = candidate
    break
   }
  } catch {}
 }
 return migrateProfile(parsed, blank, binds, basicBindings)
}

/**
 * Switch the active vehicle while saving the previous car's color and restoring
 * the selected car's saved or default color.
 * @param {any} c
 * @param {string} nextRef
 * @param {string} [priorRef]
 */
export function selectVehicle(c, nextRef, priorRef = c.car) {
 const priorId = resolveVehicleId(priorRef)
 const nextId = resolveVehicleId(nextRef)
 c.carColors ??= defaultCarColors()
 c.carColors[priorId] = normalizeColor(c.color, getVehicle(priorId).visual.defaultColor)
 c.car = nextId
 const nextDef = getVehicle(nextId)
 c.color = normalizeColor(c.carColors[nextId], nextDef.visual.defaultColor)
 c.carColors[nextId] = c.color
 return nextDef
}

/**
 * Update the active vehicle's paint color in both c.color and c.carColors.
 * @param {any} c
 * @param {number} colorIndex
 */
export function setVehicleColor(c, colorIndex) {
 const id = resolveVehicleId(c.car)
 const def = getVehicle(id)
 const col = normalizeColor(colorIndex, def.visual.defaultColor)
 c.carColors ??= defaultCarColors()
 c.color = col
 c.carColors[id] = col
 return col
}

/**
 * Purchase (if needed) and select a vehicle from the registry.
 * @param {any} c
 * @param {string} ref
 * @returns {{ok: boolean, bought: boolean, needed?: number, vehicle: import('./vehicles.mjs').VehicleDefinition}}
 */
export function buyOrSelectVehicle(c, ref) {
 const vehicle = getVehicle(ref)
 let bought = false
 if (!c.owned.includes(vehicle.id)) {
  if (c.balance < vehicle.price) {
   return {ok: false, bought: false, needed: vehicle.price - c.balance, vehicle}
  }
  c.balance -= vehicle.price
  c.owned.push(vehicle.id)
  bought = true
 }
 selectVehicle(c, vehicle.id, c.car)
 return {ok: true, bought, vehicle}
}
