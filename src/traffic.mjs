import {L,wrap,clamp} from './track.mjs'

const names=['Nika','Jan','Leo']
const metres=n=>n+' '+(n%100===1?'meter':n%100===2?'metra':[3,4].includes(n%100)?'metre':'metrov')

// Track coordinates keep "ahead" stable through a corner, even across the timing line.
export function relative(p,b){
 const along=wrap(b.s-p.s+L/2)-L/2,across=b.d-p.d
 const range=Math.hypot(along,across)
 const side=across>1.1?'desno':across< -1.1?'levo':'naravnost'
 const lane=Math.abs(along)<2.5?'ob tebi':along>0?'spredaj':'zadaj'
 const where=lane==='ob tebi'?(side==='naravnost'?'tik ob tebi':side+' ob tebi'):
  side==='naravnost'?(along>0?'naravnost spredaj':'naravnost zadaj'):lane+' '+side
 return {along,across,range,where,beside:lane==='ob tebi',closing:(p.v-b.v)*Math.sign(along)}
}

export function nearby(p,ai,duel){
 return ai.flatMap((b,i)=>{
  if(b.done||b.time||b.service||b.ghost)return []
  const r=relative(p,b)
  return [{...r,i,name:duel?'Tekmec':names[i],text:r.where+', '+metres(Math.max(1,Math.round(r.range)))}]
 }).sort((a,b)=>a.range-b.range)
}

export function describeCars(p,ai,duel){
 if(!ai.length)return 'Voziš sam.'
 if(p.service)return 'Avto je na servisu.'
 const cars=nearby(p,ai,duel)
 return cars.length?cars.map(x=>x.name+' '+x.text+'.').join(' '):'Na progi ni drugih vozil.'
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
   return 'Na obeh straneh.'
  }
  for(const x of cars){
   if(x.range>clamp(23+x.closing*1.15,21,42))continue
   const last=this.spoken.get(x.i)
   const change=last?.where!==x.where
   if(last&&(time-last.at<(change?2.25:7)||(!change&&Math.abs(last.range-x.range)<4)))continue
   this.spoken.set(x.i,{where:x.where,at:time,range:x.range})
   this.next=time+3.2
   return x.text[0].toUpperCase()+x.text.slice(1)+'.'
  }
 }
}
