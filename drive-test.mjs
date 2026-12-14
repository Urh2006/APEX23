import assert from 'node:assert/strict'
import {vehicles, newCar, drive} from './src/sim.mjs'
import {courses, setCircuit, L} from './src/track.mjs'

let laps = 0
for (const [id, course] of courses.entries()) {
  setCircuit(id)
  for (const vehicle of vehicles) {
    for (const rain of [0, 0.5, 1]) {
      const p = newCar(0, 0, vehicle.id)
      const config = {car: vehicle.id, automatic:true, autoSteer:true, autoBrake:true, damage:true}
      const input = {gas:1, brake:0, steer:0, hand:0}
      const label = [vehicle.name, course.name, rain].join(' / ')
      for (let frame = 0; frame < 36000 && p.s < L; frame++) {
        drive(p, input, config, rain, 1/120, event => {
          assert.notEqual(event, 'hit', label)
        })
      }
      assert.ok(p.s >= L && Number.isFinite(p.s) && Number.isFinite(p.rpm), label)
      laps++
    }
  }
}
console.log(laps, 'assisted laps without wall impacts')
