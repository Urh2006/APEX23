import {L,wrap,clamp} from './track.mjs'
import {drivers} from './rivals.mjs'
import {getVehicle} from './vehicles.mjs'
import {t,getLanguage} from './i18n.mjs'

const names=drivers.map(d=>d.name)

// Track coordinates keep "ahead" stable through a corner, even across the timing line.
export function relative(p,b){
 const along=wrap(b.s-p.s+L/2)-L/2,across=b.d-p.d
 const range=Math.hypot(along,across)
 const side=across>1.1?'Right':across< -1.1?'Left':''
 const lane=Math.abs(along)<2.5?'beside':along>0?'ahead':'behind'
 // A language-neutral code; nearby() turns it into words in the chosen language.
 const where=lane==='beside'?'beside'+side:side?lane+side:lane
 return {along,across,range,where,beside:lane==='beside',closing:(p.v-b.v)*Math.sign(along)}
}

export function nearby(p,ai,duel){
 return ai.flatMap((b,i)=>{
  if(b.done||b.time||b.service||b.ghost)return []
  const r=relative(p,b)
  return [{...r,i,name:duel?t('traffic.opponent'):b.driver?.name||names[i],text:t('traffic.entry',{where:t('traffic.pos.'+r.where),n:Math.max(1,Math.round(r.range))})}]
 }).sort((a,b)=>a.range-b.range)
}

export function describeCars(p,ai,duel,time=0){
 if(!ai.length)return t('traffic.alone')
 if(p.service)return t('traffic.inService')
 const cars=nearby(p,ai,duel)
 const reports=cars.map(x=>{
  const b=ai[x.i],info={name:x.name,text:x.text}
  if(duel||!b.driver)return t('traffic.line',info)
  const state=b.puncture?t('traffic.flat',info):time<b.wallUntil?t('traffic.wall',info):''
  return [t('traffic.carLine',{...info,car:getVehicle(b.car).name}),state].filter(Boolean).join(' ')
 })
 if(!duel)for(const b of ai)if(b.service&&b.driver)reports.push(t('traffic.service',{name:b.driver.name}))
 return reports.join(' ')||t('traffic.empty')
}

export class Spotter{
 constructor(){this.next=0;this.spoken=new Map();this.poll=0}
 check(time,p,ai,duel){
  if(time<this.poll||time<this.next||p.rev||p.service||p.ghost||time<.95)return
  this.poll=time+.13
  const cars=nearby(p,ai,duel)
  const sides=cars.filter(x=>x.beside&&x.range<6)
  if(sides.some(x=>x.across<0)&&sides.some(x=>x.across>0)){
   this.next=time+3.6
   return t('traffic.bothSides')
  }
  for(const x of cars){
   if(!duel&&x.along>4&&x.along<Math.min(85,10+x.closing*3.4)&&x.closing>6&&
      (ai[x.i].puncture||ai[x.i].damage>45||ai[x.i].v<p.v*.59)&&time-(ai[x.i].cautionAt??-10)>6){
    this.next=time+2.25
    ai[x.i].cautionAt=time
    return t(Math.abs(x.across)<1.1?'traffic.slowAhead':x.across<0?'traffic.slowLeft':'traffic.slowRight')
   }
  }
  for(const x of cars){
   if(x.range>clamp(23+x.closing*1.15,21,42))continue
   const last=this.spoken.get(x.i)
   const change=last?.where!==x.where
   if(last&&(time-last.at<(change?2.25:7)||(!change&&Math.abs(last.range-x.range)<4)))continue
   this.spoken.set(x.i,{where:x.where,at:time,range:x.range})
   this.next=time+3.2
   return x.text[0].toLocaleUpperCase(getLanguage())+x.text.slice(1)+'.'
  }
 }
}
