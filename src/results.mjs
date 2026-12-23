// Drive results are stored as data and turned into text in the active language when shown.
import {t, hasText} from './i18n.mjs'
import {getVehicle, hasVehicle} from './vehicles.mjs'

export const RESULT_VERSION = 1
const fmt = x => Math.floor(x / 60) + ':' + String(Math.floor(x % 60)).padStart(2, '0') + '.' + String(Math.floor(x * 1000) % 1000).padStart(3, '0')
const seconds = x => t('unit.seconds', {n: x, digits: 2})
const finite = (x, fallback = 0) => Number.isFinite(Number(x)) ? Number(x) : fallback

/** Driving assist summary, for example "Automatic shifting. Steering automatic. Braking assisted." */
export function driverText(c) {
 return t('driver.state', {
  shift: t(c.automatic ? 'driver.shiftAuto' : 'driver.shiftManual'),
  steer: t(c.autoSteer ? 'driver.steerAuto' : c.keyAssist ? 'driver.steerGuided' : 'driver.steerManual'),
  brake: t(c.autoBrake ? 'driver.brakeAuto' : 'driver.brakeManual')
 })
}

/**
 * Collect what a finished drive needs for its summary, without any wording.
 * @param {any} g finished Race
 * @param {any} c profile after career points were added
 * @param {{circuit: number, award: number, promoted: number | null, worst: number}} extra
 */
export function resultData(g, c, extra) {
 return {
  v: RESULT_VERSION,
  mode: g.mode, circuit: extra.circuit, lesson: g.school ? c.lesson : -1,
  rank: g.ai.length && !g.duel ? g.rank : 0,
  starters: g.ai.length && !g.duel ? g.ai.length+1 : 0,
  time: g.time + g.penalty,
  career: !!g.career, award: extra.award, balance: c.balance, promoted: extra.promoted,
  best: isFinite(g.best) ? g.best : null, elapsed: g.elapsed, max: g.max,
  hits: g.hits, damage: Math.round(g.p.damage), penalty: g.penalty, serviceTime: g.serviceTime,
  lost: g.lost, worst: extra.worst,
  vehicleId: getVehicle(c.car).id, weather: g.weather,
  assists: {automatic: !!c.automatic, autoSteer: !!c.autoSteer, keyAssist: !!c.keyAssist, autoBrake: !!c.autoBrake}
 }
}

// A damaged entry throws, so the caller shows the text that was stored with it instead.
const known = key => { if (!hasText(key)) throw new Error('Unknown result field ' + key); return t(key) }
const need = (d, field) => { if (!Number.isFinite(d[field])) throw new Error('Missing result field ' + field); return d[field] }

/** Render saved result data as {head, lines} in the active language. */
export function resultText(d) {
 if (!d || typeof d !== 'object' || d.v !== RESULT_VERSION) throw new Error('Unknown result data')
 for (const field of ['circuit', 'time', 'max', 'hits', 'damage', 'penalty', 'weather']) need(d, field)
 if (d.mode === 'school' ? !Number.isFinite(d.elapsed) : !(d.best === null || Number.isFinite(d.best))) throw new Error('Missing result time')
 if (!hasVehicle(d.vehicleId) || !d.assists || ['automatic', 'autoSteer', 'keyAssist', 'autoBrake'].some(k => typeof d.assists[k] !== 'boolean')) throw new Error('Unknown result vehicle or assists')
 if (d.career !== (d.mode === 'career')) throw new Error('Career entry does not match its mode')
 if (d.career) for (const field of ['award', 'balance']) need(d, field)
 if (d.mode === 'school' && !Number.isInteger(d.lesson)) throw new Error('Missing result lesson')
 const circuit = finite(d.circuit)
 const school = d.mode === 'school'
 const corner = i => known('track.' + circuit + '.corner.' + i + '.name')
 const head = [known('mode.' + d.mode) + '.', known('track.' + circuit + '.label') + '.',
  school ? corner(finite(d.lesson)) + '.' : d.rank ? t('result.rank', {rank: finite(d.rank)}) : '', fmt(finite(d.time))].filter(Boolean).join(' ')
 const lines = []
 if(d.rank && Number.isInteger(d.starters) && d.starters>=2 && d.starters<=6) lines.push(t('result.opponents',{total:d.starters}))
 if (d.career) {
  if (d.promoted !== null && d.promoted !== undefined) lines.push(d.promoted ? t('result.promoted', {stage: known('stage.' + finite(d.promoted))}) : t('result.season'))
  lines.push(t('result.points', {n: finite(d.award), balance: finite(d.balance)}))
 }
 if (!school) lines.push(t('result.best', {best: d.best === null ? '—' : seconds(finite(d.best)), max: finite(d.max)}))
 else lines.push(t('result.section', {time: seconds(finite(d.elapsed)), max: finite(d.max)}))
 lines.push(t('result.hits', {hits: finite(d.hits), damage: finite(d.damage), penalty: finite(d.penalty)}))
 if (d.serviceTime) lines.push(t('result.service', {n: finite(d.serviceTime)}))
 lines.push(d.lost > .13 && Number.isInteger(d.worst) && d.worst >= 0 ? t('result.lost', {corner: corner(d.worst), time: seconds(finite(d.lost))}) : d.hits ? t('result.edges') : t('result.good'))
 lines.push(t('result.summary', {car: getVehicle(d.vehicleId).name, weather: known('weather.' + finite(d.weather)), driver: driverText(d.assists || {})}))
 return {head, lines}
}
