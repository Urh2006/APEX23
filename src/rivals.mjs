import {L,circuit,clamp,wrap,gravel,next,half,line,limit} from './track.mjs'
import {vehicles,getVehicle} from './vehicles.mjs'
import {drive,newCar,recover} from './sim.mjs'
import {opponentSound} from './engine-sound.mjs'

// Stable identities. Braking judgement, willingness to pass and composure are
// independent of starting position and of the car selected for this race.
export const drivers = [
 {name:'Nika',num:27,color:2,risk:.88,precision:.79,pace:1.014,lane:1.8},
 {name:'Jan',num:46,color:6,risk:.23,precision:.94,pace:.985,lane:-2.1},
 {name:'Leo',num:87,color:4,risk:.65,precision:.55,pace:.998,lane:.75},
 {name:'Sara',num:12,color:1,risk:.43,precision:.98,pace:1.018,lane:-1.3},
 {name:'Rok',num:65,color:5,risk:.96,precision:.68,pace:.991,lane:2.25}
]
export const fieldSize=n=>Number.isInteger(n)?clamp(n,1,drivers.length):3
export const advances=(place,count)=>place<=(count===1?1:2)

export function randomStream(seed){
 let x=seed>>>0
 return ()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296)
}

// Rate the whole field for this course. Preserve enough variation between
// races to meet different cars even with a single opponent.
function rating(v,wet,course){
 const p=v.physics,loose=(course===0?.45:0)+.16*wet
 const traction=p.powertrain.maxAccelGrip
 return .48*p.grip+.20*traction/11+.13*p.brakeAccel/13+
  .19*Math.min(1.4,p.top/245)*(course===1?1.45:.66)-loose*p.gravelPenalty
}
export function lineUp(c,weather,seed){
 const me=getVehicle(c.car),count=fieldSize(c.opponents),rng=randomStream(seed)
 const wet=weather===1?1:weather===2?.55:0,course=c.circuit??circuit
 const score=rating(me,wet,course)
 const pool=vehicles.filter(v=>v.id!==me.id)
 const sounds=new Set([me.audio.opponentKey])
 const grid=[]
 for(let i=0;i<count;i++){
  const choices=pool.map(v=>{
   const key=opponentSound(v.id,i,4000,{range:12,closing:0,along:12,across:0}).key
   return {v,key,cost:Math.abs(rating(v,wet,course)-score)+rng()*.23+(sounds.has(key)?5:0)}
  })
  const {v,key}=choices.sort((a,b)=>a.cost-b.cost)[0]
  sounds.add(key)
  pool.splice(pool.indexOf(v),1)
  grid.push({...drivers[i],car:v.id,x:i%2?-2.77:2.77,s:-8*Math.floor((i+1)/2)})
 }
 return grid
}

export function startRival(driver,seed,i){
 const b=newCar(driver.s,driver.x,driver.car)
 const rand=randomStream(seed^Math.imul(i+1,0x9e3779b9))
 b.driver=driver
 b.color=driver.color
 b.brain={rand,delay:.13+rand()*.28,aim:driver.x,pass:0,hold:0,judged:-1,until:-1,
  error:0,variation:.98+rand()*.04,repair:0,stuck:0,wear:0,serviceCount:0,errors:0,walls:0,
  blockedBy:null,blockedTime:0,hornWait:0}
 return b
}

function repair(b,dt){
 b.service=Math.max(0,b.service-dt)
 if(b.service>1e-6)return
 b.service=0
 recover(b)
 b.damage=b.impactZone=b.puncture=b.brain.repair=b.brain.wear=0
 b.rpm=getVehicle(b.car).physics.idleRpm
 b.ghost=1.6
 b.brain.aim=0
 b.brain.error=0
 b.brain.pass=0
 b.brain.hold=0
}

function plan(b,others,dt,rain,pace,level){
 const a=b.brain,d=b.driver,v=b.v
 const n=next(b.s),start=b.s+n.delta,turnId=Math.round(start)
 const loose=gravel(b.s+v*.45)
 let pressure=0,front=null,closest=Infinity,speedCap=Infinity,boxed=false
 let left=true,right=true,offset=d.lane+line(b.s)*.56
 a.hold=Math.max(0,a.hold-dt)
 // Look behind as well as ahead before moving out. Keep the chosen side
 // across a pass instead of switching lanes as the centre lines cross.
 for(const o of others){
  if(o===b||o.service||o.ghost||o.done)continue
  const gap=wrap(o.s-b.s+L/2)-L/2,across=o.d-b.d
  if(gap< -35||gap>65)continue
  if(gap<0&&gap> -19&&Math.abs(across)<4.4)pressure=Math.max(pressure,(19+gap)/19)
  if(gap> -9&&gap<12){
   if(across<0&&across> -4.4)left=false
   if(across>0&&across<4.4)right=false
  }
  if(gap>2.5&&gap<closest&&Math.abs(across)<2.65){closest=gap;front=o}
 }
 if(front&&closest<12+d.risk*10+Math.max(0,v-front.v)*1.8){
  const limitD=half(b.s)-1.65
  const canLeft=left&&front.d-3> -limitD,canRight=right&&front.d+3<limitD
  boxed=!canLeft&&!canRight
  if(b.s>14&&v>9&&!a.hold&&(canLeft||canRight)){
   const side=canLeft&&canRight?(b.d<front.d?-1:1):canLeft?-1:1
   a.pass=clamp(front.d+side*3.18,-limitD,limitD)
   a.hold=1.25+d.risk*.42
  }
  if(closest<8+Math.max(0,v-front.v)*1.22||!a.hold)
   speedCap=Math.max(0,front.v+(closest-7.9)*.86)
  pressure=Math.max(pressure,clamp(1-closest/24))
 }
 if(b.s<14)offset=d.x
 else if(a.hold)offset=a.pass
 for(const o of others){
  if(o===b||o.service||o.ghost||o.done)continue
  const gap=wrap(o.s-b.s+L/2)-L/2
  if(Math.abs(gap)>7.8||Math.abs(o.d-b.d)>4.4)continue
  offset=b.d>o.d?Math.max(offset,o.d+2.67):Math.min(offset,o.d-2.67)
 }
 // One judgement per bend, independent of frame rate. Most mistakes cost
 // only a little speed. A serious lock-up reduces steering until the driver
 // releases the brake. The normal tyre and barrier physics decide the result.
 if(a.judged!==turnId&&n.delta<Math.max(32,v*1.65)&&n.delta>0&&v>9){
  a.judged=turnId
  a.variation=1+(a.rand()-.5)*(.027+.09*(1-d.precision))
  const strain=clamp(v/Math.max(10,limit(n.slowest,rain)),.65,1.8)
  const risk=.61*(.047+.105*(1-d.precision)+.028*d.risk+.055*pressure+.046*rain+.025*Number(loose))*strain*(1.12-.14*level)
  if(!b.puncture&&a.rand()<risk){
   a.errors++
   a.error=a.rand()<.12+.09*pressure+.07*rain?2:1
   a.dir=n.dir
   a.until=start+Math.min(n.b-n.a,(a.error===2?1.08:.56)*v)
  }
 }
 if(b.s>a.until||b.puncture||v<4)a.error=0
 const lock=a.error===2&&b.s>start-Math.max(8,v*.42)
 const outside=half(b.s)-1.45
 if(a.error)offset-=a.dir*(a.error===2?5:1.65)
 a.aim+=clamp(clamp(offset,-outside,outside)-a.aim,-dt*4.6,dt*4.6)
 const caution=1-(1-d.risk)*(.045*rain+.023*Number(loose))
 const rate=pace*d.pace*caution*a.variation
 const speedScale=a.error?(a.error===2?1.37:1.08):rate
 return {speedScale,cap:Math.min(speedCap,b.puncture?16:Infinity),front,closest,boxed,
  gasLimit:clamp((rate-.55)*2.1,.52,1),aim:a.aim,lock,
  slide:a.error===1&&b.s>=start&&v>limit(b.s,rain)*.8}
}

// A pass cut short by hard braking, or a driver pinned behind a much slower car.
// The same obstruction can prompt one reaction, even in a long queue.
function checkBlock(b,control,dt,emit){
 const a=b.brain,{front,closest,boxed,cap,clearSpeed}=control
 const eligible=front&&b.s>90&&b.v>9&&!b.ghost&&!b.puncture&&!a.error&&
  !front.rev&&!front.puncture&&front.v>4&&closest>4.5&&closest<14&&
  Math.abs(front.d-b.d)<1.86&&clearSpeed>cap+5
 const id=eligible?(front.driver?.num??0):null
 if(a.blockedBy!==id){a.blockedTime=0;a.reacted=false;a.blockedBy=id}
 if(!eligible||a.reacted)return
 const forced=a.hold>0&&b.v-front.v>3&&b.brake>.6&&clearSpeed>b.v-1
 const stuck=boxed&&clearSpeed>front.v+9
 if(!forced&&!stuck){a.blockedTime=0;return}
 a.blockedTime+=dt
 const impatient=b.driver.risk
 if(a.blockedTime>=(forced?.32-.14*impatient:2.1-.55*impatient)){
  a.reacted=true
  if(a.hornWait<=0){
   a.hornWait=45
   emit('horn',b)
  }
 }
}

export function runRival(b,dt,rain,pace,others,level,damage,remaining,emit){
 const a=b.brain
 a.hornWait=Math.max(0,a.hornWait-dt)
 if(b.service){a.blockedBy=null;repair(b,dt);return}
 if((a.delay-=dt)>0)return
 if(b.puncture||b.damage>=80){
  a.repair+=dt
  if(a.repair>2.2&&remaining>75){
   b.service=8
   b.v=b.rpm=0
   a.serviceCount++
   return
  }
 }
 const control=plan(b,others,dt,rain,pace,level)
 const input={gas:1,brake:0,hand:control.slide?.23:0,steer:0}
 drive(b,input,{car:b.car,autoSteer:true,autoBrake:true,automatic:true,damage},rain,dt,k=>{
  if(k==='hit'){a.walls++;a.error=0;emit('wall',b)}
 },control)
 checkBlock(b,control,dt,emit)
 // Hard off-track running and repeated slides can damage a loaded tyre.
 if(damage&&!b.puncture){
  const rough=b.tyres.includes(2)
  a.wear+=dt*clamp((b.v-10)/24)*(Number(rough)*1.2+Math.max(0,b.skid-.72)*.32)*(1+b.damage/75)
  if(a.wear>2.9){b.puncture=b.d>0?1:-1;b.impactZone=b.puncture;b.damage=Math.min(100,b.damage+8)}
 }
 a.stuck=b.v<1.1||Math.abs(b.yaw)>1.65?a.stuck+dt:0
 if(a.stuck>3.5){recover(b);b.ghost=1.6;a.stuck=0;a.aim=0;a.hold=0}
}
