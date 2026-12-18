// Language catalogs: same keys and placeholders in every language, no untranslated text left in
// the game modules, correct plurals and units, and localized results, traffic calls and vehicles.
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {LANGUAGES, SOURCE_LANGUAGE, t, list, setLanguage, placeholders, detectLanguage, isLanguage} from './src/i18n.mjs'
import {vehicles, vehicleText} from './src/vehicles.mjs'
import {courses, setCircuit, corners, surfaces} from './src/track.mjs'
import {nearby, describeCars} from './src/traffic.mjs'
import {resultText, driverText, RESULT_VERSION} from './src/results.mjs'

const source = LANGUAGES.find(l => l.id === SOURCE_LANGUAGE).catalog
const keys = Object.keys(source).sort()

// 1. Every catalog has the same keys, placeholders and plural shape as the Slovenian source,
//    and every catalog, the source included, has complete plural forms and no empty text.
for (const lang of LANGUAGES) {
 const translated = lang.id !== SOURCE_LANGUAGE
 if (translated) assert.deepEqual(Object.keys(lang.catalog).sort(), keys, `${lang.id}: keys differ from ${SOURCE_LANGUAGE}`)
 for (const k of keys) {
  const a = source[k], b = lang.catalog[k]
  if (translated) {
   assert.equal(typeof b, typeof a, `${lang.id}.${k}: plural/string mismatch`)
   assert.deepEqual(placeholders(b), placeholders(a), `${lang.id}.${k}: placeholders differ`)
  }
  // {n|unit.metres} must point at a plural entry, or the unit would be dropped silently.
  for (const p of placeholders(b)) if (p.includes('|')) assert.equal(typeof lang.catalog[p.split('|')[1]], 'object', `${lang.id}.${k}: unknown plural ${p}`)
  if (typeof b === 'object') {
   const cats = new Intl.PluralRules(lang.bcp).resolvedOptions().pluralCategories
   for (const cat of cats) assert.ok(b[cat], `${lang.id}.${k}: missing plural form ${cat}`)
   for (const form of Object.keys(b)) assert.ok(cats.includes(form) || form === 'other' || form === 'decimal', `${lang.id}.${k}: unknown plural form ${form}`)
  } else assert.ok(b.trim().length > 0, `${lang.id}.${k}: empty`)
 }
}

// 2. Every key referenced in the modules exists. Literal t('…') calls are scanned; computed
//    prefixes are expanded from the values the game can produce.
const srcFiles = readdirSync('src').filter(f => f.endsWith('.mjs'))
const used = new Set()
for (const f of srcFiles) {
 const text = readFileSync('src/' + f, 'utf8')
 for (const m of text.matchAll(/\bt\('([\w.]+)'/g)) used.add(m[1])
 // Keys chosen in a ternary or passed around as strings count when they appear as a literal.
 for (const m of text.matchAll(/'([a-z]+\.[\w.]+)'/g)) if (m[1] in source) used.add(m[1])
}
const computed = [
 ...[0, 1, 2].flatMap(i => ['profile.' + i, 'profile.hint.' + i, 'profile.switched.' + i, 'weather.' + i, 'cam.' + i, 'stage.' + i, 'garage.view.' + i, 'career.level.' + i, 'driver.level.' + i]),
 ...['race', 'free', 'clock', 'school', 'career', 'duel'].map(m => 'mode.' + m),
 ...['gas', 'brake', 'left', 'right', 'up', 'down', 'reverse', 'hand', 'traffic', 'speed', 'gear', 'where', 'camera', 'reset', 'repair', 'rewind', 'trans', 'quieter', 'louder', 'mute', 'song', 'house', 'note', 'read'].map(b => 'bind.' + b),
 ...['exit', 'left', 'right', 'gravel', 'grassL', 'grassR', 'guide', 'grip', 'traffic'].flatMap(c => ['cues.' + c, 'cues.' + c + 'Hint']),
 ...['beside', 'besideLeft', 'besideRight', 'ahead', 'behind', 'aheadLeft', 'aheadRight', 'behindLeft', 'behindRight'].map(p => 'traffic.pos.' + p),
 ...['select', 'confirm', 'back', 'help', 'speech'].map(k => 'ui.footer.' + k),
 ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => 'help.' + i), ...[0, 1, 2, 3].map(i => 'about.' + i),
 ...[0, 1, 2, 3, 4, 5, 6].map(i => 'paint.' + i), ...[0, 1, 2].map(i => 'surface.' + i),
 'call.stillRight', 'call.stillLeft', 'call.holdRight', 'call.holdLeft'
]
for (const k of computed) used.add(k)
for (const k of [...used]) if (k.endsWith('.')) used.delete(k)
for (const [id] of courses.entries()) {
 setCircuit(id)
 for (const field of ['name', 'label', 'country', 'desc']) used.add(`track.${id}.${field}`)
 for (let i = 0; i < corners.length; i++) for (const f of ['name', 'word', 'hint']) used.add(`track.${id}.corner.${i}.${f}`)
 for (let i = 0; source[`track.${id}.note.${i}`]; i++) used.add(`track.${id}.note.${i}`)
}
// Option lists must match the values the game stores (readers, speech intervals, colour themes).
assert.equal(list('speech.reader').length, 4)
assert.equal(list('speech.interval').length, 4)
assert.equal(list('vision.theme').length, 7, 'six colour themes and a custom one')
assert.equal(list('access.exit').length, 4, 'voice and tone, voice, tone, off')
for (const id of [0, 1, 2]) assert.equal(list(`track.${id}.note`).length, 3, `three description paragraphs for track ${id}`)
for (const prefix of ['speech.reader', 'speech.interval', 'vision.theme', 'access.exit']) list(prefix).forEach((_, i) => used.add(prefix + '.' + i))
// Checked after every generated key (tracks, corners, lists) is known, so a key missing from all catalogs fails.
for (const k of used) assert.ok(k in source, `missing catalog key ${k}`)
used.add('track.cueNote')
for (const v of Object.values(source)) for (const m of JSON.stringify(v).matchAll(/\|(unit\.\w+)\}/g)) used.add(m[1])
// Key names are looked up from KeyboardEvent codes.
const unused = keys.filter(k => !used.has(k) && !k.startsWith('key.'))
assert.deepEqual(unused, [], 'catalog keys nobody uses')

// 3. No Slovenian text left in game modules outside the catalogs. Vehicle specs are the
//    Slovenian source data of the registry and stay there; comments do not count.
const slovenian = /[čšžČŠŽ]|\b(Nazaj|Vključeno|Izključeno|kilometrov|sekund|Prestava|Krog|ovinek)\b/
for (const f of srcFiles) {
 if (f === 'vehicles.mjs') continue
 const lines = readFileSync('src/' + f, 'utf8').split('\n')
 lines.forEach((line, n) => {
  const code = line.replace(/\/\/.*$/, '')
  // Painted signs and posters on the circuits are part of the scenery, like real trackside boards.
  if (code.includes('textMap(')) return
  for (const m of code.matchAll(/'([^'\\]|\\.)*'/g)) {
   assert.ok(!slovenian.test(m[0]) || /smallNumbers|nič en dva/.test(code), `${f}:${n + 1} untranslated ${m[0]}`)
  }
 })
}

// 4. Rendering: no placeholder or key left over in any language, plurals and decimals correct.
const sample = {n: 3, i: 2, v: 40, rank: 2, total: 4, lap: 2, laps: 3, d: 1.4, digits: 1, speed: 85, gear: 3, word: 'X', key: 'P', gas: 'G', reverse: 'V', traffic: 'T', repair: 'P',
 house: 'H', song: 'N', quieter: ',', louder: '.', time: '1:02.000', best: '1:00.000', max: 120, hits: 1, damage: 12, penalty: 3, corner: 'C', car: 'Car', weather: 'Dry', driver: 'D',
 mode: 'M', track: 'T', surface: 'asfalt', left: 'a', right: 'b', name: 'N', text: 'tx', where: 'w', balance: 1200, wins: 2, power: 560, top: 210, num: '23', paint: 'p', id: 'pad',
 state: 'On', list: 'NVDA', voice: 'Hazel', version: 'Demo', stage: 'S', hint: 'H', action: 'A', drivetrain: 'awd', award: 500, shift: 'S.', steer: 'st', brake: 'br', above: 'Q'}
for (const lang of LANGUAGES) {
 setLanguage(lang.id)
 for (const k of keys) {
  const out = t(k, sample)
  assert.ok(!/\{\w+/.test(out) && !out.includes('#') && out !== k, `${lang.id}.${k} rendered as ${out}`)
 }
}
setLanguage('sl')
assert.equal(t('unit.metres', {n: 1}), '1 meter')
assert.equal(t('unit.metres', {n: 2}), '2 metra')
assert.equal(t('unit.metres', {n: 4}), '4 metre')
assert.equal(t('unit.metres', {n: 5}), '5 metrov')
assert.equal(t('unit.metres', {n: 102}), '102 metra')
assert.equal(t('race.offsetRight', {d: 1.4, digits: 1}), '1,4 metra desno od sredine.')
assert.equal(t('race.offsetRight', {d: 1, digits: 1}), '1,0 metra desno od sredine.')
assert.equal(t('unit.seconds', {n: 12.345, digits: 2}), '12,35 sekunde')
assert.equal(t('result.service', {n: 4}), 'Na servisu 4 sekunde. Čas je že vštet v rezultat.')
assert.equal(t('result.service', {n: 8}), 'Na servisu 8 sekund. Čas je že vštet v rezultat.')
assert.equal(t('race.serviceLeft', {n: 1}), 'Do konca servisa ena sekunda.')
assert.equal(t('race.serviceLeft', {n: 2}), 'Do konca servisa dve sekundi.')
assert.equal(t('career.detail', {balance: 1200, wins: 2}), 'Dobroimetje 1200 točk. Zmage 2.')
assert.equal(t('career.detail', {balance: 12000, wins: 2}), 'Dobroimetje 12.000 točk. Zmage 2.')
assert.equal(t('unit.kmh', {n: 103}), '103 kilometri na uro')
assert.equal(t('unit.px', {n: 1}), '1 pika')
// Key names are named as keys, so the Slovenian case stays right for any binding (0.7.0 said "drži puščico gor").
assert.equal(t('race.start', {mode: 'Prosti trening', weather: 'Suho', gas: t('key.ArrowUp')}), 'Prosti trening. Suho. Za plin drži tipko Puščica gor.')
assert.equal(t('race.flatLeft', {key: 'P'}), 'Predrta leva guma. Za servis pritisni tipko P.')
setLanguage('en')
assert.equal(t('unit.metres', {n: 1}), '1 metre')
assert.equal(t('unit.metres', {n: 5}), '5 metres')
assert.equal(t('race.offsetLeft', {d: 1.4, digits: 1}), '1.4 metres left of centre.')
assert.equal(t('unit.seconds', {n: 12.345, digits: 2}), '12.35 seconds')
assert.equal(t('race.serviceLeft', {n: 1}), 'One second of service left.')
assert.equal(t('career.detail', {balance: 12000, wins: 1}), 'Balance 12,000 points. Wins 1.')
assert.equal(t('setup.startHint', {gas: t('key.ArrowUp'), reverse: 'V'}), 'Hold the Up arrow key for throttle. To reverse from a standstill, hold the V key.')
assert.equal(t('call.right'), 'Now right.')
assert.equal(t('unit.px', {n: 1}), '1 pixel')
assert.equal(t('missing.key'), 'missing.key')
assert.equal(t('keys.detail', {key: 'Y', above: 'A'}), 'Enter starts changing a key. Y is physically below A.')
// German, Italian, French and Spanish: plural forms (French singular below two, Spanish plural after decimals),
// separators, the "many" form for millions and the co-driver's direction calls.
const exact = {
 de: [['unit.metres', {n: 1}, '1 Meter'], ['unit.seconds', {n: 1}, '1 Sekunde'], ['unit.seconds', {n: 12.345, digits: 2}, '12,35 Sekunden'],
  ['race.offsetLeft', {d: 1.4, digits: 1}, '1,4 Meter links der Mitte.'], ['race.serviceLeft', {n: 1}, 'Noch eine Sekunde Service.'],
  ['race.serviceLeft', {n: 8}, 'Noch 8 Sekunden Service.'], ['career.detail', {balance: 12000, wins: 1}, 'Guthaben 12.000 Punkte. Siege 1.'],
  ['setup.startHint', {gas: 'Pfeil nach oben', reverse: 'V'}, 'Halte für Gas die Taste Pfeil nach oben. Um aus dem Stand rückwärts zu fahren, halte die Taste V.'],
  ['call.right', {}, 'Jetzt rechts.'], ['call.left', {}, 'Jetzt links.'], ['history.count', {n: 7}, 'Letzte 7 Fahrten.']],
 it: [['unit.metres', {n: 1}, '1 metro'], ['unit.metres', {n: 5}, '5 metri'], ['unit.metres', {n: 1000000}, '1.000.000 di metri'],
  ['race.offsetLeft', {d: 1, digits: 1}, '1,0 metri a sinistra del centro.'], ['race.serviceLeft', {n: 1}, 'Manca un secondo alla fine dell’assistenza.'],
  ['career.detail', {balance: 12000, wins: 1}, 'Saldo 12.000 punti. Vittorie 1.'], ['call.right', {}, 'Ora destra.'], ['call.out', {}, 'Raddrizza.']],
 fr: [['unit.metres', {n: 1}, '1 mètre'], ['unit.metres', {n: 5}, '5 mètres'], ['unit.metres', {n: 1000000}, '1\u202f000\u202f000 de mètres'],
  ['race.offsetLeft', {d: 1.4, digits: 1}, '1,4 mètre à gauche du centre.'], ['unit.seconds', {n: 12.345, digits: 2}, '12,35 secondes'],
  ['career.detail', {balance: 12000, wins: 1}, 'Solde 12\u202f000 points. Victoires 1.'], ['call.right', {}, 'Maintenant à droite.'], ['history.count', {n: 7}, '7 dernières courses.']],
 es: [['unit.metres', {n: 1}, '1 metro'], ['race.offsetLeft', {d: 1, digits: 1}, '1,0 metros a la izquierda del centro.'],
  ['race.offsetLeft', {d: 1.4, digits: 1}, '1,4 metros a la izquierda del centro.'], ['unit.metres', {n: 1000000}, '1.000.000 de metros'],
  ['career.detail', {balance: 12000, wins: 1}, 'Saldo 12.000 puntos. Victorias 1.'], ['race.serviceLeft', {n: 8}, 'Quedan 8 segundos de asistencia.'],
  ['call.right', {}, 'Ahora derecha.'], ['call.lift', {}, 'Suelta gas.']]
}
for (const [id, cases] of Object.entries(exact)) {
 setLanguage(id)
 for (const [k, p, want] of cases) assert.equal(t(k, p), want, `${id}.${k}`)
}
setLanguage('en')

// 5. Language detection and validation.
assert.equal(detectLanguage(['sl-SI', 'en-US']), 'sl')
assert.equal(detectLanguage(['de-DE', 'en-GB']), 'de')
assert.equal(detectLanguage(['de-AT']), 'de')
assert.equal(detectLanguage(['it-IT']), 'it')
assert.equal(detectLanguage(['fr-CA']), 'fr')
assert.equal(detectLanguage(['es-MX']), 'es')
assert.equal(detectLanguage(['hr-HR', 'pl-PL']), 'en', 'languages without a catalog yet fall back to English')
assert.equal(detectLanguage([]), 'en')
assert.ok(isLanguage('en') && !isLanguage('xx') && !isLanguage(undefined))

// 6. Track, surface, traffic and vehicle text follow the language.
setLanguage('en'); setCircuit(2)
assert.equal(courses[2].name, 'Karst Circuit')
assert.equal(corners[0].word, 'Long right')
assert.equal(surfaces[1], 'gravel')
const me = {s: 100, d: 0, v: 20}, ai = [{s: 112, d: 2, v: 18}]
assert.equal(describeCars(me, ai, false), 'Nika ahead right, 12 metres.')
assert.equal(describeCars(me, [{s: 100.5, d: -2, v: 20}], true), 'Opponent on your left, 2 metres.')
assert.equal(describeCars(me, [], false), 'You are driving alone.')
setLanguage('sl')
assert.equal(courses[2].name, 'Kraški krog')
assert.equal(describeCars(me, ai, false), 'Nika spredaj desno, 12 metrov.')
assert.equal(nearby(me, ai, false)[0].where, 'aheadRight')
for (const v of vehicles) {
 assert.deepEqual(vehicleText(v, 'specs', 'sl'), v.specs)
 for (const lang of LANGUAGES.filter(l => l.id !== SOURCE_LANGUAGE)) {
  // Every catalog language has its own vehicle text: same number of lines, no Slovenian left, no copy of English.
  assert.ok(v.text?.[lang.id], `${v.id}: no ${lang.id} text`)
  assert.equal(vehicleText(v, 'specs', lang.id).length, v.specs.length, `${v.id} ${lang.id}`)
  assert.ok(!/[čšž]/.test(vehicleText(v, 'specs', lang.id).join(' ') + vehicleText(v, 'drivetrainSpeech', lang.id)), `${v.id} ${lang.id}`)
  if (lang.id !== 'en') assert.notDeepEqual(vehicleText(v, 'specs', lang.id), vehicleText(v, 'specs', 'en'), `${v.id} ${lang.id}`)
 }
 assert.deepEqual(vehicleText(v, 'specs', 'hr'), v.specs, 'missing language falls back to the source')
}

// 7. Saved results are rendered in the current language.
const data = {v: RESULT_VERSION, mode: 'career', circuit: 0, lesson: -1, rank: 2, time: 102.1, career: true, award: 300, balance: 900, promoted: 1,
 best: 33.456, elapsed: 34, max: 131, hits: 1, damage: 7, penalty: 3, serviceTime: 4, lost: .4, worst: 1, vehicleId: 'ferrari-458-italia', weather: 1,
 assists: {automatic: true, autoSteer: false, keyAssist: true, autoBrake: false}}
setLanguage('sl')
let r = resultText(data)
assert.equal(r.head, 'Kariera. Lydden Hill. Mesto 2 od 4. 1:42.100')
assert.deepEqual(r.lines, [
 'Napreduješ v naslednji izziv: Mokri izziv.', 'Osvojene točke 300. Dobroimetje 900.', 'Najboljši krog 33,46 sekunde. Največja hitrost 131 kilometrov na uro.',
 'Trki: 1. Poškodbe: 7 odstotkov. Časovni pribitek: 3 sekunde.', 'Na servisu 4 sekunde. Čas je že vštet v rezultat.',
 'V ovinku Devil’s Elbow si bil 0,40 sekunde nad priporočeno hitrostjo. Naslednjič zaviraj prej.',
 'Ferrari 458 Italia. Dež. Samodejno prestavljanje. Krmiljenje ročno z vodenimi puščicami. Zaviranje ročno.'])
setLanguage('en')
r = resultText(data)
assert.equal(r.head, 'Career. Lydden Hill. Position 2 of 4. 1:42.100')
assert.deepEqual(r.lines, [
 'You advance to the next challenge: Wet challenge.', 'Points earned 300. Balance 900.',
 'Best lap 33.46 seconds. Top speed 131 kilometres per hour.', 'Impacts: 1. Damage: 7 percent. Time penalty: 3 seconds.',
 'In service for 4 seconds. The time is already included in the result.',
 'In corner Devil’s Elbow you were 0.40 seconds above the recommended speed. Brake earlier next time.',
 'Ferrari 458 Italia. Rain. Automatic shifting. Steering manual with guided arrows. Braking manual.'])
assert.equal(driverText({automatic: false, autoSteer: true, autoBrake: true}), 'Manual shifting. Steering automatic. Braking assisted.')
const summaries = {
 de: ['Karriere. Lydden Hill. Platz 2 von 4. 1:42.100', 'Beste Runde 33,46 Sekunden. Höchstgeschwindigkeit 131 Kilometer pro Stunde.',
  'Ferrari 458 Italia. Regen. Automatisches Schalten. Lenken manuell mit geführten Pfeilen. Bremsen manuell.'],
 it: ['Carriera. Lydden Hill. Posizione 2 su 4. 1:42.100', 'Giro migliore 33,46 secondi. Velocità massima 131 chilometri orari.',
  'Ferrari 458 Italia. Pioggia. Cambio automatico. Sterzo manuale con frecce guidate. Frenata manuale.'],
 fr: ['Carrière. Lydden Hill. Position 2 sur 4. 1:42.100', 'Meilleur tour 33,46 secondes. Vitesse maximale 131 kilomètres heure.',
  'Ferrari 458 Italia. Pluie. Passage automatique des rapports. Direction manuelle avec flèches guidées. Freinage manuel.'],
 es: ['Carrera deportiva. Lydden Hill. Posición 2 de 4. 1:42.100', 'Mejor vuelta 33,46 segundos. Velocidad máxima 131 kilómetros por hora.',
  'Ferrari 458 Italia. Lluvia. Cambio de marchas automático. Dirección manual con flechas guiadas. Frenada manual.']
}
for (const [id, [head, best, driver]] of Object.entries(summaries)) {
 setLanguage(id)
 r = resultText(data)
 assert.equal(r.head, head, id)
 assert.equal(r.lines.length, 7, id)
 assert.equal(r.lines[2], best, id)
 assert.equal(r.lines[6], driver, id)
 assert.ok(r.lines[5].includes('Devil’s Elbow') && r.lines[5].includes('0,40'), id)
}
setLanguage('de')
assert.equal(describeCars(me, ai, false), 'Nika vorne rechts, 12 Meter.')
setLanguage('fr')
assert.equal(describeCars(me, [{s: 100.5, d: -2, v: 20}], true), 'Adversaire à votre gauche, 2 mètres.')
setLanguage('en')
assert.throws(() => resultText({v: 99}))
// A damaged entry throws, so the stored text is shown instead of key names.
assert.throws(() => resultText({v: RESULT_VERSION, mode: 1, track: 0}))
assert.throws(() => resultText({...data, circuit: 9}))
assert.throws(() => resultText({...data, weather: 7}))
assert.throws(() => resultText({v: RESULT_VERSION, mode: 'race'}), 'missing fields must not become zeros')
assert.throws(() => resultText({...data, time: undefined}))
assert.throws(() => resultText({...data, vehicleId: 'unknown-car'}))
assert.throws(() => resultText({...data, award: undefined}), 'career points must be stored')
assert.throws(() => resultText({...data, assists: {}}), 'assists must be stored')
assert.throws(() => resultText({...data, mode: 'school', career: false, elapsed: 30, lesson: undefined}), 'a school drive needs its corner')
assert.doesNotThrow(() => resultText({...data, mode: 'school', career: false, elapsed: 30, lesson: 2}))
assert.throws(() => resultText({...data, career: false}), 'a career entry must keep its career data')
assert.throws(() => resultText({...data, mode: 'race'}), 'only career entries carry career data')
setLanguage('sl')

// 8. Voice choice and speech routing.
globalThis.window ??= {}
const {pickVoice, speechRoute, speechFailure} = await import('./src/audio.mjs')
assert.equal(speechFailure('interrupted'), 'ignore')
assert.equal(speechFailure('canceled'), 'ignore')
assert.equal(speechFailure('voice-unavailable'), 'voice', 'a removed voice is skipped')
assert.equal(speechFailure('network'), 'voice', 'an online voice without a connection is skipped')
assert.equal(speechFailure('audio-busy'), 'transient', 'a busy audio device must not disable the voice')
assert.equal(speechFailure(undefined), 'transient')
assert.deepEqual(pickVoice([{name: 'Online', lang: 'de-DE', localService: false, default: true}, {name: 'Local', lang: 'de-DE', localService: true}], {lang: 'en', bcp: 'en-GB', source: 'sl', host: false}).name, 'Local', 'without a host the last resort is still a local voice')
const voices = [{name: 'Natural Sonia', lang: 'en-GB', localService: false}, {name: 'Microsoft David', lang: 'en-US', localService: true},
 {name: 'Microsoft Hazel', lang: 'en-GB', localService: true}, {name: 'Microsoft Lado', lang: 'sl-SI', localService: true}]
const pick = o => pickVoice(voices, {source: 'sl', host: true, hostName: 'Microsoft Lado', bcp: o.lang === 'en' ? 'en-GB' : 'sl-SI', ...o})
assert.deepEqual(pick({lang: 'sl'}), {page: null, name: 'Microsoft Lado', missing: false}, 'Slovenian keeps the host voice')
assert.equal(pick({lang: 'en'}).name, 'Microsoft Hazel', 'local voice of the default region')
assert.equal(pick({lang: 'en', region: 'en-US'}).name, 'Microsoft David', 'player region first')
assert.equal(pick({lang: 'en', region: 'sl-SI'}).name, 'Microsoft Hazel')
assert.equal(pickVoice([{name: 'Hazel', lang: 'EN_gb', localService: true}, {name: 'David', lang: 'en-US', localService: true}], {lang: 'en', bcp: 'en-GB', source: 'sl', host: true}).name, 'Hazel')
assert.equal(pick({lang: 'en', wanted: 'Microsoft David'}).name, 'Microsoft David')
assert.equal(pick({lang: 'en', wanted: 'Removed voice'}).name, 'Microsoft Hazel', 'an uninstalled choice falls back to automatic')
assert.equal(pick({lang: 'en', wanted: 'Natural Sonia'}).name, 'Natural Sonia', 'an online voice only when chosen by hand')
assert.deepEqual(pickVoice(voices.slice(0, 1), {lang: 'en', bcp: 'en-GB', source: 'sl', host: true, hostName: 'Microsoft Lado'}), {page: null, name: 'Microsoft Lado', missing: true}, 'automatic never picks an online voice')
assert.equal(pick({lang: 'en', avoid: new Set(['Microsoft Hazel'])}).name, 'Microsoft David', 'a voice that failed is skipped')
assert.equal(pick({lang: 'en', wanted: 'Microsoft David', avoid: new Set(['Microsoft David'])}).name, 'Microsoft Hazel')
assert.deepEqual(pickVoice([], {lang: 'en', bcp: 'en-GB', source: 'sl', host: true, hostName: 'Microsoft Lado'}), {page: null, name: 'Microsoft Lado', missing: true})
const route = o => speechRoute({pilot: false, reader: 'auto', host: true, ready: true, pageVoice: false, ...o})
assert.equal(route({}), 'auto', 'Slovenian menus go to the host as in 0.7.0')
assert.equal(route({pilot: true}), 'system', 'Slovenian co-driver uses the host voice')
assert.equal(route({pageVoice: true}), 'page', 'English menus without a reader use the English voice')
assert.equal(route({pageVoice: true, nvda: true}), 'auto', 'a running screen reader keeps the menus')
assert.equal(route({pageVoice: true, ready: false}), 'auto', 'before the host reports readers, menus go to the host')
assert.equal(route({pageVoice: true, pilot: true, nvda: true}), 'page', 'the English co-driver always uses the English voice')
assert.equal(route({pageVoice: true, reader: 'jaws'}), 'jaws')
assert.equal(route({pageVoice: true, reader: 'system'}), 'page')
assert.equal(route({host: false}), 'page')

console.log(`Language checks passed: ${LANGUAGES.length} languages, ${keys.length} keys, ${used.size} used`)
