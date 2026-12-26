import {newCar} from './sim.mjs'
import {clamp} from './track.mjs'
import {
 defaultVehicleId,
 getVehicle,
 normalizeColor,
 parseVehicleRef,
 VEHICLE_ID_PATTERN
} from './vehicles.mjs'

/**
 * @typedef {{kind: 'ready', circuit: number, car: string, color: number, knownVehicle: boolean}} PeerReadyMessage
 * @typedef {{kind: 'control', event: 'ready' | 'pause' | 'resume' | 'leave' | 'go' | 'again' | 'horn'}} PeerControlMessage
 * @typedef {{kind: 'impact', severity: number, zone: number, side: number}} PeerImpactMessage
 * @typedef {{kind: 'telemetry', values: number[]}} PeerTelemetryMessage
 * @typedef {PeerReadyMessage | PeerControlMessage | PeerImpactMessage | PeerTelemetryMessage} PeerMessage
 */

// Live duels require matched 0.7.0+ clients (0.6.0 peers reject string vehicle IDs).
// Inbound parsing still accepts legacy numeric indices (0-4) for parser compatibility.
const READY_RE = /^ready\|([0-2])\|([a-z0-9][a-z0-9-]{0,47})(?:\|([0-6]))?$/
const LEGACY_INDEX_RE = /^[0-4]$/
const IMPACT_RE = /^impact\|(\d{1,2})\|(-?[12])\|(-?1)$/
const CONTROL_EVENTS = new Set(['ready', 'pause', 'resume', 'leave', 'go', 'again', 'horn'])

/**
 * Encode a duel readiness message using the stable vehicle ID and selected paint index.
 * @param {number} circuit
 * @param {string | number} carRef
 * @param {number} [color]
 * @returns {string}
 */
export function encodeReady(circuit, carRef, color) {
 const c = clamp(Math.round(Number(circuit) || 0), 0, 2)
 const vehicle = getVehicle(carRef)
 const col = normalizeColor(color, vehicle.visual.defaultColor)
 return `ready|${c}|${vehicle.id}|${col}`
}

/**
 * Parse and validate an inbound duel data-channel message.
 * Supports both stable vehicle IDs (0.7+) and legacy numeric indices (0-4).
 * @param {unknown} data
 * @param {boolean} isHost
 * @returns {PeerMessage | null}
 */
export function parsePeerMessage(data, isHost) {
 if (typeof data !== 'string' || data.length > 190) return null

 const choice = READY_RE.exec(data)
 if (choice) {
  const token = choice[2]
  if (!VEHICLE_ID_PATTERN.test(token) && !LEGACY_INDEX_RE.test(token)) return null
  const parsed = parseVehicleRef(token)
  const car = parsed ?? defaultVehicleId
  const vehicle = getVehicle(car)
  const color = choice[3] !== undefined ? normalizeColor(+choice[3], vehicle.visual.defaultColor) : vehicle.visual.defaultColor
  return {kind: 'ready', circuit: +choice[1], car, color, knownVehicle: parsed !== null}
 }

 if (CONTROL_EVENTS.has(data)) {
  return {kind: 'control', event: /** @type {PeerControlMessage['event']} */ (data)}
 }

 const impact = IMPACT_RE.exec(data)
 if (impact) {
  if (isHost) return null
  return {kind: 'impact', severity: clamp(+impact[1], 2, 46), zone: +impact[2], side: +impact[3]}
 }

 try {
  const a = JSON.parse(data)
  if (!Array.isArray(a) || a.length !== 14 || !a.every(x => typeof x === 'number' && Number.isFinite(x))) return null
  return {kind: 'telemetry', values: a}
 } catch {
  return null
 }
}

// One data channel. Player exchanges the two SDP descriptions manually.
export class Link {
 constructor(cb) {
  this.event = cb
  this.other = newCar(0, 2.4)
  this.code = ''
  this.lan = true
  this.active = false
  this.host = false
  this.remoteCircuit = 0
  this.remoteCar = defaultVehicleId
  this.remoteColor = getVehicle(defaultVehicleId).visual.defaultColor
  this.me = false
  this.them = false
 }

 stop() {
  this.active = false
  this.remoteCircuit = 0
  this.remoteCar = defaultVehicleId
  this.remoteColor = getVehicle(defaultVehicleId).visual.defaultColor
  this.code = ''
  this.me = false
  this.them = false
  if (this.pc) { this.pc.onconnectionstatechange = null; this.pc.close(); this.pc = null }
  this.ch = null
 }

 /** @param {unknown} data */
 handleMessage(data) {
  const msg = parsePeerMessage(data, !!this.host)
  if (!msg) return
  if (msg.kind === 'ready') {
   this.remoteCircuit = msg.circuit
   this.remoteCar = msg.car
   this.remoteColor = msg.color
   this.them = true
   this.event('ready')
   return
  }
  if (msg.kind === 'control') {
   if (msg.event === 'ready') this.them = true
   this.event(msg.event)
   return
  }
  if (msg.kind === 'impact') {
   this.event('impact', {severity: msg.severity, zone: msg.zone, side: msg.side})
   return
  }
  const a = msg.values, b = this.other
  b.s = clamp(a[0], -9000, 9000); b.d = clamp(a[1], -20, 20); b.v = clamp(a[2], -15, 130); b.yaw = clamp(a[3], -3.15, 3.15)
  b.rpm = clamp(a[4], 500, 14000); b.wind = a[5] % 1000; b.brake = clamp(a[6]); b.wheel = clamp(a[7], -1, 1); b.time = clamp(a[8], 0, 30000)
  b.damage = clamp(a[9], 0, 100); b.puncture = Math.sign(a[10]); b.impactZone = clamp(Math.round(a[11]), -2, 2); b.service = clamp(a[12], 0, 8); b.ghost = clamp(a[13], 0, 2)
 }

 attachChannel(channel, pc = null) {
  this.ch = channel
  channel.onopen = () => { if (!pc || pc === this.pc) { this.active = true; this.event('connected') } }
  channel.onmessage = ({data}) => this.handleMessage(data)
  channel.onclose = () => { if (!pc || pc === this.pc) this.lost() }
 }

 async open(lan, offer = '') {
  this.stop(); this.host = !offer; this.lan = lan
  let pc = this.pc = new RTCPeerConnection({iceServers: lan ? [] : [{urls: 'stun:stun.l.google.com:19302'}]})
  pc.onconnectionstatechange = () => { if (this.pc === pc && ['disconnected', 'failed', 'closed'].includes(pc.connectionState)) this.lost() }
  if (offer) { pc.ondatachannel = e => this.attachChannel(e.channel, pc); await this.accept(offer, 'offer') }
  else this.attachChannel(pc.createDataChannel('APEX23'), pc)
  await pc.setLocalDescription(await (offer ? pc.createAnswer() : pc.createOffer()))
  await new Promise(res => { pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') res() }; if (pc.iceGatheringState === 'complete') res(); setTimeout(res, 4200) })
  if (this.pc !== pc) return
  this.code = 'RX2.' + btoa(pc.localDescription.sdp)
  return this.code
 }

 async accept(code, type = 'answer') {
  const v = code.trim()
  if (!v.startsWith('RX2.') || v.length > 12000) throw Error()
  const sdp = atob(v.slice(4))
  if (!sdp.includes('m=application') || sdp.includes('m=video') || sdp.includes('m=audio')) throw Error()
  await this.pc.setRemoteDescription({sdp, type})
 }

 lost() { this.stop(); this.event('lost') }
 send(s) { if (this.ch?.readyState === 'open' && this.ch.bufferedAmount < 8500) this.ch.send(s) }
 ready(circuit, carRef, color) { this.me = true; this.send(encodeReady(circuit, carRef, color)) }
 state(p, done) { this.send(JSON.stringify([p.s, p.d, p.v, p.yaw, p.rpm, p.wind, p.brake, p.wheel, done, p.damage, p.puncture, p.impactZone, p.service, p.ghost].map(x => +x.toFixed(3)))) }
}
