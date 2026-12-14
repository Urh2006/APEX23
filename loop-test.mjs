import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {smoothLoop} from './src/loop.mjs'

function stats(x) {
  let diff=0, power=0, peak=0
  for (let i=0; i<x.length; i++) {
    if (i) diff += (x[i]-x[i-1]) ** 2
    power += x[i] ** 2
    peak = Math.max(peak, Math.abs(x[i]))
  }
  return {
    jump:Math.abs(x[0]-x.at(-1)) / Math.sqrt(diff/(x.length-1)),
    db:10*Math.log10(power/x.length), peak
  }
}

for (const x of [new Float32Array(40000), Float32Array.of(0,1,0),
                 Float32Array.from({length:48000}, (_,i) => Math.sin(2*Math.PI*100*i/48000))]) {
  assert.equal(smoothLoop(x,48000), x)
}
for (const rate of [44100,48000]) {
  const x = Float32Array.from({length:Math.round(rate*.631)}, (_,i) => Math.sin(2*Math.PI*82*i/rate))
  const y = smoothLoop(x,rate)
  assert.ok(y.length < x.length && y.length >= x.length * 5/6)
  assert.ok(stats(y).jump < 2)
  assert.ok(Math.abs(stats(x).db-stats(y).db) < 0.1)
}
console.log('Loop tests passed at 44.1 and 48 kHz')

if (process.argv.includes('--recordings')) {
  for (const key of ['stiIdle','stiMid','stiHigh']) {
    const raw = execFileSync('ffmpeg',['-v','error','-i','src/data/'+key+'.ogg','-ar','48000','-ac','1','-f','f32le','-'])
    const x = new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
    const y = smoothLoop(x,48000)
    const before = stats(x), after = stats(y)
    assert.ok(after.jump <= Math.max(4,before.jump*.2),key)
    assert.ok(after.peak <= before.peak + 1e-6 && Math.abs(before.db-after.db)<.1,key)
    console.log(key, 'seam / RMS step', before.jump.toFixed(2), '->', after.jump.toFixed(2),
      'level change', (after.db-before.db).toFixed(3),'dB')
  }
}
