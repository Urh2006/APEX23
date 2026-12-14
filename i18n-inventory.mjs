// Inventory of every spoken and displayed text for translators.
//   node i18n-inventory.mjs            summary by area (Markdown)
//   node i18n-inventory.mjs --tsv de   all keys with Slovenian, English and the column for a new language
import {LANGUAGES, SOURCE_LANGUAGE} from './src/i18n.mjs'

// Area, where the text appears, and how it reaches the player.
export const AREAS = [
 ['call.', 'Sovoznik med vožnjo', 'govor (sovoznik)'],
 ['race.', 'Stanje vožnje, servis, trki, krogi', 'govor in prikaz'],
 ['traffic.', 'Položaj tekmecev', 'govor (sovoznik, tipka T)'],
 ['hud.', 'Merilniki med vožnjo', 'prikaz'],
 ['result.', 'Povzetek vožnje in analiza', 'govor in prikaz'],
 ['track.', 'Proge, ovinki in opisi', 'govor in prikaz'],
 ['surface.', 'Podlaga', 'govor in prikaz'],
 ['cues.', 'Zvočni znaki F9', 'govor in prikaz'],
 ['help.', 'Pomoč F1', 'govor in prikaz'],
 ['net.', 'Dvoboj in povezava', 'govor in prikaz'],
 ['speech.', 'Govor, bralnik in glas', 'govor in prikaz'],
 ['unit.', 'Enote in množina', 'govor in prikaz'],
 ['key.', 'Imena tipk', 'govor in prikaz'],
 ['bind.', 'Dejanja tipk', 'govor in prikaz'],
 ['notify.', 'Kratka obvestila', 'govor in prikaz'],
 ['', 'Meniji, nastavitve in drugo', 'govor in prikaz']
]
const areaOf = key => AREAS.find(([prefix]) => key.startsWith(prefix))

const source = LANGUAGES.find(l => l.id === SOURCE_LANGUAGE).catalog
const keys = Object.keys(source)
const show = v => typeof v === 'object' ? Object.entries(v).map(([k, x]) => k + ': ' + x).join(' | ') : v

if (process.argv.includes('--tsv')) {
 const extra = process.argv[process.argv.indexOf('--tsv') + 1] || ''
 console.log(['key', 'area', 'channel', ...LANGUAGES.map(l => l.id), extra].join('\t'))
 for (const k of keys) {
  const [, area, channel] = areaOf(k)
  console.log([k, area, channel, ...LANGUAGES.map(l => show(l.catalog[k])), ''].join('\t').replace(/\n/g, ' '))
 }
} else {
 const counts = new Map()
 for (const k of keys) {
  const a = areaOf(k)
  counts.set(a, (counts.get(a) || 0) + 1)
 }
 console.log('| Področje | Kje | Kanal | Ključi |\n|---|---|---|---:|')
 for (const a of AREAS) if (counts.get(a)) console.log(`| \`${a[0] || '…'}\` | ${a[1]} | ${a[2]} | ${counts.get(a)} |`)
 console.log(`| Skupaj | | | ${keys.length} |`)
}
