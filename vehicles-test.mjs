import {createHash} from 'node:crypto'
import {statSync} from 'node:fs'
import assert from 'node:assert/strict'
import {
 vehicles,
 defaultVehicleId,
 starterVehicleIds,
 parseVehicleRef,
 resolveVehicleId,
 getVehicle,
 validateVehicle,
 validateVehicles,
 palettes,
 EFFECT_KEYS
} from './src/vehicles.mjs'
import {
 STORAGE_KEY,
 PREVIOUS_STORAGE_KEY,
 LEGACY_STORAGE_KEY,
 SCHEMA_VERSION,
 defaultCarColors,
 migrateProfile,
 loadStoredProfile,
 selectVehicle,
 setVehicleColor,
 buyOrSelectVehicle
} from './src/profile.mjs'
import {newCar, gearbox, change, drive, contact} from './src/sim.mjs'
import {Link, encodeReady, parsePeerMessage} from './src/peer.mjs'
import {opponentSound} from './src/engine-sound.mjs'
import {setCircuit} from './src/track.mjs'

// 1. Vehicle registry completeness, fixed legacy mapping, and schema validation
const LEGACY_MAP = [
 [0, 'peugeot-208-wrx'],
 [1, 'boreal-rx-4'],
 [2, 'vihar-rs'],
 [3, 'ferrari-458-italia'],
 [4, 'subaru-impreza-wrx-sti-2005']
]
assert.equal(vehicles.length, 11)
assert.deepEqual(vehicles.filter(v => v.legacyIndex !== undefined).map(v => v.id), LEGACY_MAP.map(([, id]) => id))
for (const [legacyIdx, expectedId] of LEGACY_MAP) {
 assert.equal(parseVehicleRef(legacyIdx), expectedId)
 assert.equal(parseVehicleRef(String(legacyIdx)), expectedId)
 assert.equal(getVehicle(legacyIdx).id, expectedId)
 assert.equal(getVehicle(expectedId).id, expectedId)
 assert.deepEqual(gearbox(legacyIdx), gearbox(expectedId))
}
assert.equal(parseVehicleRef(99), null)
assert.equal(parseVehicleRef('../bad'), null)
assert.equal(resolveVehicleId('unknown-car'), defaultVehicleId)
assert.equal(EFFECT_KEYS.length, 63)
assert.equal(new Set(EFFECT_KEYS).size, EFFECT_KEYS.length)
for(const key of EFFECT_KEYS)assert.ok(statSync(new URL('./src/data/'+key+'.ogg',import.meta.url)).size>0,key)

// Reject invalid vehicle definitions (including digit-only IDs and runtime physics/audio fields)
{
 const base = structuredClone(vehicles[0])
 assert.ok(validateVehicle({...base, id: 'Bad ID!'}).length > 0)
 assert.ok(validateVehicle({...base, id: '3'}).length > 0, 'digit-only IDs must be rejected')
 assert.ok(validateVehicle({...base, id: '12345'}).length > 0, 'numeric IDs must be rejected')
 assert.ok(validateVehicle({...base, price: -10}).length > 0)
 assert.ok(validateVehicle({...base, meta: {...base.meta, category: 'boat'}}).length > 0)
 assert.ok(validateVehicle({...base, model: {builder: 'unknown-mesh'}}).length > 0)
 assert.ok(validateVehicle({...base, model: {...base.model, paletteOverrides: {99: 0xffffff}}}).length > 0)
 assert.ok(validateVehicle({...base, visual: {defaultColor: palettes.length, legacyColorGroup: 'rxColor'}}).length > 0)
 assert.ok(validateVehicle({...base, visual: {defaultColor: 0, legacyColorGroup: 'badGroup'}}).length > 0)
 assert.ok(validateVehicle({...base, specs: []}).length > 0)
 assert.ok(validateVehicle({...base, audio: {...base.audio, bands: [1500, 4000, 3500, 5000]}}).length > 0)
 assert.ok(validateVehicle({...base, audio: {...base.audio, opponentKey: 'missingSample'}}).length > 0)
 assert.ok(validateVehicle({...base, audio: {...base.audio, whine: {}}}).length > 0)
 assert.ok(validateVehicle({...base, audio: {...base.audio, layers: [{id: 'x', key: 'idle', band: 'low', gain: 1, powerBase: .5, pan: 0}]}}).length > 0)
 assert.ok(validateVehicle({...base, audio: {...base.audio, layers: [{id: 'x', key: 'roar', band: 'midHigh', gain: 1, pan: 0}]}}).length > 0)
 assert.ok(validateVehicle({...base, audio: {...base.audio, layers: [null]}}).length > 0)
 assert.ok(validateVehicle({...base, audio: {...base.audio, smoothLoops: {}}}).length > 0)
 assert.ok(validateVehicle({...base, model: {...base.model, paletteOverrides: [0xffffff]}}).length > 0)
 assert.ok(validateVehicle({...base, physics: {...base.physics, ratios: [0, 80, 70, 120, 150, 180, 210]}}).length > 0)
 assert.ok(validateVehicle({...base, physics: {...base.physics, clutchSlipSpeed: 0}}).length > 0)
 assert.ok(validateVehicle({...base, physics: {...base.physics, brakeHighSpeedDrop: .5, brakeHighSpeedSpan: 0}}).length > 0)
 assert.ok(validateVehicle({...base, physics: {...base.physics, progressive: null}}).length > 0)
 assert.ok(validateVehicle({...base, physics: {...base.physics, autoBrake: null}}).length > 0)
 assert.ok(validateVehicle({...base, physics: {...base.physics, powertrain: {kind: 'gt-na', maxAccelGrip: 8.8}}}).length > 0)
 assert.ok(validateVehicles([base, {...base}]).some(e => e.includes('Duplicate vehicle id')))
 // Translated texts are optional, but when present they must match the Slovenian source.
 assert.deepEqual(validateVehicle({...base, text: {en: {specs: base.specs.map(x => 'x'), drivetrainSpeech: 'all wheel drive'}}}), [])
 assert.ok(validateVehicle({...base, text: []}).length > 0)
 assert.ok(validateVehicle({...base, text: {'EN-gb': {}}}).length > 0)
 assert.ok(validateVehicle({...base, text: {en: 'specs'}}).length > 0)
 assert.ok(validateVehicle({...base, text: {en: {specs: base.specs.slice(1)}}}).length > 0)
 assert.ok(validateVehicle({...base, text: {en: {specs: base.specs.map(() => ' ')}}}).length > 0)
 assert.ok(validateVehicle({...base, text: {en: {drivetrainSpeech: ''}}}).length > 0)
}

// 2. Profile migration (0.4-0.6 numeric -> 0.7 stable IDs, ownership, colors, history, rollback safety)
const binds = [['gas', 'Plin', 'ArrowUp'], ['traffic', 'Položaj tekmecev', 'KeyT']]
const basic = {gas: 'ArrowUp', traffic: 'KeyT'}
const blank = {
 profile: -1, circuit: 0, color: 0, carColors: defaultCarColors(), car: defaultVehicleId,
 owned: starterVehicleIds(), balance: 0, wins: 0, level: 0, history: [], bindings: {...basic},
 tyre: 67, beacon: 74, traffic: true, coach: true
}

// Language: profiles from before 0.8.0 stay Slovenian, new ones follow the detected language.
{
 assert.equal(migrateProfile({}, {...blank, lang: 'en'}, binds, basic).lang, 'en')
 assert.equal(migrateProfile({}, {...blank, lang: 'xx'}, binds, basic).lang, 'sl')
 assert.equal(migrateProfile({profile: 0, car: 3}, {...blank, lang: 'en'}, binds, basic).lang, 'sl')
 assert.equal(migrateProfile({profile: 0, lang: 'en'}, {...blank, lang: 'sl'}, binds, basic).lang, 'en')
 assert.equal(migrateProfile({profile: 0, lang: 'klingon'}, {...blank, lang: 'en'}, binds, basic).lang, 'sl')
 // Windows voices are chosen per language; unknown languages and non-text names are dropped.
 const voiced = migrateProfile({profile: 0, voiceName: 'Old', voiceNames: {en: 'Microsoft Hazel', sl: 7, xx: 'Zira'}}, blank, binds, basic)
 assert.deepEqual(voiced.voiceNames, {en: 'Microsoft Hazel'})
 assert.equal('voiceName' in voiced, false)
 assert.deepEqual(migrateProfile({profile: 0, voiceNames: ['x']}, blank, binds, basic).voiceNames, {})
 const data = {v: 1, mode: 1, track: 0}
 const kept = migrateProfile({profile: 0, history: [{head: 'A', lines: ['B'], data}, {head: 'C', lines: [], data: {v: 9}}]}, blank, binds, basic)
 assert.deepEqual(kept.history[0].data, data)
 assert.equal(kept.history[1].data, undefined)
}

// Fresh install
{
 const fresh = migrateProfile({}, blank, binds, basic)
 assert.equal(fresh.schemaVersion, SCHEMA_VERSION)
 assert.equal(fresh.car, 'peugeot-208-wrx')
 assert.deepEqual(fresh.owned, ['peugeot-208-wrx', 'ferrari-458-italia', 'subaru-impreza-wrx-sti-2005', 'brin-s'])
 assert.equal(fresh.color, 0)
 assert.equal(fresh.carColors['ferrari-458-italia'], 2)
 assert.equal(fresh.carColors['subaru-impreza-wrx-sti-2005'], 6)
 assert.equal('gtColor' in fresh, false)
 assert.equal('stiColor' in fresh, false)
}

// Legacy 0.6 save with Peugeot active in orange (4), Boreal purchased, history & custom bindings
{
 const legacy06 = {
  profile: 0, car: 0, color: 4, gtColor: 2, stiColor: 6, owned: [0, 3, 4, 1],
  balance: 450, wins: 2, level: 1,
  history: [{head: 'Hitra dirka. Lydden Hill. 1:42.100', lines: ['Peugeot 208 WRX. Suho.']}],
  bindings: {gas: 'KeyT'}
 }
 const migrated = migrateProfile(legacy06, blank, binds, basic)
 assert.equal(migrated.car, 'peugeot-208-wrx')
 assert.deepEqual(migrated.owned, ['peugeot-208-wrx', 'ferrari-458-italia', 'subaru-impreza-wrx-sti-2005', 'brin-s', 'boreal-rx-4'])
 assert.equal(migrated.color, 4)
 assert.equal(migrated.carColors['peugeot-208-wrx'], 4)
 assert.equal(migrated.carColors['boreal-rx-4'], 4)
 assert.equal(migrated.carColors['ferrari-458-italia'], 2)
 assert.equal(migrated.carColors['subaru-impreza-wrx-sti-2005'], 6)
 assert.equal(migrated.balance, 450)
 assert.equal(migrated.history.length, 1)
 assert.equal(migrated.history[0].head, legacy06.history[0].head)
 assert.equal(migrated.bindings.gas, 'KeyT')
 assert.notEqual(migrated.bindings.traffic, 'KeyT')
}

// Legacy 0.6 save with Ferrari active in emerald (3), rxColor saved as 5, stiColor as 1, Vihar owned
{
 const legacyGt = {profile: 1, car: 3, color: 3, rxColor: 5, stiColor: 1, owned: [0, 2, 3, 4]}
 const migrated = migrateProfile(legacyGt, blank, binds, basic)
 assert.equal(migrated.car, 'ferrari-458-italia')
 assert.equal(migrated.color, 3)
 assert.equal(migrated.carColors['ferrari-458-italia'], 3)
 assert.equal(migrated.carColors['peugeot-208-wrx'], 5)
 assert.equal(migrated.carColors['vihar-rs'], 5)
 assert.equal(migrated.carColors['subaru-impreza-wrx-sti-2005'], 1)
 assert.ok(migrated.owned.includes('vihar-rs'))
}

 // Corrupted save gracefully recovers without unowned cars, invalid colors or null custom array
{
 const corrupt = {profile: 0, custom: null, car: 'vihar-rs', color: 99, owned: [0, 'ghost-car', 99], carColors: {'peugeot-208-wrx': -1}}
 const safe = migrateProfile(corrupt, blank, binds, basic)
 assert.equal(safe.car, 'peugeot-208-wrx')
 assert.equal(safe.owned.includes('vihar-rs'), false)
 assert.equal(safe.color, 0)
 assert.equal(safe.carColors['peugeot-208-wrx'], 0)
 assert.ok(Array.isArray(safe.custom))
}

// Storage loading leaves legacy apex23-01 untouched (rollback safety), recovers from corrupt/empty apex23-04
{
 const store = new Map([[LEGACY_STORAGE_KEY, JSON.stringify({car: 4, color: 1, balance: 1234, owned: [0, 3, 4]})]])
 const storage = {getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v)}
 const loaded1 = loadStoredProfile(storage, blank, binds, basic)
 assert.equal(loaded1.car, 'subaru-impreza-wrx-sti-2005')
 assert.equal(loaded1.color, 1)
 assert.equal(loaded1.balance, 1234)

 // Corrupt JSON or empty/structurally incomplete apex23-04 falls back to valid apex23-01
 for (const bad of ['{broken json', '{}', '{"profile":0,"custom":null}', 'null', '[]']) {
  store.set(STORAGE_KEY, bad)
  const recovered = loadStoredProfile(storage, blank, binds, basic)
  assert.equal(recovered.car, 'subaru-impreza-wrx-sti-2005', `failed fallback for ${bad}`)
  assert.equal(recovered.balance, 1234, `lost balance for ${bad}`)
 }

 // Null storage (e.g. blocked localStorage) returns safe defaults without throwing
 assert.equal(loadStoredProfile(null, blank, binds, basic).car, defaultVehicleId)

 // Valid apex23-04 takes precedence while leaving apex23-01 intact for Previous/Apex23.exe
 storage.setItem(STORAGE_KEY, JSON.stringify({...loaded1, car: 'ferrari-458-italia'}))
 assert.equal(JSON.parse(store.get(LEGACY_STORAGE_KEY)).car, 4)
 const loaded2 = loadStoredProfile(storage, blank, binds, basic)
 assert.equal(loaded2.car, 'ferrari-458-italia')
}

// A 0.9 profile must survive a rollback and purchases must persist in 0.10.
{
 const old=JSON.stringify({schemaVersion:2,lang:'fr',car:'vihar-rs',owned:['vihar-rs'],balance:3100,
  carColors:{'vihar-rs':4},history:[{head:'Course',lines:['1:20']}]})
 const store=new Map([['apex23-02',old],['apex23-01',JSON.stringify({car:0})]])
 const load=()=>loadStoredProfile({getItem:k=>store.get(k)},blank,binds,basic)
 assert.equal(PREVIOUS_STORAGE_KEY,'apex23-02')
 assert.equal(STORAGE_KEY,'apex23-04')
 const c=load()
 assert.deepEqual([c.car,c.color,c.lang,c.history[0].head],['vihar-rs',4,'fr','Course'])
 for(const [i,id] of ['brin-s','kras-t4','sava-touring','orion-gt','iskra-r'].entries()){
  const v=getVehicle(id)
  assert.equal(v.id,id)
  assert.equal(parseVehicleRef(i+5),null)
  assert.equal(v.physics.corneringGrip,14.8)
  if(id==='orion-gt')assert.match(v.specs[1],/304 kilometre /)
  if(id==='iskra-r')assert.match(v.specs[1],/342 kilometrov /)
  for(const key of ['wheelbase','wheelRadius']){
   const bad=structuredClone(v)
   delete bad.physics[key]
   assert.ok(validateVehicle(bad).some(e=>e.includes(key)))
  }
  assert.equal(c.carColors[id],v.visual.defaultColor)
  assert.equal(buyOrSelectVehicle(c,id).bought,i>0)
  assert.equal(buyOrSelectVehicle(c,id).bought,false)
  setVehicleColor(c,i)
  const peer=parsePeerMessage(encodeReady(2,id,i))
  assert.deepEqual([peer.car,peer.color,peer.knownVehicle],[id,i,true])
  store.set(STORAGE_KEY,JSON.stringify(c))
  const saved=load()
  assert.deepEqual([saved.car,saved.color,saved.balance],[id,i,c.balance])
  assert.deepEqual(saved.owned,c.owned)
  assert.deepEqual(saved.carColors,c.carColors)
 }
 assert.equal(c.balance,0)
 assert.equal(store.get('apex23-02'),old)
 store.set(STORAGE_KEY,'{}')
 assert.equal(load().car,'vihar-rs')
}

// 3. Ownership purchase flow & independent per-vehicle colors
{
 const c = migrateProfile({balance: 1500}, blank, binds, basic)
 setVehicleColor(c, 4) // Peugeot -> orange
 const buy = buyOrSelectVehicle(c, 'vihar-rs')
 assert.equal(buy.ok, true)
 assert.equal(buy.bought, true)
 assert.equal(c.balance, 300)
 assert.equal(c.car, 'vihar-rs')
 assert.equal(c.color, 0) // Vihar starts at its own default color, independent of Peugeot
 setVehicleColor(c, 5) // Vihar -> purple
 const noFunds = buyOrSelectVehicle(c, 'boreal-rx-4')
 assert.equal(noFunds.ok, false)
 assert.equal(noFunds.needed, 350)
 assert.equal(c.car, 'vihar-rs')

 selectVehicle(c, 'peugeot-208-wrx', c.car)
 assert.equal(c.color, 4)
 selectVehicle(c, 'vihar-rs', c.car)
 assert.equal(c.color, 5)
 selectVehicle(c, 'ferrari-458-italia', c.car)
 assert.equal(c.color, 2)
 setVehicleColor(c, 3)
 selectVehicle(c, 'subaru-impreza-wrx-sti-2005', c.car)
 assert.equal(c.color, 6)
 selectVehicle(c, 'ferrari-458-italia', c.car)
 assert.equal(c.color, 3)
}

// 4. Simulation physics, shift duration and collision dimensions driven by registry
setCircuit(0)
{
 const pRx = newCar(0, 0, 'peugeot-208-wrx')
 const pGt = newCar(0, 0, 'ferrari-458-italia')
 const pSti = newCar(0, 0, 'subaru-impreza-wrx-sti-2005')
 change(pRx, 2, () => {})
 change(pGt, 2, () => {})
 change(pSti, 2, () => {})
 assert.equal(pRx.shift, .095)
 assert.equal(pGt.shift, .055)
 assert.equal(pSti.shift, .22)

 // Dimension-driven collision: 4.2m apart collides for two 458 Italias (4.527m) but not two 208 WRXs (3.965m)
 const rxA = newCar(100, 0, 'peugeot-208-wrx'), rxB = newCar(104.2, 0, 'peugeot-208-wrx')
 assert.equal(contact(rxA, rxB, () => {}, {damage: true}), undefined)
 const gtA = newCar(100, 0, 'ferrari-458-italia'), gtB = newCar(104.2, 0, 'ferrari-458-italia')
 gtA.v = 30; gtB.v = 10
 const hit = contact(gtA, gtB, () => {}, {damage: true})
 assert.ok(hit && hit.severity >= 2 && gtA.damage > 0 && gtB.damage > 0)
}

// 5. Synchronized two-client duel (matched 0.7.0+ clients) & parser compatibility
{
 const hostEvents = [], guestEvents = []
 const host = new Link((k, d) => hostEvents.push([k, d]))
 const guest = new Link((k, d) => guestEvents.push([k, d]))
 host.host = true
 guest.host = false

 const chHost = {readyState: 'open', bufferedAmount: 0, send(msg) { chGuest.onmessage?.({data: msg}) }}
 const chGuest = {readyState: 'open', bufferedAmount: 0, send(msg) { chHost.onmessage?.({data: msg}) }}
 host.attachChannel(chHost)
 guest.attachChannel(chGuest)
 chHost.onopen()
 chGuest.onopen()
 assert.equal(host.active, true)
 assert.equal(guest.active, true)

 host.ready(2, 'ferrari-458-italia', 3)
 guest.ready(0, 'subaru-impreza-wrx-sti-2005', 5)

 assert.equal(guest.remoteCircuit, 2)
 assert.equal(guest.remoteCar, 'ferrari-458-italia')
 assert.equal(guest.remoteColor, 3)
 assert.equal(host.remoteCar, 'subaru-impreza-wrx-sti-2005')
 assert.equal(host.remoteColor, 5)
 assert.equal(host.me && host.them, true)
 assert.equal(guest.me && guest.them, true)

 // Telemetry exchange preserves Subaru 870 rpm idle and high-speed Ferrari state
 const subaruState = {...newCar(125.5, 2.5, 'subaru-impreza-wrx-sti-2005'), v: 0, rpm: 870}
 guest.state(subaruState, 0)
 assert.equal(host.other.s, 125.5)
 assert.equal(host.other.rpm, 870)

 const ferrariState = {...newCar(130, -2.5, 'ferrari-458-italia'), v: 89.5, rpm: 8920}
 host.state(ferrariState, 98.425)
 assert.equal(guest.other.v, 89.5)
 assert.equal(guest.other.rpm, 8920)
 assert.equal(guest.other.time, 98.425)

 // Host-authoritative impact relay; spoofed guest->host impact ignored
 host.send('impact|18|-2|1')
 guest.send('impact|40|2|-1')
 assert.deepEqual(guestEvents.find(([k]) => k === 'impact'), ['impact', {severity: 18, zone: -2, side: 1}])
 assert.equal(hostEvents.find(([k]) => k === 'impact'), undefined)

 // Wire format: matched 0.7+ clients exchange slug+color; legacy 0.6 regex does not match new ready format
 const readyWire = encodeReady(2, 'ferrari-458-italia', 3)
 assert.equal(readyWire, 'ready|2|ferrari-458-italia|3')
 assert.equal(/^ready\|([0-2])\|([0-4])$/.test(readyWire), false, 'duels require matched 0.7+ clients')
 assert.deepEqual(parsePeerMessage('ready|1|3', false), {kind: 'ready', circuit: 1, car: 'ferrari-458-italia', color: 2, knownVehicle: true})
 assert.deepEqual(parsePeerMessage('ready|0|future-hypercar-99|4', false), {kind: 'ready', circuit: 0, car: defaultVehicleId, color: 4, knownVehicle: false})
 assert.equal(parsePeerMessage('ready|0|99', false), null)
 assert.equal(parsePeerMessage('ready|0|../escape', false), null)
 assert.equal(parsePeerMessage('ready|9|peugeot-208-wrx|0', false), null)

 // Opponent audio routing by stable ID
 const rel = {along: 10, across: 2, range: Math.hypot(10, 2), closing: 5}
 assert.equal(opponentSound('ferrari-458-italia', 0, 6000, rel).key, 'gtHigh')
 assert.equal(opponentSound('subaru-impreza-wrx-sti-2005', 0, 5000, rel).key, 'stiHigh')
 assert.equal(opponentSound('peugeot-208-wrx', 0, 5000, rel).key, 'roar')
 assert.equal(opponentSound('peugeot-208-wrx', 1, 5000, rel).key, 'high')
}

assert.equal(new Set(vehicles.filter(v=>v.physics.powertrain.kind==='sport').map(v=>v.audio.opponentKey)).size,5)

// Geometry is real Three.js. Only the canvas used for decals is a stub.
{
 const {buildCar}=await import('./src/car.mjs')
 const {disposeCar}=await import('./src/view.mjs')
 const {Scene}=await import('./src/three.module.min.js')
 const ctx=new Proxy({},{get:()=>()=>{}})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 const scene=new Scene(),shapes=new Set()
 for(const v of vehicles){
  let full=0
  for(const simple of [false,true]){
   const model=buildCar(scene,{car:v.id},simple)
   assert.equal(model.wheels.length,4)
   assert.equal(model.doors.length,2)
   let points=0
   model.g.traverse(o=>{
    if(!o.isMesh)return
    const xyz=o.geometry.attributes.position
    assert.ok(xyz.array.every(Number.isFinite),v.id)
    points+=xyz.count
   })
   if(!simple){
    full=points
    const shape=createHash('sha256')
    model.body.traverse(o=>{
     if(o.isMesh&&!model.doors.includes(o.parent))shape.update(o.geometry.attributes.position.array)
    })
    shapes.add(shape.digest('hex'))
   }else assert.ok(points<full,v.id)
   scene.remove(model.g)
   disposeCar(model)
  }
 }
 assert.equal(shapes.size,vehicles.length)
 delete globalThis.document
}

// 6. Race service recovery & AudioMix loop key replacement check
{
 globalThis.window = {}
 globalThis.document = {
  body: {},
  getElementById: () => ({getContext: () => ({}), textContent: '', innerHTML: ''})
 }
 globalThis.getComputedStyle = () => ({getPropertyValue: () => '#ffffff'})
 const {Race} = await import('./src/race.mjs')
 const ignitions = []
 const fakeAudio = {
  ignition: (car, mode) => ignitions.push([car, mode]),
  play: () => {}, say: () => {}, tone: () => {}, effect: () => {}, exitChime: () => {}
 }
 const cSti = {car: 'subaru-impreza-wrx-sti-2005', color: 6, cam: 1, automatic: true, autoBrake: false, autoSteer: false, damage: true, laps: 2, weather: 0, level: 0, difficulty: 0, navigator: true, traffic: true, coach: true, sayGround: true, exitCue: 0, interval: 0, lesson: 0}
 const raceSti = new Race(cSti, 'free', fakeAudio, new Link(() => {}), () => {})
 assert.deepEqual(ignitions, [['subaru-impreza-wrx-sti-2005', 'race']])
 raceSti.go = true
 raceSti.p.damage = 40
 raceSti.service()
 raceSti.serviceStep(4.1)
 assert.equal(raceSti.p.rpm, 920)
 assert.equal(raceSti.p.damage, 0)

 // Verify AudioMix.loop replaces source if an existing loop ID switches sample key
 const param = () => ({value: 0, setTargetAtTime(v) { this.value = v }})
 const stopped = []
 const makeNode = tag => ({
  tag, gain: param(), pan: param(), threshold: param(), ratio: param(), attack: param(), release: param(),
  frequency: param(), Q: param(), delayTime: param(), playbackRate: param(), positionX: param(), positionZ: param(),
  connect(x) { return x }, disconnect() {}, start() {}, stop() { stopped.push(tag) }
 })
 let srcSeq = 0
 globalThis.AudioContext = class {
  currentTime = 1
  createGain = () => makeNode('g'); createWaveShaper = () => makeNode('ws'); createDynamicsCompressor = () => makeNode('c')
  createStereoPanner = () => makeNode('p'); createBiquadFilter = () => makeNode('f'); createDelay = () => makeNode('d')
  createBufferSource = () => makeNode('src' + (++srcSeq)); createPanner = () => makeNode('sp'); createOscillator = () => makeNode('o')
  async decodeAudioData() { return {duration: 1, numberOfChannels: 2} }
 }
 globalThis.fetch = async () => ({arrayBuffer: async () => new ArrayBuffer(0)})
 const {AudioMix} = await import('./src/audio.mjs')
 const audio = new AudioMix({music: 0, speak: false, rate: 115, effects: 72, tyre: 67, fansVol: 65, uiVol: 65, exitVol: 78, voice: 96, copilot: 100, turnPan: 60, cam: 0, navigator: false, engine: 74, enemies: 46, groundVol: 70, amb: 64, beacon: 74, edgeVol: 90, car: 'peugeot-208-wrx'})
 await audio.ready
 audio.loop('sharedSlot', 'idle', 'motor', .5, 1, 0)
 assert.equal(audio.loops.sharedSlot.key, 'idle')
 audio.loop('sharedSlot', 'gtIdle', 'motor', .5, 1, 0)
 assert.equal(audio.loops.sharedSlot.key, 'gtIdle')
 assert.ok(stopped.includes('src1'), 'old loop source should stop when sample key changes')
}

console.log('Vehicle registry, migration, ownership, colors, physics, audio and duel tests passed')
