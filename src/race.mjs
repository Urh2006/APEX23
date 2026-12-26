import {Spotter,describeCars,nearby} from './traffic.mjs'
import {L,bounds,cornerSpeed,clamp,wrap,road,half,limit,gravel,next,corners,surfaces,recommendation,guide} from './track.mjs'
import {newCar,change,drive,recover,contact,damageCar} from './sim.mjs'
import {lineUp,startRival,runRival,randomStream} from './rivals.mjs'
import {getVehicle,normalizeColor,resolveVehicleId} from './vehicles.mjs'
import {t,getLanguage} from './i18n.mjs'
const $=s=>document.getElementById(s)
export const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')+'.'+String(Math.floor(t*1000)%1000).padStart(3,'0')
const upperFirst=x=>x.charAt(0).toLocaleUpperCase(getLanguage())+x.slice(1)
export const seconds=x=>t('unit.seconds',{n:x,digits:2})
// Names follow the active language; indices and mode ids stay stable for saved settings.
const named=(prefix,keys)=>Object.defineProperties(Array.isArray(keys)?[]:{},Object.fromEntries((Array.isArray(keys)?keys:Object.keys(keys)).map(k=>[k,{enumerable:true,get:()=>t(prefix+k)}])))
export const tracks=named('weather.',[0,1,2])
export const modes=named('mode.',{race:0,free:0,clock:0,school:0,career:0,duel:0})
export const camNames=named('cam.',[0,1,2])
export const stageNames=named('stage.',[0,1,2])
// Names of the bound keys, set by the menu before a drive so spoken hints match custom controls.
export const keyLabels={}
export class Race{
 constructor(c,mode,audio,link,vibrate,seed=Math.floor(Math.random()*4294967296)){
  Object.assign(this,{c,mode,audio,link,vibrate})
  this.school=mode==='school';this.practice=mode==='free';this.duel=mode==='duel';this.career=mode==='career'
  this.comp=mode==='race'||this.career
  this.laps=this.duel?2:this.practice||this.school?Infinity:this.career?c.level+1:mode==='clock'?1:c.laps
  this.weather=this.duel?0:this.career?c.level:c.weather
  this.rain=Number(this.weather===1)
  this.time=0;this.pre=4.4;this.go=false;this.lap=1;this.elapsed=0;this.best=Infinity;this.max=0;this.hits=0;this.resets=0;this.splits=[];this.bad=0
  this.serviceTime=0;this.lastImpact=-1;this.lost=0;this.worst=0;this.worstA=-1;this.damage=0;this.penalty=0
  this.say='';this.sayUntil=-1;this.sendT=0;this.auto=6;this.tracked=-1
  this.resetCues()
  const vehicle=getVehicle(c.car)
  this.p=newCar(0,this.comp?-2.65:this.duel?(link.host?-2.5:2.5):0,vehicle.id)
  this.ai=this.comp?lineUp(c,this.weather,seed).map((driver,i)=>startRival(driver,seed,i)):this.duel?[link.other]:[]
  this.field=[this.p,...this.ai]
  this.fanRandom=randomStream(seed^0x5821a6)
  this.cheerUntil=0
  this.nextRivalHorn=5;this.nextLocalHorn=0;this.nextPeerHorn=0
  this.onIncident=(kind,b)=>{
   if(kind==='horn'){
    if(this.time>=this.nextRivalHorn&&!this.p.service&&!this.p.ghost&&
       this.time>=this.flatUntil&&this.time>=this.exitUntil&&
       Math.abs(wrap(b.s-this.p.s+L/2)-L/2)<52){
     this.nextRivalHorn=this.time+18
     this.audio.signalCar?.(this,b,b.driver.risk>.8)
    }
    return
   }
   // The sound and visual effects belong to this car, never shake the player's wheel.
   if(kind==='wall'){b.sparkUntil=this.time+.34;b.wallUntil=this.time+3}
   if(Math.abs(wrap(b.s-this.p.s+L/2)-L/2)<82)this.audio.incident?.(this.p,b,kind)
  }
  if(this.duel){
   const opp=getVehicle(link.remoteCar)
   Object.assign(link.other,newCar(0,link.host?2.5:-2.5,opp.id),{time:0,color:normalizeColor(link.remoteColor,opp.visual.defaultColor)})
  }
  this.split=0;this.rewind=[];this.lastSnapshot=-1
  if(this.school)this.lesson(c.lesson)
  this.audio.ignition(vehicle.id,'race')
  if(this.ai.length&&c.traffic&&c.navigator){
   const grid=nearby(this.p,this.ai,this.duel)[0]
   this.alert(t('race.grid',{weather:tracks[this.weather],name:grid.name,text:grid.text}),3.9)
   this.spotter.spoken.set(grid.i,{...grid,at:0})
  }else this.audio.say(this.school?this.instruction():t('race.start',{mode:modes[mode],weather:tracks[this.weather],gas:keyLabels.gas||t('key.ArrowUp')}),'menu')
  this.event=(k,v)=>{
   this.audio.effect(k,v)
   if(['hit','bump','shift'].includes(k))this.vibrate(k==='shift'?.12:.79,130)
   if(k==='hit'||k==='bump'){
    this.hits++
    if(this.p.puncture&&!this.flatAnnounced){
     this.flatAnnounced=true
     this.alert(this.flatMessage,3.3,this.c.navigator?'pilot':'menu')
     this.flatUntil=this.sayUntil
    }else if(this.time>=this.flatUntil){
     this.alert(t(k==='bump'?'race.contact':'race.wall')+(this.c.damage?' '+t('race.damage',{n:Math.round(this.p.damage)}):''),1.85)
    }
   }
   if(k==='reverse'&&this.time>=this.flatUntil)this.alert(t('race.reverse'),.9)
   if(k==='over'&&this.time>=this.flatUntil)this.alert(t('race.overRev'),1.1)
  }
 }
 get traffic(){return describeCars(this.p,this.ai,this.duel,this.time)}
 honk(remote=false){
  if(!this.go||this.done||remote&&!this.duel)return
  const b=remote?this.ai[0]:this.p
  const timer=remote?'nextPeerHorn':'nextLocalHorn'
  if(b.service||b.done||b.time||this.time<this[timer])return
  this[timer]=this.time+1.5
  this.audio.signalCar?.(this,b)
  if(this.duel&&!remote)this.link.send('horn')
 }
 reportTraffic(){
  this.spotter.next=this.time+5
  this.reportUntil=this.time+Math.min(14,this.ai.length*3.1)
  return this.traffic
 }
 get flatMessage(){return t(this.p.puncture<0?'race.flatLeft':'race.flatRight',{key:this.repairKey||'P'})}
 get rank(){return 1+this.ai.filter(b=>this.done&&this.comp?b.done&&b.done<this.time+this.penalty:b.s>this.p.s+.04).length}
 get speed(){return Math.round(Math.abs(this.p.v)*3.6)}
 get place(){
  const p=this.p,d=Math.round(Math.abs(p.d)*10)/10
  return [this.ai.length?t('race.rank',{rank:this.rank,total:this.ai.length+1}):'',
   isFinite(this.laps)?t('race.lapOf',{lap:this.lap,laps:this.laps}):t('race.lapOnly',{lap:this.lap}),
   t('race.distance',{n:Math.floor(wrap(p.s))}),
   Math.abs(p.d)<.65?t('race.centre'):t(p.d>0?'race.offsetRight':'race.offsetLeft',{d,digits:1}),
   t('race.surface',{surface:upperFirst(this.surface)})].filter(Boolean).join(' ')
 }
 get surface(){return this.p.tyres[0]===this.p.tyres[1]?surfaces[this.p.tyres[0]]:t('surface.split',{left:surfaces[this.p.tyres[0]],right:surfaces[this.p.tyres[1]]})}
 get gears(){return (this.p.rev?t('race.reverse'):t('race.gear',{gear:this.p.gear}))+' '+t('race.rpm',{n:Math.round(this.p.rpm)})}
 get nav(){if(this.time<this.exitUntil)return t('race.exitStraight');let n=next(this.p.s);return (n.delta>0?t('race.ahead',{n:Math.round(n.delta)}):t('race.inCorner'))+' '+n.hint+' '+t('race.recommended',{n:recommendation(this.p.s,this.rain,getVehicle(this.c.car).physics.top)})}
 get status(){
  if(this.p.service)return t('race.serviceLeft',{n:Math.ceil(this.p.service)})
  return [modes[this.mode]+'.',camNames[this.c.cam]+'.',t(this.c.automatic?'driver.shiftAuto':'driver.shiftManual'),t('notify.speed',{n:this.speed}),this.gears,this.place,this.nav,
   t('race.time',{time:seconds(this.elapsed)}),isFinite(this.best)?t('race.bestLap',{time:seconds(this.best)}):'',t('race.rain',{n:Math.round(this.rain*100)}),t('race.damageStatus',{n:Math.floor(this.p.damage)}),
   this.p.puncture?this.flatMessage:'',this.ai.length?this.traffic:'',this.say&&this.say!==this.flatMessage?this.say:''].filter(Boolean).join(' ')
 }
 instruction(){return corners[this.c.lesson].hint+' '+t(this.c.autoBrake?'race.lessonGas':'race.lessonAdjust')+' '+t('race.lessonRewind',{key:keyLabels.rewind||'B'})}
 resetCues(){
  this.reportUntil=0;this.spotter=new Spotter();this.flatUntil=-1;this.flatAnnounced=false;this.nextCoach=0;this.canAccelerate=0
  this.flags={};this.exitUntil=-1;this.lastExit=-Infinity;this.surfaceCall=null;this.lastGround=-1
 }
 lesson(k){
  this.resetCues()
  this.c.lesson=k;this.start=Math.max(corners[k].a-84,k?corners[k-1].b+2:0);this.end=Math.min(corners[k].b+26,corners[k+1]?.a-3||Infinity);this.p=newCar(this.start,0,resolveVehicleId(this.c.car))
  this.elapsed=0;this.time=0;this.max=0;this.sayUntil=-1;this.tracked=-1;this.bad=0;this.serviceTime=0;this.lastImpact=-1;this.lost=0;this.hits=0;this.say='';this.rewind=[]
 }
 alert(s,sec=1.6,kind='pilot'){
  this.say=s;this.sayUntil=this.time+sec;this.audio.say(s,kind)
 }
 rewindCar(){
  if(this.p.service)return
  if(this.school){this.lesson(this.c.lesson);this.alert(this.instruction(),3,'menu');return}
  if(!this.practice){this.alert(t('race.rewindOnly'),2,'menu');return}
  const frame=this.rewind[0];if(!frame)return
  Object.assign(this.p,frame.p);this.elapsed=frame.elapsed;this.lap=frame.lap;this.rewind=[];this.tracked=-1
  this.resetCues()
  this.alert(t('race.rewound'),1,'menu')
 }
 receiveImpact({severity,zone,side}){
  if(!this.duel||this.link.host||!this.go||this.done||this.p.service||this.p.ghost||this.time-this.lastImpact<.24)return
  this.lastImpact=this.time
  damageCar(this.p,severity,zone,side,this.c)
  this.p.v*=1-clamp(severity*.011,.025,.5)
  this.p.d-=side*.12
  this.event('bump',side)
 }
 service(){
  const p=this.p
  if(!this.go||this.done||p.service)return
  if(!p.damage&&!p.puncture){this.alert(t('race.noDamage'),1.4,'menu');return}
  // A virtual service stop. Race time and opponents advance, with no second penalty.
  const duration=this.practice||this.school?4:8
  p.service=duration;p.rpm=0;this.serviceTime+=duration;this.resets++
  this.rewind=[];this.resetCues();recover(p)
  this.repairPhase=0
  this.alert(t(p.puncture?'race.serviceTyre':'race.serviceRepair',{n:duration}),2.75,this.c.speak?'menu':'pilot')
 }
 serviceStep(dt){
  const p=this.p
  p.service=Math.max(0,p.service-dt)
  const phase=p.service<.00001?3:p.service<=1?2:p.service<=2.4?1:0
  if(phase<=this.repairPhase)return
  this.repairPhase=phase
  if(phase<3){this.audio.effect('mechanic',p.puncture);return}
  const changed=!!p.puncture
  p.damage=p.puncture=p.impactZone=p.service=0
  p.rpm=getVehicle(this.c.car).physics.garageIdleRpm;p.ghost=1.6;p.tyres=gravel(p.s)?[1,1]:[0,0]
  this.tracked=-1;this.resetCues()
  this.alert(t(changed?'race.tyreChanged':'race.repaired'),1.8,this.c.speak?'menu':'pilot')
 }
 reset(repair=false){
  if(repair)return this.service()
  if(this.p.service)return
  recover(this.p)
  this.resetCues()
  this.resets++;let cost=this.practice||this.school?0:3
  this.penalty+=cost;this.elapsed+=cost;this.tracked=-1
  this.alert(t('race.recovered')+(cost?' '+t('race.penalty',{n:cost}):'')+(this.p.puncture?' '+this.flatMessage:''),this.p.puncture?4:1.6,'menu')
 }
 shift(d){if(this.p.rev||this.p.service)return;if(this.c.automatic){this.c.automatic=false;this.alert(t('race.manualBox'),1.1,'menu')}change(this.p,this.p.gear+d,this.event)}
 notes(dt,before,u){
  const p=this.p,v=Math.max(0,p.v),s=wrap(p.s),n=next(s),to=n.delta
  if(n.a!==this.tracked){const linked=this.flags?.linked===n.a;this.tracked=n.a;this.flags={info:linked};this.slow=0}
  const c=this.c,mode=c.exitCue??0
  if(p.s<this.lastExit-10)this.lastExit=-Infinity
  if(p.rev||p.s<=before){this.surfaceCall=null;return}
  // Use the physical crossing, not the speech queue or the next bend's flags.
  const prev=next(before),mark=Math.floor(before/L)*L+prev.b
  if(before<=mark&&p.s>mark&&mark!==this.lastExit){
   this.lastExit=mark;this.exitUntil=this.time+.56
   this.canAccelerate=this.time+1.6
   if(c.navigator&&(mode===0||mode===2))this.audio.exitChime()
  }
  if(v<1.6)return
  const ground=p.tyres[0]===p.tyres[1]?p.tyres[0]:-1
  if(ground>=0&&ground<2&&ground!==this.lastGround){
   if(this.lastGround>=0&&c.navigator&&c.sayGround)this.surfaceCall={ground,until:this.time+1.18}
   this.lastGround=ground
  }
  if(this.surfaceCall&&(this.surfaceCall.until<this.time||ground!==this.surfaceCall.ground||!c.navigator||!c.sayGround))this.surfaceCall=null
  if(this.time<this.flatUntil)return
  const flags=this.flags
  let nextCall='',dur=1.15
  const say=(key,text,t)=>{if(!flags[key]){flags[key]=true;nextCall=text;dur=t||1.15}}
  const approaching=this.school?n.a===corners[this.c.lesson].a:p.s<L*this.laps&&(this.lap<this.laps||s<=corners.at(-1).b)
  const ph=getVehicle(c.car).physics
  const target=cornerSpeed(n,this.rain,ph.top)
  const decel=ph.coachDecel*(1-.29*this.rain)*(gravel(s)?.68:1)
  const fast=v>target/3.6+1
  const stopDist=Math.max(0,v*v-(target/3.6)**2)/(2*decel)
  const coaching=c.coach&&!c.autoBrake&&!p.puncture
  // Allow for spoken instructions and reaction before the latest braking point.
  const brakeNow=coaching&&fast&&to>v*.75&&to<stopDist+v*1.52
  if(approaching&&!brakeNow&&to<Math.max(30,v*5.4+clamp(p.acc,0,9)*2.65,stopDist+v*2.55)&&to>Math.max(21,v*1.62)&&this.time>this.sayUntil&&this.time>this.exitUntil-.22&&this.time>.68){
   say('info',t('call.info',{word:n.word,speed:recommendation(s,this.rain,ph.top)}),1.69)
  }
  if(approaching&&!nextCall&&(brakeNow||to>v*1.06&&to<Math.max(v*1.82,stopDist+v*.85)&&fast&&this.time>this.sayUntil)){
   flags.info=true
   say('brake',t('call.brake'),.79)
  }
  if(approaching&&to<v*.47&&to>-32){
   say('turn',t(n.dir===1?'call.right':'call.left'),.98);flags.info=true;flags.brake=true
  }
  if(approaching&&to<0&&s>=n.b-clamp(v*.79,1.6,39)&&(mode===0||mode===1))say('out',t('call.out'),1.02)
  const room=n.b-s,inside=approaching&&to<=0
  const available=!nextCall&&this.time>this.sayUntil+.09
  if(inside&&coaching&&available&&room>v*2&&this.time>=this.nextCoach&&!u.brake){
   const diff=this.speed-target
   const accelerating=u.gas>.15&&p.acc>1.3
   if(diff>9||diff>3&&accelerating||accelerating&&diff>=-3&&p.load>.76){
    nextCall=t(diff>15?'call.tooFastBrake':u.gas>.05?'call.lift':'call.tooFast')
    dur=diff>15?1.32:1;this.nextCoach=this.time+(diff>15?2.65:1.75)
   }
  }
  if(available&&!nextCall&&c.coach&&this.canAccelerate>this.time&&this.time>this.exitUntil&&
     !this.school&&!p.puncture&&!u.brake&&u.gas<.1&&to>Math.max(95,v*4.5)&&Math.abs(p.d)<half(s)-2.5&&
     Math.abs(p.yaw)<.16&&v<limit(s+v*2,this.rain)*.8){
   nextCall=t('call.accelerate');this.canAccelerate=0;dur=.9
  }
  if(this.time>this.reportUntil&&!nextCall&&!(this.school&&!approaching)&&this.surfaceCall&&this.time>this.sayUntil+.1&&this.time>this.exitUntil&&
     (to>v*3.1||(to<0&&n.b-s>v*1.95))){
   nextCall=t(ground===1?'call.gravel':'call.tarmac');dur=.94;this.surfaceCall=null
  }
  if(approaching&&!this.school&&to<0&&!nextCall&&!flags.linked&&this.time>this.sayUntil+.09){
   const after=next(n.b+1),gap=after.a-n.b
   if(gap>0&&gap<110&&s>n.a+9&&n.b-s>=v*2.39&&n.b-s<=v*3.79){
    flags.linked=after.a
    say('chain',t(after.dir===1?'call.chainRight':'call.chainLeft',{speed:recommendation(n.b+1,this.rain,ph.top)}),1.47)
   }
  }
  if(this.time>this.reportUntil&&inside&&!flags.linked&&room>Math.max(40,v*2.3)&&s>n.a+40&&!nextCall&&available){
   if(c.autoSteer)say('hold',t(n.dir===1?'call.stillRight':'call.stillLeft'),1.05)
   else if(c.coach&&c.keyAssist&&u.keys&&!u.hand&&this.speed<target+11){
    const holding=Math.sign(u.steer)===n.dir
    say(holding?'hold':'remind',t(n.dir===1?(holding?'call.stillRight':'call.holdRight'):(holding?'call.stillLeft':'call.holdLeft')),1.05)
   }
  }
  if(nextCall)this.alert(nextCall,dur)
  if(Math.abs(p.yaw)>1.65&&this.time>(this.wrong||0)){this.alert(t('call.wrongWay'),2);this.wrong=this.time+4}
  if(this.time>this.reportUntil&&this.c.interval&&this.time>=this.auto&&this.time>this.sayUntil+.42&&this.time>this.exitUntil&&(to>v*3.3||(to<0&&n.b-s>v*2.7))){this.audio.say(t('call.auto',{speed:this.speed,gear:p.gear}),'auto');this.auto=this.time+this.c.interval}
  if(to<0&&this.speed>target+5){this.slow+=dt;if(this.slow>this.lost){this.lost=this.slow;this.worst=n.name;this.worstA=n.a}}
 }
 step(u,dt){
  if(this.done)return
  if(!this.go){
   const before=Math.ceil(this.pre);this.pre-=dt;let after=Math.ceil(this.pre)
   if(after<before&&after<=3)this.audio.tone(after<=0?1080:543,after<=0?.56:.26,.27,0,'sfx')
   if(this.pre<=0){this.go=true;this.alert(t('call.start'),.59);this.audio.play('fans','spectator',.54)}
   return
  }
  const p=this.p,c=this.c
  this.time+=dt;this.elapsed+=dt
  if(this.sayUntil<this.time)this.say=''
  if(this.weather===2){
   let before=this.rain
   this.rain=clamp((this.time-13)/14)*clamp((78-this.time)/17)
   if(before===0&&this.rain>0&&!p.service&&this.time>this.sayUntil)this.alert(t('call.rain'),1.45)
  }
  if(this.practice&&!p.service&&this.time-this.lastSnapshot>.2){
   this.rewind.push({p:{...p},elapsed:this.elapsed,lap:this.lap});if(this.rewind.length>21)this.rewind.shift();this.lastSnapshot=this.time
  }
  const before=p.s
  if(p.service)this.serviceStep(dt)
  else{
   drive(p,u,c,this.rain,dt,this.event)
   this.max=Math.max(this.max,this.speed)
   this.notes(dt,before,u)
  }
  if(this.comp){
   const level=this.career?c.level:c.difficulty
   const pace=(this.career?[.87,.947,1.005]:[.837,.942,1.017])[level]??.94
   for(const b of this.ai){
    if(b.done)continue
    runRival(b,dt,this.rain,pace,this.field,level,c.damage,L*this.laps-b.s,this.onIncident)
    contact(p,b,this.event,c)
    if(b.s>=L*this.laps)b.done=this.time
   }
   for(let i=0;i<this.ai.length;i++)for(let j=i+1;j<this.ai.length;j++){
    const a=this.ai[i],b=this.ai[j]
    if(!a.done&&contact(a,b,()=>{},c))this.onIncident('contact',a)
   }
   for(const b of this.ai){
    if(b.puncture&&!b.hadFlat)this.onIncident('flat',b)
    b.hadFlat=!!b.puncture
    if(b.service||b.ghost||b.done||p.service||p.ghost){b.wasAhead=null;continue}
    const gap=b.s-p.s
    if(gap>3&&gap<22)b.wasAhead=true
    if(gap< -3&&gap> -22)b.wasAhead=false
    if(Math.abs(gap)<3&&b.wasAhead!=null&&((gap<0)===b.wasAhead)&&this.time>4){
     this.cheerUntil=this.time+3.1
     b.wasAhead=null
    }
   }
  }
  if(this.duel&&this.link.host){
   const hit=contact(p,this.ai[0],this.event,c)
   if(hit)this.link.send('impact|'+hit.severity+'|'+hit.zone+'|'+hit.side)
  }
  if(this.duel&&this.time>this.sendT){this.link.state(p,0);this.sendT=this.time+.045}
  if(c.navigator&&c.traffic&&this.ai.length&&!p.service&&!p.rev&&this.time>this.sayUntil+.15&&this.time>this.exitUntil){
   const n=next(p.s),v=Math.max(1,p.v)
   if(n.delta>Math.max(v*3.5,this.flags.info?32:115)||n.delta<=0&&n.b-wrap(p.s)>v*2.85){
    const text=this.spotter.check(this.time,p,this.ai,this.duel)
    if(text)this.alert(text,1.95)
   }
  }
  if(this.school&&p.s>=this.end){
   this.done=true;this.best=this.elapsed;return
  }
  if(p.s>=L*this.lap){
   this.splits.push(this.elapsed);this.best=Math.min(this.best,this.elapsed);this.elapsed=0
   if(this.lap>=this.laps){this.done=true;this.p.s=this.laps*L+.06;this.audio.play('fans','spectator',.64);if(this.duel)this.link.state(p,this.time+this.penalty)}
   else{this.lap++;if(!this.c.navigator||this.time>this.sayUntil)this.alert(t('call.lap',{lap:this.lap}),.82,'menu')}
  }
 }
}
const map=$('map').getContext('2d')
let lastMap=-2,oldLength=0,baseMap,oldInk
function minimap(g,c){
 const ink=getComputedStyle(document.body).getPropertyValue('--ink')
 const sc=Math.min(465/bounds.w,256/bounds.h),mx=x=>255+(x-bounds.x)*sc,mz=z=>150+(z-bounds.z)*sc
 if(!baseMap||oldInk!==ink||oldLength!==L){
  oldInk=ink;baseMap=document.createElement('canvas');baseMap.width=510;baseMap.height=300
  const base=baseMap.getContext('2d')
  base.lineJoin='round';base.lineCap='round';base.lineWidth=11
  let prev=null
  for(let j=0;j<L;j+=2){
   const p=road(j),q=road(j+2),colour=gravel(j)?'#d09254':ink
   if(colour!==prev){
    if(prev)base.stroke()
    base.beginPath();base.moveTo(mx(p.x),mz(p.z));base.strokeStyle=colour;prev=colour
   }
   base.lineTo(mx(q.x),mz(q.z))
  }
  base.stroke()
  base.fillStyle='#ff544e';base.fillRect(mx(0)-4,mz(0)-17,8,35)
 }
 map.clearRect(0,0,510,300);map.drawImage(baseMap,0,0)
 for(const a of [...g.ai,g.p]){
  const p=road(a.s,a.d)
  map.beginPath();map.arc(mx(p.x),mz(p.z),g.p===a?15:10,0,7);map.fillStyle=g.p===a?'#e4ff10':'#eb4a3e';map.strokeStyle='#051122';map.lineWidth=4;map.fill();map.stroke()
 }
}
const fx=$('effects'),ctx=fx.getContext('2d'),cache={}
function ui(id,v){if(cache[id]!==v){cache[id]=v;$(id).innerHTML=v}}
export function dashboard(g,c,tm){
 let p=g.p,n=next(p.s)
 if(oldLength!==L||g.time-lastMap>.08||g.time<lastMap||!g.go&&lastMap!==g.time){minimap(g,c);lastMap=g.time;oldLength=L}
 ui('time','<small>'+t('hud.lapTime')+'</small>'+fmt(g.elapsed)+(isFinite(g.best)?'<small>'+t('hud.best')+' &nbsp; '+fmt(g.best)+'</small>':''))
 ui('position','<small>'+modes[g.mode].toLocaleUpperCase(getLanguage())+'</small>'+(g.ai.length?'<b>'+g.rank+'</b> / '+(g.ai.length+1)+' &nbsp; ':'')+(g.school?t('hud.corner')+' '+(g.c.lesson+1):t('hud.lap')+' '+g.lap+(isFinite(g.laps)?' / '+g.laps:'')))
 const ph=getVehicle(c.car).physics
 ui('speed','<b>'+(p.rev?'R':p.gear)+'</b><strong>'+g.speed+'</strong> km/h<i style="width:'+Math.round(p.rpm*100/ph.redline)+'%;'+(p.rpm>ph.redline-560?'background:#ff5433':'')+'"></i><small>'+Math.round(p.rpm/50)*50+' '+t('hud.rpm')+' &nbsp; '+t(c.automatic?'hud.auto':'hud.manual')+'</small>')
 ui('surface',p.service?t('hud.service')+' · '+Math.ceil(p.service)+' s':(p.rev?t('hud.reverse'):g.surface.toLocaleUpperCase(getLanguage()))+(p.damage?' · '+Math.floor(p.damage)+' '+t('hud.damage'):'')+(p.puncture?' · '+t('hud.service')+' '+(g.repairKey||'P'):''))
 ui('turn',p.rev?'<b>↓</b> '+t('hud.reverseTurn'):g.time<g.exitUntil?'<b>↑</b> '+t('hud.straight'):'<b>'+(n.dir>0?'↱':'↰')+'</b><div><small>'+n.word+' '+(n.delta>0?Math.ceil(n.delta/5)*5+' m':'')+'</small>'+recommendation(p.s,g.rain,ph.top)+' km/h</div>')
 if(p.service)ui('turn','<b>⚙</b> '+t('hud.serviceTurn')+' · '+Math.ceil(p.service)+' s')
 $('call').textContent=p.service?t(p.puncture?'hud.tyreChange':'hud.repair'):g.go&&g.time<.72?'':g.say
 $('start').textContent=g.go?(g.time<.68?t('hud.start'):''):g.pre>3?'':Math.max(1,Math.ceil(g.pre))
 if(fx.width!==innerWidth||fx.height!==innerHeight){fx.width=innerWidth;fx.height=innerHeight}
 let w=fx.width,h=fx.height;ctx.clearRect(0,0,w,h)
 if(p.service)return
 if(g.rain>0){
  ctx.strokeStyle='rgba(225,243,255,'+.44*g.rain+')';ctx.lineWidth=1;ctx.beginPath()
  for(let i=0;i<(c.less?36:212);i++){let x=i*386.94%w,y=(i*873.19+tm*(777+i%7*32))%h;ctx.moveTo(x,y);ctx.lineTo(x-3,y+14)}
  ctx.stroke()
  if(c.cam===1&&!p.rev){ctx.lineWidth=6;ctx.strokeStyle='#0c1524';for(let i=0;i<2;i++){let x=w*(.3+.38*i);const phase=.879*Math.sin(tm*3.17);ctx.beginPath();ctx.moveTo(x,h*.79);ctx.lineTo(x+h*.52*Math.sin(phase),h*(.79-.52*Math.cos(phase)));ctx.stroke()}}
 }
 if(c.cam===1&&!p.rev){
  ctx.fillStyle='#101723';ctx.beginPath();ctx.moveTo(0,h);ctx.lineTo(0,h*.72);ctx.quadraticCurveTo(w*.44,h*.655,w,h*.739);ctx.lineTo(w,h);ctx.fill()
  ctx.save()
  const dash=ctx.createLinearGradient(0,.728*h,0,h)
  dash.addColorStop(0,'#303b4b');dash.addColorStop(.28,'#171c24');dash.addColorStop(.31,'#4c5766');dash.addColorStop(.35,'#0e131a');dash.addColorStop(1,'#151921')
  ctx.fillStyle=dash;ctx.fillRect(0,h*.745,w,h*.26)
  ctx.fillStyle='#1271b8';ctx.fillRect(0,h*.812,w,h*.008)
  ctx.fillStyle='#151a23';ctx.fillRect(w*.195,h*.761,w*.61,h*.053)
  for(let i=0;i<70;i++){ctx.fillStyle='#425161';ctx.fillRect(w*(.2+.0086*i),h*.768,w*.003,h*.03)}
  ctx.translate(w*.475,h*.948);ctx.scale(h,h)
  ctx.fillStyle='#080d11';ctx.beginPath();ctx.roundRect(-.145,-.143,.29,.19,.04);ctx.fill()
  ctx.fillStyle='#283649';ctx.fillRect(-.117,-.114,.234,.098)
  for(let i=0;i<14;i++){ctx.fillStyle=p.rpm>1650+452*i?i<6?'#5def82':i<10?'#f5e838':'#ff4331':'#4a5266';ctx.fillRect(-.106+i*.0154,-.101,.012,.014)}
  ctx.save();ctx.setTransform(1,0,0,1,w*.475,h*.948);ctx.fillStyle='#f8feff';ctx.font='italic 900 '+Math.round(h*.045)+'px Segoe UI';ctx.textAlign='center';ctx.fillText(String(g.speed),0,-h*.041);ctx.restore()
  ctx.rotate(clamp((c.autoSteer?p.spin*.97:0)+p.wheel*1.15,-1.34,1.34))
  const leather=ctx.createLinearGradient(-.2,-.12,.2,.1)
  leather.addColorStop(0,'#101722');leather.addColorStop(.38,'#3f4b5c');leather.addColorStop(.62,'#212b37');leather.addColorStop(1,'#050a14')
  for(let [rad,width,col] of [[.205,.063,'#070d15'],[.205,.054,leather],[.188,.002,'#737c8c']]){
   ctx.beginPath();ctx.arc(0,0,rad,0,7);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()
  }
  ctx.fillStyle='#e3ff28';ctx.fillRect(-.014,-.235,.028,.059)
  for(const s of [-1,1]){
   ctx.fillStyle='#283242';ctx.fillRect(s*.094-.096,-.026,.192,.055)
   for(let j=0;j<3;j++){ctx.beginPath();ctx.arc(s*(.161-j*.027),0,.009,0,7);ctx.fillStyle=['#de3231','#2794f4','#ffcb2e'][j];ctx.fill()}
  }
  ctx.restore()
  for(let i=0;i<2;i++){ctx.strokeStyle='#111822';ctx.lineWidth=w*.055;ctx.beginPath();ctx.moveTo(w*i,h*.86);ctx.lineTo(w*(i?.86:.14),0);ctx.stroke()}
  ctx.fillStyle='#101723';ctx.fillRect(0,0,w,h*.076)
 }
}

