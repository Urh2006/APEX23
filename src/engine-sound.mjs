import {clamp} from './track.mjs'
import {getVehicle} from './vehicles.mjs'

/**
 * @typedef {Object} EnginePerspective
 * @property {number} cutoff
 * @property {number} bass
 * @property {number} body
 *
 * @typedef {Object} RelativeTarget
 * @property {number} along
 * @property {number} across
 * @property {number} range
 * @property {number} closing
 *
 * @typedef {Object} OpponentAudioState
 * @property {string} key
 * @property {number} rate
 */

// RPM anchors for the existing loops, estimated from repeated peaks, not the
// manufacturer's rev limit. The four-cylinder loops carry two pulses per turn.
/** @type {Record<string, number>} */
export const sampleRpm = {
 amgIdle: 900, amgMid: 3000, amgHigh: 5700,
 sportLow: 1395, sportMid: 2910, sportHigh: 4290, eightLow: 960, eightTruck: 4680, eightGT: 5820,
 idle: 1500, idle2: 1695, mid: 3770, roar: 4900, high: 6620,
 stiIdle: 2470, stiMid: 2470, stiHigh: 5370, gtIdle: 1230, gtMid: 3000, gtHigh: 8850
}

// Equal-power crossfades for independently recorded loops. The two
// transitions do not overlap, so the sum of squared weights stays at one.
/**
 * @param {number} rpm
 * @param {number} lowStart
 * @param {number} lowEnd
 * @param {number} highStart
 * @param {number} highEnd
 * @returns {[number, number, number]}
 */
export function bands(rpm, lowStart, lowEnd, highStart, highEnd) {
 const a = clamp((rpm - lowStart) / (lowEnd - lowStart)) * Math.PI / 2
 const b = clamp((rpm - highStart) / (highEnd - highStart)) * Math.PI / 2
 return [Math.cos(a), Math.sin(a) * Math.cos(b), Math.sin(b)]
}

/**
 * @param {boolean} cabin
 * @param {boolean} exhaust
 * @param {number} gas
 * @param {boolean} shifting
 * @returns {EnginePerspective}
 */
export function perspective(cabin, exhaust, gas, shifting) {
 const load = shifting ? 0 : clamp(gas)
 // Keep RPM independent of throttle. At the same road speed, closing the
 // throttle removes intake brightness while leaving the overrun audible.
 if (cabin) return {cutoff: 2400 + 950 * load, bass: 1.5, body: -3 + 2 * load}
 if (exhaust) return {cutoff: 4300 + 3500 * load, bass: 3, body: -2 + load}
 return {cutoff: 7000 + 9500 * load, bass: -1, body: -1 + 3 * load}
}

// Gas in the simulation is filtered. A lift spans multiple render frames,
// so remember that the engine was under load until release or a gear cut.
export class Lift {
 reset() { this.armed = false; this.until = 0 }
 /**
  * @param {number} gas
  * @param {number} rpm
  * @param {number} threshold
  * @param {boolean} shifting
  * @param {number} time
  * @returns {boolean}
  */
 update(gas, rpm, threshold, shifting, time) {
  if (shifting || rpm < threshold) { this.armed = false; return false }
  if (gas > .62 && time >= (this.until || 0)) this.armed = true
  if (!this.armed || gas > .18) return false
  this.armed = false
  this.until = time + .85
  return true
 }
}

/**
 * @param {string | number | undefined} car
 * @param {number} index
 * @param {number} rpm
 * @param {RelativeTarget} relative
 * @returns {OpponentAudioState}
 */
export function opponentSound(car, index, rpm, relative) {
 const audio = getVehicle(car).audio
 const key = index === 1 && audio.opponentAltKey ? audio.opponentAltKey : audio.opponentKey
 // closing is signed along the track. Only its radial component shifts
 // pitch. At the closest point of a pass the radial component is zero.
 const radial = relative.closing * Math.abs(relative.along) / Math.max(1, relative.range)
 const doppler = 343 / (343 - clamp(radial, -75, 65))
 return {key, rate: clamp(rpm / sampleRpm[key], .28, 1.68) * doppler}
}
