import assert from 'node:assert/strict'
import {vehicles,newCar,drive} from './src/sim.mjs'
import {setCircuit,barrier,L} from './src/track.mjs'
import {drivers,lineUp,startRival,runRival,advances} from './src/rivals.mjs'
import {opponentSound} from './src/engine-sound.mjs'
import {describeCars,Spotter} from './src/traffic.mjs'
import {GARAGE10_KEY,STORAGE_KEY,loadStoredProfile,buyOrSelectVehicle} from './src/profile.mjs'
import {LANGUAGES,setLanguage,t} from './src/i18n.mjs'

const dt=1/120,amg='mercedes-amg-gt-r-2017'
let count=0
for(const v of vehicles)for(let n=1;n<=5;n++)for(let seed=0;seed<36;seed++){
 const c={car:v.id,opponents:n,circuit:seed%3},rain=(seed/3|0)%3
 const grid=lineUp(c,rain,seed)
 assert.deepEqual(lineUp(c,rain,seed),grid)
 assert.equal(grid.length,n)
 assert.equal(new Set([v.id,...grid.map(d=>d.car)]).size,n+1)
 assert.equal(new Set(grid.map(d=>d.name)).size,n)
 const sounds=grid.map((b,i)=>opponentSound(b.car,i,3700,{range:2,closing:0,along:2,across:0}).key)
 assert.equal(new Set([v.audio.opponentKey,...sounds]).size,n+1)
 count++
}
assert.ok(advances(1,1)&&!advances(2,1)&&advances(2,2)&&!advances(3,5))

const old={car:vehicles[0].id,owned:[vehicles[0].id,vehicles[9].id],lang:'it',schemaVersion:3,
 balance:1200,wins:4,carColors:{[vehicles[9].id]:2},history:[{head:'Race',lines:['1']}],bindings:{gas:'KeyQ'}}
const records=new Map([[GARAGE10_KEY,JSON.stringify(old)]])
const load=()=>loadStoredProfile({getItem:key=>records.get(key)},{},[],{})
let c=load()
assert.deepEqual([c.opponents,c.hornVol,c.lang,c.bindings.gas,c.history.length,c.carColors[vehicles[9].id]],[3,45,'it','KeyQ',1,2])
assert.ok(c.owned.includes(vehicles[9].id))
assert.ok(buyOrSelectVehicle(c,amg).bought)
assert.equal(buyOrSelectVehicle(c,amg).bought,false)
records.set(STORAGE_KEY,JSON.stringify({...c,opponents:5,hornVol:0}))
c=load()
assert.deepEqual([c.opponents,c.hornVol,c.car,c.balance,c.wins],[5,0,amg,200,4])
assert.equal(records.get(GARAGE10_KEY),JSON.stringify(old))

setCircuit(1)
// Hold the car on a nearly level piece of dry tarmac for the acceleration bench.
const g=newCar(2056,0,amg),input={gas:1,brake:0,steer:0,hand:0,rev:false}
let sprint,peak=0
for(let n=1;n<=60/dt;n++){
 Object.assign(g,{s:2056,d:0,yaw:0,spin:0})
 drive(g,input,{car:amg,automatic:true},0,dt,()=>{})
 peak=Math.max(peak,g.v*3.6)
 if(!sprint&&peak>=100)sprint=n*dt
}
assert.ok(Math.abs(sprint-3.6)<.06&&Math.abs(peak-318)<.5&&g.gear===7)
console.log(count,'grids. AMG 0-100',sprint.toFixed(3),'s, peak',peak,'km/h')

const grid=lineUp({car:amg,circuit:1,opponents:5},0,133)
const player=newCar(5,0,amg)
for(const damage of [false,true]){
 const b=startRival(grid[0],26,0),events=[]
 Object.assign(b,{s:40,d:barrier(40),v:42,yaw:.61,cool:0})
 b.brain.delay=0
 const tick=()=>runRival(b,dt,0,.94,[b],1,damage,L-b.s,k=>events.push(k))
 tick()
 assert.equal(events[0],'wall')
 assert.equal(Boolean(b.puncture),damage)
 assert.equal(b.damage>0,damage)
 if(!damage)continue
 for(let i=0;i<270;i++)tick()
 assert.ok(b.service>7.8)
 const stopped=b.s
 for(const {id} of LANGUAGES){
  setLanguage(id)
  assert.equal(describeCars(player,[b],false),t('traffic.service',{name:b.driver.name}))
 }
 for(let i=0;i<8/dt;i++)tick()
 assert.equal(b.service+b.damage+Math.abs(b.puncture),0)
 assert.ok(b.ghost&&b.s>=stopped&&b.brain.serviceCount===1)
}
const rivals=grid.map((d,i)=>startRival(d,91,i))
player.v=38
Object.assign(rivals[0],{s:35,d:-3,v:8,puncture:1})
Object.assign(rivals[2],{s:16,d:2,v:36,wallUntil:6})
for(const {id} of LANGUAGES){
 setLanguage(id)
 rivals[0].cautionAt=undefined
 assert.equal(new Spotter().check(3,player,rivals,false),t('traffic.slowLeft'))
 const message=describeCars(player,rivals,false,3)
 for(const d of drivers)assert.ok(message.includes(d.name))
 assert.ok(message.includes(t('traffic.flat',{name:drivers[0].name})))
 assert.ok(message.includes(t('traffic.wall',{name:drivers[2].name})))
 assert.ok(!message.includes('undefined'))
}
console.log('Profile, barrier, puncture, pit stop, return and traffic passed in all languages')
