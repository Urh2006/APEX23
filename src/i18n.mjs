// Language catalogs, plural rules and number formatting for every spoken and displayed text.
// Each catalog has the same keys. A value is either a string with {param} placeholders or a
// plural object keyed by Intl.PluralRules categories, where # stands for the formatted count.
// An optional `decimal` form is used for numbers shown with decimals.
// {n|key} inside a string renders the plural entry `key` with the number in param n.
import sl from './lang/sl.mjs'
import en from './lang/en.mjs'
import de from './lang/de.mjs'
import it from './lang/it.mjs'
import fr from './lang/fr.mjs'
import es from './lang/es.mjs'

/** @typedef {{id: string, name: string, english: string, bcp: string, catalog: Record<string, any>}} Language */

/** @type {readonly Language[]} */
export const LANGUAGES = [
 {id: 'sl', name: sl['language.name'], english: 'Slovenian', bcp: 'sl-SI', catalog: sl},
 {id: 'en', name: en['language.name'], english: 'English', bcp: 'en-GB', catalog: en},
 {id: 'de', name: de['language.name'], english: 'German', bcp: 'de-DE', catalog: de},
 {id: 'it', name: it['language.name'], english: 'Italian', bcp: 'it-IT', catalog: it},
 {id: 'fr', name: fr['language.name'], english: 'French', bcp: 'fr-FR', catalog: fr},
 {id: 'es', name: es['language.name'], english: 'Spanish', bcp: 'es-ES', catalog: es}
]
export const SOURCE_LANGUAGE = 'sl'
const byId = new Map(LANGUAGES.map(l => [l.id, l]))
let current = byId.get(SOURCE_LANGUAGE)
const lang = id => byId.get(id) || current
const rules = new Map()
const formats = new Map()

export const isLanguage = id => typeof id === 'string' && byId.has(id)
export const getLanguage = () => current.id
export const languageInfo = (id = current.id) => byId.get(id) || current

/** Pick the first supported language from a list such as navigator.languages, else English. */
export function detectLanguage(list) {
 for (const tag of Array.isArray(list) ? list : [list]) {
  const base = String(tag || '').toLowerCase().split(/[-_]/)[0]
  if (byId.has(base)) return base
 }
 return 'en'
}

export function setLanguage(id) {
 current = byId.get(id) || byId.get(SOURCE_LANGUAGE)
 return current.id
}

function pluralRules(id, digits) {
 const key = id + '|' + digits
 if (!rules.has(key)) rules.set(key, new Intl.PluralRules(lang(id).bcp, {minimumFractionDigits: digits, maximumFractionDigits: digits}))
 return rules.get(key)
}

/** Format a number for display and speech in the active language. */
export function num(x, digits = 0, id = current.id) {
 const key = id + '|' + digits
 // Group thousands only from five digits, so short counts read as before (1200 points, 2400 metres in prose stay explicit).
 if (!formats.has(key)) formats.set(key, new Intl.NumberFormat(lang(id).bcp, {minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: 'min2'}))
 return formats.get(key).format(x)
}

function lookup(key, id) {
 const own = lang(id).catalog[key]
 if (own !== undefined) return own
 const source = byId.get(SOURCE_LANGUAGE).catalog[key]
 if (source !== undefined) return source
 return undefined
}

function pluralForm(entry, n, id, digits) {
 // Some languages use a separate form after decimal numbers (Slovenian 2,3 metra), marked `decimal`.
 const form = (digits > 0 && entry.decimal) || entry[pluralRules(id, digits).select(n)] || entry.other
 return form.replaceAll('#', num(n, digits, id))
}

/**
 * Translate a key. Numbers in params are formatted with the language's separators.
 * @param {string} key
 * @param {Record<string, any>} [params]
 * @param {string} [id]
 */
export function t(key, params = {}, id = current.id) {
 const entry = lookup(key, id)
 if (entry === undefined) return key
 const digitsFor = v => params.digits ?? (Number.isInteger(v) ? 0 : 2)
 if (typeof entry === 'object') { const n = Number(params.n ?? 0); return pluralForm(entry, n, id, digitsFor(n)) }
 return entry.replace(/\{(\w+)(?:\|([\w.]+))?\}/g, (whole, name, pluralKey) => {
  const value = params[name]
  if (value === undefined) return whole
  if (pluralKey) {
   const forms = lookup(pluralKey, id)
   return typeof forms === 'object' ? pluralForm(forms, Number(value), id, digitsFor(Number(value))) : String(value)
  }
  return typeof value === 'number' ? num(value, digitsFor(value), id) : String(value)
 })
}

/** Whether a key exists in the catalogs (own language or the Slovenian source). */
export const hasText = (key, id = current.id) => lookup(key, id) !== undefined

/** Translate a list stored under key.0, key.1, ... */
export function list(prefix, id = current.id) {
 const out = []
 for (let i = 0; lookup(prefix + '.' + i, id) !== undefined; i++) out.push(t(prefix + '.' + i, {}, id))
 return out
}

/** Placeholders used by a catalog value, with their plural key ({n|unit.metres} gives n|unit.metres), for consistency checks between languages. */
export function placeholders(value) {
 const forms = typeof value === 'object' ? Object.values(value) : [value]
 const names = new Set()
 for (const form of forms) {
  for (const m of String(form).matchAll(/\{(\w+)(?:\|([\w.]+))?\}/g)) names.add(m[2] ? m[1] + '|' + m[2] : m[1])
  if (typeof value === 'object' && form.includes('#')) names.add('#')
 }
 return [...names].sort()
}
