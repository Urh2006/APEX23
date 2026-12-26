import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {smoothLoop} from './src/loop.mjs'
import {bands,Lift,opponentSound,perspective,sampleRpm} from './src/engine-sound.mjs'
import {half,stands,L} from './src/track.mjs'
import {relative} from './src/traffic.mjs'
import {newCar, vehicles} from './src/sim.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`)
for(const {audio:{bands:points}} of vehicles){
 for(let rpm=850;rpm<=9100;rpm+=5){
  const weights=bands(rpm,...points)
  close(weights.reduce((a,w)=>a+w*w,0),1)
 }
}
for(const hz of [20,30,60,120,240]){
 const lift=new Lift()
 let pops=0
 for(let i=0;i<2*hz;i++){
  const t=i/hz
  const gas=t<.5?1:Math.exp(-(t-.5)/.049)
  if(lift.update(gas,5500,3800,false,t))pops++
 }
 assert.equal(pops,1)
 lift.update(1,5600,3800,false,3)
 assert.equal(lift.update(0,5100,3800,true,3.01),false)
 assert.equal(lift.update(0,4600,3800,false,3.2),false)
 lift.update(1,5300,3800,false,4)
 lift.reset()
 assert.equal(lift.update(0,5000,3800,false,4.1),false)
}
for(const v of vehicles){
 function pass(along) {
  return opponentSound(v.id,0,4900,relative({s:10,d:0,v:60},{s:10+along,d:3,v:30}))
 }
 assert.ok(pass(50).rate>pass(0).rate && pass(0).rate>pass(-50).rate)
 close(pass(0).rate,4900/sampleRpm[pass(0).key])
 assert.ok(pass(.001).rate-pass(-.001).rate<.001)
}
assert.ok(perspective(true,false,1,false).cutoff<perspective(false,false,1,false).cutoff)
assert.ok(perspective(false,true,1,false).bass>perspective(false,false,1,false).bass)

// Run the actual mixer against a silent Web Audio graph. Check target gains,
// filter settings and routing without opening a device or changing a profile.
globalThis.window={}
const {AudioMix}=await import('./src/audio.mjs')
const param=()=>({value:0,setTargetAtTime(v){assert.ok(Number.isFinite(v));this.value=v}})
const node=()=>({gain:param(),pan:param(),threshold:param(),ratio:param(),attack:param(),release:param(),
 frequency:param(),Q:param(),delayTime:param(),playbackRate:param(),positionX:param(),positionZ:param(),
 connect(x){return x},disconnect(){},start(){},stop(){}})
globalThis.AudioContext=class {
 currentTime=1
 createGain=node; createWaveShaper=node;createDynamicsCompressor=node; createStereoPanner=node
 createBiquadFilter=node;createDelay=node;createBufferSource=node;createPanner=node;createOscillator=node
 async decodeAudioData(){return {duration:1,numberOfChannels:2}}
}
globalThis.fetch=async()=>({arrayBuffer:async()=>new ArrayBuffer(0)})
const config={music:0,speak:true,rate:115,effects:72,tyre:67,fansVol:65,uiVol:65,exitVol:78,voice:96,copilot:100,turnPan:60,cam:1,navigator:true,engine:74,enemies:46,groundVol:70,amb:64,beacon:74,edgeVol:90}
const audio=new AudioMix(config)
await audio.ready
const garage={on:false,view:0}
const game={p:{...newCar(),rpm:5100,v:42,gas:1},rain:1,go:true,
 ai:vehicles.slice(0,5).map((v,i)=>({...newCar(3*i-2,3,v.id),rpm:5200,v:40}))}
function step(){
 audio.ctx.currentTime+=.02
 audio.update(true,game,garage,false,false)
}
const gain=id=>audio.loops[id].g.gain.value
for(const v of vehicles){
 config.car=v.id
 const engine=v.audio.layers.at(-1).id
 game.p.gas=1; game.p.shift=0
 step()
 const bright=audio.filter.frequency.value,full=gain(engine)
 assert.ok(full>0)
 game.p.shift=.1;step()
 assert.ok(gain(engine)<full && audio.filter.frequency.value<bright)
 game.p.shift=0;game.p.gas=0;step()
 assert.ok(audio.filter.frequency.value<bright)
 game.p.gas=1;step()
 const ids=['wind','rain','wiper','bot0roar','bot1high','bot2roar','bot3gtHigh','bot4stiHigh',engine]
 const before=ids.map(gain)
 if(v.id==='subaru-impreza-wrx-sti-2005')assert.ok(gain('stiTop')>0)
 const road=gain('road0'),edge=audio.edgeBus.gain.value,guide=audio.assist.gain.value
 audio.say('Desni ovinek. Priporočeno sto.', 'pilot')
 step()
 ids.forEach((id,i)=>assert.ok(before[i]>0 && gain(id)<before[i]*.5,id))
 close(gain('road0'),road)
 close(audio.edgeBus.gain.value,edge)
 close(audio.assist.gain.value,guide)
 audio.stopSpeech();step()
 ids.forEach((id,i)=>close(gain(id),before[i]))
}

// F9 uses a scripted pass from rear to front, not the normal race state.
audio.preview('traffic')
const previewRates=[1,2,3].map(x=>{
 audio.previewFrame(audio.demo.start+x)
 return audio.loops.previewCarroar.s.playbackRate.value
})
assert.ok(previewRates[0]>previewRates[1] && previewRates[1]>previewRates[2])
audio.stopPreview()

const calls=[]
audio.tone=(freq,duration,volume,pan,bus)=>calls.push({bus,pan,volume})
config.guide=true;config.edge=true
game.p.d=half(game.p.s+1)-1
audio.say('Desni ovinek.', 'pilot')
step()
assert.ok(calls.some(t=>t.bus==='assist' && t.volume>0))
assert.ok(calls.some(t=>t.bus==='edgeBus' && t.pan>0 && t.volume>0))
assert.ok(audio.off>audio.ctx.currentTime)
audio.stopSpeech()
config.guide=false;config.edge=false;game.p.d=0

step()
const rain=gain('rain')
audio.say('Hitrost sto.', 'auto')
step()
close(gain('rain'),rain*.55)
audio.stopSpeech()
config.cam=0;step()
const chaseBass=audio.bass.gain.value
garage.on=true;garage.rpm=5600;garage.gas=1
const viewCutoffs=[0,1,2].map(view=>{
 garage.view=view
 audio.update(false,game,garage,false,false)
 return audio.filter.frequency.value
})
assert.ok(viewCutoffs[0]<viewCutoffs[2] && viewCutoffs[2]<viewCutoffs[1])
close(audio.bass.gain.value,chaseBass)
let lifts=0
const liftSound=audio.liftSound.bind(audio)
audio.liftSound=(...args)=>{lifts++;liftSound(...args)}
garage.gas=0
audio.update(false,game,garage,false,false)
audio.update(false,game,garage,false,false)
assert.equal(lifts,1)
garage.on=false;config.cam=1
step()
// Dedicated crowd bus, one opportunity per pass, no horns over instructions.
Object.assign(game,{time:6,sayUntil:0,exitUntil:0,fanRandom:()=>0})
game.p.s=stands[0].s-8
audio.attention=0
audio.say('Straight ahead.', 'pilot')
step()
assert.ok(!audio.horn)
audio.stopSpeech()
config.hornVol=0;audio.apply();step()
assert.ok(!audio.horn)
close(audio.spectator.gain.value,.65)
config.hornVol=45;audio.apply();step()
close(audio.horns.gain.value,.45)
const horn=audio.horn
assert.ok(horn.g.gain.value>0&&horn.p.pan.value<0&&horn.space.positionZ.value<0)
const approach=horn.s.playbackRate.value
game.p.s+=16;step()
assert.ok(horn.space.positionZ.value>0&&horn.s.playbackRate.value<approach)
audio.attention=audio.ctx.currentTime+.2;step()
close(horn.g.gain.value,0)
audio.attention=0;audio.stopHorn()
game.time=7;game.p.s=stands[1].s-5;step()
assert.ok(!audio.horn)
game.time=27;step()
assert.ok(!audio.horn)
game.p.s=L+stands[1].s-6;step()
assert.ok(audio.horn.p.pan.value>0)
audio.update(true,game,garage,true,false)
assert.ok(!audio.horn)
game.p.s=0
Object.assign(game.ai[4],{puncture:1,skid:.77})
step()
assert.ok(gain('bot4flat')>0&&gain('bot4slide')>0)
for(const kind of ['wall','flat','contact'])audio.incident(game.p,game.ai[4],kind)
game.ai[4].service=8;step()
close(gain('bot4flat'),0)
Object.assign(game.ai[4],{puncture:0,skid:0,service:0})
console.log('Audio mix passed:',vehicles.length,'cars, full wet grid, speech, shifts, lift and Doppler')

// Optional signal checks use the shipped recordings. This sums independent
// loop energies before spatialisation, EQ, speech and master compression.
// It is a regression check, not an intelligibility score.
if(process.argv.includes('--recordings')){
 const rms=new Map()
 for(const key of [...Object.keys(sampleRpm),'rain','wind','wiper']){
  const raw=execFileSync('ffmpeg',['-v','error','-i','src/data/'+key+'.ogg','-ar','48000','-ac','1','-f','f32le','-'],
   {maxBuffer:16*1024*1024})
  let data=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
  if(key.startsWith('sti'))data=smoothLoop(data,48000)
  let peak=0,power=0,diff=0
  for(let i=0;i<data.length;i++){
   peak=Math.max(peak,Math.abs(data[i]))
   power+=data[i]**2
   if(i)diff+=(data[i]-data[i-1])**2
  }
  const jump=Math.abs(data.at(-1)-data[0])/Math.sqrt(diff/(data.length-1))
  const level=Math.sqrt(power/data.length)
  assert.ok(level>.01 && peak<1.1,key)
  if(key in sampleRpm)assert.ok(jump<4,key)
  rms.set(key,level)
  console.log(key,'peak',peak.toFixed(3),'RMS',level.toFixed(3),'seam',jump.toFixed(2))
 }
 const buses={motor:.74,other:.46,crowd:.64}
 let power=0
 const realLoop=audio.loop.bind(audio)
 audio.loop=(id,key,bus,gain,...rest)=>{
  if(rms.has(key) && buses[bus])power+=(gain*rms.get(key)*buses[bus])**2
  return realLoop(id,key,bus,gain,...rest)
 }
 for(const v of vehicles){
  config.car=v.id
  power=0;step()
  const normal=power
  audio.say('Desni ovinek.', 'pilot')
  power=0;step()
  const change=10*Math.log10(power/normal)
  assert.ok(change < -7, 'background too loud during speech')
  console.log('Car',v.id,'wet race: engine, rivals and weather under speech',change.toFixed(2),'dB')
  audio.stopSpeech()
 }
}

// A rival crossing behind a puncture announcement and while the player is in service.
// Use fresh mixers to keep the simulated five-car recording bench above independent.
const tests={...config,car:vehicles[0].id,enemies:46,carHornVol:55,guide:false,edge:false}
const m=new AudioMix(tests)
await m.ready
const p={...newCar(180,0),v:8,gas:.3,gear:2,tyres:[1,1],puncture:1,rpm:2550}
const b={...newCar(160,-3,vehicles.at(-1).id),v:31,rpm:5400}
const scene={p,ai:[b],go:true,time:6,rain:0,sayUntil:0,exitUntil:0,fanRandom:()=>1}
function frame(paused=false){
 m.ctx.currentTime+=.02
 m.update(true,scene,garage,paused,false)
}
const rival=()=>m.loops['bot0'+vehicles.at(-1).audio.opponentKey]
m.say('Predrta guma.','pilot')
frame()
const rear=rival().g.gain.value
assert.ok(rear>.25&&rival().space.positionZ.value>0)
const high=rival().s.playbackRate.value
b.s=p.s;frame()
const beside=rival().g.gain.value
assert.ok(beside>1&&beside>rear*2&&rival().p.pan.value<-.6)
assert.ok(m.loops.bot0air.g.gain.value>0)
assert.ok(m.off>m.ctx.currentTime)
b.d=3;frame()
close(rival().g.gain.value,beside)
assert.ok(rival().p.pan.value>.6)
b.s+=20;frame()
assert.ok(rival().space.positionZ.value<0&&rival().s.playbackRate.value<high)
close(rival().g.gain.value,rear)
m.stopSpeech()
p.service=8;p.v=0;b.s=p.s;frame()
assert.ok(rival().g.gain.value>1)
b.service=2;frame()
close(rival().g.gain.value,0)
p.service=b.service=0;p.v=b.v;frame()
close(m.loops.bot0air.g.gain.value,0)
b.s=L+179;frame()
assert.ok(rival().space.positionZ.value>0)
tests.enemies=0;m.apply();frame()
close(m.other.gain.value,0)
close(rival().g.gain.value,0)
tests.enemies=46;m.apply()
for(const [id,side] of [['traffic',-1],['trafficRight',1]]){
 m.preview(id);m.previewFrame(m.demo.start+2)
 assert.ok(m.loops.previewCarroar.p.pan.value*side>.6)
 m.stopPreview()
}
b.s=p.s-8
m.signalCar(scene,b,true);frame()
assert.ok(m.signal.g.gain.value>0&&m.signal.s.buffer===m.buffers.carDouble)
assert.ok(m.signal.p.pan.value>0&&m.signal.space.positionZ.value>0)
b.d=-3;frame()
assert.ok(m.signal.p.pan.value<0)
m.say('Zavri.','pilot');frame()
close(m.signal.g.gain.value,0)
m.stopSpeech();frame()
close(m.signal.g.gain.value,0)
frame(true)
assert.ok(!m.signal)
m.signalCar(scene,p);frame()
assert.ok(m.signal.s.buffer===m.buffers.carHorn&&m.signal.g.gain.value>0)
tests.carHornVol=0;m.apply();frame()
m.signalCar(scene,b);frame()
assert.ok(!m.signal)
close(m.carHorns.gain.value,0);close(m.horns.gain.value,.45)
for(const [kind,key,pan] of [['up','uiUp',0],['down','uiDown',0],['left','uiAdjust',-1],['right','uiAdjust',1],['ok','uiAccept',0],['back','uiBack',0]]){
 const prev=m.menuClick
 m.click(kind)
 if(prev)close(prev.g.gain.value,0)
 assert.equal(m.menuClick.s.buffer,m.buffers[key])
 assert.equal(Math.sign(m.menuClick.p.pan.value),pan)
}
tests.uiVol=0;m.apply();m.click('up')
assert.ok(!m.menuClick)
console.log('Passes on both sides, speech, pit stop, horn priority and menu sounds passed')
