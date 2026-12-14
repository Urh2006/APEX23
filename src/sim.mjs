import {L,wrap,clamp,mix,turn,road,surface,limit,line,half,barrier,next,gravel,corners} from './track.mjs'
export const vehicles=[
 {name:'Peugeot 208 WRX',power:560,price:0,top:210,grip:1},
 {name:'Boreal RX 4',power:515,price:650,top:199,grip:1.09},
 {name:'Vihar RS',power:610,price:1200,top:219,grip:.99},
 {name:'Ferrari 458 Italia',power:570,price:0,top:326,grip:1.027,redline:9000,gears:7,mass:1485,wheelbase:2.65,rwd:true},
 {name:'Subaru Impreza WRX STi',power:304,price:0,top:250,grip:.97,redline:7000,gears:6,mass:1504,wheelbase:2.54,boxer:true}
]
export const newCar=(s=0,d=0)=>({s,d,v:0,gear:1,rpm:1200,yaw:0,spin:0,wheel:0,brake:0,gas:0,shift:0,rev:false,
 slip:0,skid:0,acc:0,lat:0,damage:0,puncture:0,cool:0,wind:0,drift:0,impact:0,over:0,tyres:[0,0],revs:0,due:0,throttleTime:0,load:0,impactZone:0,service:0,ghost:0})
// Canadian STi 6MT, 225/45 R17, final drive 3.9. Speed at the simulated rev limiter.
const stiSpeeds=[0,...[3.636,2.375,1.761,1.346,.971,.756].map(r=>Math.PI*.6343*7000*.06/(3.9*r))]
const ratios=[[0,68,108,136,161,188,210],[0,64,102,129,153,178,199],[0,71,113,142,168,196,219],[0,79,113,153,194,242,293,326],stiSpeeds]
export const gearbox=id=>ratios[id]||ratios[0]
export function steeringGain(v){return clamp(18.9/(v*v+260),.0025,.064)}
const follow=(a,b,t,dt)=>mix(a,b,1-Math.exp(-dt/t))
export function change(p,n,emit){
 const topGear=gearbox(p.car)
 if(n==p.gear||n<1||n>=topGear.length||p.rev||p.shift>.04)return
 if(topGear[n]+5<p.v*3.6){emit('over');return}
 p.gear=n;p.shift=p.car===3?.055:p.car===4?.22:.095;emit('shift',n)
}
export function recover(p){
 Object.assign(p,{d:0,yaw:0,spin:0,drift:0,v:0,wheel:0,gear:1,rev:false,slip:0,impact:0,gas:0,brake:0,cool:1.1,armed:null,throttleTime:0,load:0,skid:0,acc:0,lat:0,shift:0})
}
export function drive(p,u,c,rain,dt,emit){
 const car=vehicles[c.car],topGear=gearbox(c.car),gt=!!car.rwd,maxRpm=car.redline||8000
 p.car=c.car;p.ghost=Math.max(0,p.ghost-dt)
 const r=road(p.s),v=Math.abs(p.v),a=Math.sign(p.v),left=surface(p.s+1,p.d-.84),right=surface(p.s+1,p.d+.84)
 p.tyres=[left,right]; p.cool-=dt; p.shift-=dt;p.impact=Math.max(0,p.impact-4*dt)
 const soft=(Number(left==1)+Number(right==1))*.5,grass=(Number(left==2)+Number(right==2))*.5
 const grip=(1-(gt?.37:.27)*soft-.56*grass)*(1-.29*rain)*(p.puncture?.75:1)*car.grip
 let gas=u.gas,brake=u.brake
 // Only the digital accelerator ramps up. A lift or braking immediately resets it.
 if(c.progressive&&u.keyGas&&!u.rev&&!p.rev&&!c.autoBrake&&brake<=.05&&!u.hand){
  p.throttleTime+=dt
  const corner=next(p.s).delta<v*.75
  const initial=corner?(gt?.32:car.boxer?.43:.19):.46
  const rise=corner?(gt?2.45:car.boxer?1.8:2.9):.85
  gas*=initial+(1-initial)*clamp(p.throttleTime/rise)**1.5
 }else p.throttleTime=0
 if(u.rev&&!p.rev&&v<.4){p.v=0;p.rev=true;p.gear=1;emit('reverse')}
 if(p.rev){
  gas=u.rev?1:0;if(!u.rev||u.brake)brake=1
  if(v<.4&&!u.rev){p.v=0;p.rev=false;emit('forward')}
 } else if(u.rev){gas=0;brake=1}
 let target=Math.min(car.top/3.6,limit(p.s+Math.max(3,v*.32),rain)*(.94-.20*grass)*(p.puncture?.83:1)*Math.sqrt(car.grip)*(gt&&gravel(p.s+v*.6)?.907:1))
 if(c.autoBrake&&!p.rev){
  if(gt&&v>34)target=Math.min(target,limit(p.s+v*.54,rain)*.932)
  gas=Math.min(gas,clamp((target-v)*.29+.21))
  if(v>target+.16){brake=Math.max(brake,clamp((v-target)*.36));gas=0}
 }
 if(brake>.05)gas=0
 p.gas=follow(p.gas,gas,gas?.095:.049,dt)
 p.brake=follow(p.brake,brake,.068,dt)
 const speed=v*3.6
 if(c.automatic&&!p.rev&&p.shift<=0){
  if(speed>(gt?.977:.937)*topGear[p.gear]&&p.gear<topGear.length-1)change(p,p.gear+1,emit)
  else if(p.gear>1&&speed<.76*topGear[p.gear-1])change(p,p.gear-1,emit)
 }
 let red=p.rev?32:topGear[p.gear]
 const revs=clamp(speed/red*maxRpm+Math.max(0,1-speed/(gt?45:28))*p.gas*(gt?3800:3500),gt?930:car.boxer?870:1180,maxRpm)
 p.rpm=follow(p.rpm,revs+(revs<1500?25*Math.sin(p.revs*1.6):0),.052,dt);p.revs+=p.rpm*dt/60
 const torque=clamp(.58+revs/11500,.62,1)
 let engine=(p.rev?6.6:Math.min(18.08*grip,388/Math.max(13,v))*torque*(car.power/560)*68**.26/topGear[p.gear]**.26)
 if(gt&&!p.rev){
  // Torque envelope, traction cap for the driven rear axle and power at the wheels.
  const rpm=p.rpm,torqueRatio=.82+.18*clamp(rpm/5800)-.16*clamp((rpm-6100)/2900)
  const axle=540*torqueRatio*Math.PI*maxRpm/30/(red/3.6)*.91/car.mass
  engine=Math.min(8.84*grip,axle*(.915-.081*clamp((v-27)/7)),(204+14*clamp((v-58)/22))/Math.max(12,v))
 }
 if(car.boxer&&!p.rev){
  // Turbo four, peak torque 407 Nm at 4,000 rpm and 224 kW at 6,000.
  const rpm=Math.max(p.rpm,p.gear===1?3050:1400)
  const nm=407*(.59+.41*clamp((rpm-1200)/2800)-.125*clamp((rpm-4000)/2000)-.13*clamp((rpm-6000)/1000))
  engine=Math.min(9.5*grip,nm*maxRpm*Math.PI/30*.84/(red/3.6)/car.mass)
 }
 if(p.gear>1&&v<6)engine/=p.gear
 const power=p.shift>0?0:p.gas*engine*(1-p.damage*.0055)*(p.puncture?.8:1)
 const drag=(gt?.155+.000259*v*v:car.boxer?.16+.00032*v*v:.37+.00122*v*v)+soft*.6+grass*(2.5+.09*v)+(p.puncture?1.7:0)+(1-p.gas)*Math.min(2,v*.14)
 p.acc=power*(p.rev?-1:1)-a*(drag+grip*(gt?10.12-.78*clamp((v-25)/15):car.boxer?10.4:15.3)*p.brake+u.hand*6.2)-r.grade*9.81
 if(!gas&&v<.12){p.acc=0;p.v=0;p.gas=0}
 p.v=clamp(p.v+p.acc*dt,p.rev?-red/3.6:0,p.rev?0:Math.min(red,car.top)/3.6)
 const steerPower=steeringGain(v),maxCurve=(gt?14.8:15.3)*grip/(v*v+42)
 // More responsive key changes at speed. Keep fine taps controllable at parking speed.
 const latency=Math.abs(u.steer)>.01?(u.keys?.247-.068*clamp((v-9)/20):.13):.076
 p.wheel=follow(p.wheel,u.steer,latency,dt)
 let requested=p.wheel*steerPower
 if(!c.autoSteer&&c.keyAssist&&u.keys&&!p.rev&&!u.hand){
  // The driver must choose the correct direction for each turn. No turn is taken from neutral.
  const n=next(p.s),key=Math.sign(u.steer),lead=clamp(v*.68,7,48)
  const onBend=n.delta<=0,approach=n.delta>0&&n.delta<lead
  if(p.armed!==n.a&&p.armed!=null){p.armed=null}
  if((onBend||approach)&&key===n.dir){p.armed=n.a}
  if(onBend&&key===-n.dir){p.armed=null}
  const leaving=onBend&&n.b-wrap(p.s)<clamp(v*.88,4,43)
  const follows=p.armed===n.a&&(key===n.dir||leaving&&!key)
  const straight=!onBend&&!follows
  if(follows||straight){
   const look=clamp(v*.58+4.4,6,36),centre=follows?line(p.s)*.6:0
   const aim=straight&&key?key*4.05:centre
   const feed=road(p.s+v*(.112+.049*soft)).k
   requested=feed+2*(aim-p.d)/(look*look)-2.08*(p.yaw-p.drift*.52)/look
  }else if(!key)requested=p.wheel*steerPower*.4
  else requested*=.71
 }
 if(c.autoSteer&&!p.rev&&!u.hand){
  const aim=line(p.s)+p.wheel*3.1
  const look=clamp(v*.6+4,7,30)
  requested=(road(p.s+v*.115).k+2*(aim-p.d)/(look*look)-2.15*p.yaw/look)
 }
 // Account for loose-surface lag and avoid losing all steering authority while trail braking.
 const traction=maxCurve*(1-.14*p.brake-.38*u.hand)
 p.load=follow(p.load,Math.abs(requested)/Math.max(.00001,traction),.088,dt)
 const curve=clamp(requested,-traction,traction)
 const bend=curve+(p.puncture*.0018)
 p.spin=follow(p.spin,p.v*bend*(1+u.hand*.74),.061+.042*soft+.10*u.hand,dt)
 p.lat=v*p.spin
 const excess=clamp((Math.abs(requested)/Math.max(.00001,traction)-.82)*1.6)
 p.slip=follow(p.slip,clamp(excess+u.hand*.9+.32*p.brake)*clamp(v/11),.12,dt)
 p.skid=clamp(p.slip+.22*p.brake)
 p.drift=follow(p.drift,(p.spin*.055+p.slip*Math.sign(requested)*.065+u.hand*p.wheel*.42)*clamp(v/8),.13,dt)
 const ds=p.v*Math.cos(p.yaw-p.drift)*dt/Math.max(.55,1-p.d*r.k)
 p.s+=ds;p.d+=p.v*Math.sin(p.yaw-p.drift)*dt
 p.yaw=turn(p.yaw+p.spin*dt-r.k*ds)
 p.wind+=v*dt/.32
 if(Math.abs(p.d)>barrier(p.s)-1.04){
  const side=Math.sign(p.d)
  const hit=v*(.2+Math.abs(Math.sin(p.yaw)))
  p.d=side*(barrier(p.s)-1.32);p.yaw=-side*.09*(a||1);p.drift=p.spin=0;p.v*=.54
  if(p.cool<=0){p.impact=1;p.cool=.92
   if(c.damage){p.impactZone=side;p.damage=clamp(p.damage+hit*1.75,0,100);if(hit>17||p.damage>62)p.puncture=side}
   emit('hit',side)
  }
 }
}
export function bot(b,dt,rain,pace,others,i){
 const topGear=gearbox(b.car)
 b.impact=Math.max(0,b.impact-4*dt)
 let t=Math.min(topGear.at(-1)/3.6,limit(b.s+Math.abs(b.v)*.37,rain))*pace*(1-b.damage*.003)*(b.puncture?.66:1)
 let lane=[2.92,-3.15,.62][i]+line(b.s)*.39+.42*Math.sin(b.s*.033+i)
 for(let o of others){
  if(o.service||o.ghost||o.done)continue
  if(o==b)continue
  let gap=wrap(o.s-b.s+L/2)-L/2
  if(gap>0&&gap<21&&Math.abs(b.d-o.d)<2.1){
   lane=clamp(o.d+(o.d>0?-2.8:2.8),-4,4)
   if(gap<6.2)t=Math.min(t,Math.max(0,o.v-1))
  }
 }
 // Keep room for the player while running alongside or being overtaken.
 const p=others[0],distance=wrap(p.s-b.s+L/2)-L/2
 if(!p.service&&!p.ghost&&distance>-14&&distance<11&&Math.abs(p.d-b.d)<3.7){
  const dir=Math.sign(b.d-p.d)||1
  const to=clamp(p.d+dir*2.83,-5,5)
  lane=dir>0?Math.max(lane,to):Math.min(lane,to)
 }
 b.d=follow(b.d,lane,.46,dt)
 b.v=clamp(t,b.v-dt*13,b.v+dt*clamp(295/(b.v+9),3.7,12.7)*pace)
 b.s+=dt*b.v;b.gear=topGear.findIndex(k=>k>=b.v*3.9);if(b.gear<1)b.gear=topGear.length-1
 b.rpm=Math.min(8000,1350+6640*b.v*3.6/topGear[b.gear])
 b.wind+=dt*b.v/.32;b.brake=b.v>t+1?1:0
 b.wheel=clamp(road(b.s).k*20,-1,1);b.drift=b.wheel*.12;b.tyres=[surface(b.s,b.d),surface(b.s,b.d)]
}
const contacts=new WeakMap()
const lengths=[3.965,3.965,3.965,4.527,4.415],widths=[1.85,1.85,1.85,1.937,1.74]
export function damageCar(p,amount,zone,side,c){
 p.impact=clamp(amount/18,.24,1)
 if(!c.damage)return
 p.damage=clamp(p.damage+amount,0,100);p.impactZone=zone
 if(!p.puncture&&(amount>=24||p.damage>=68))p.puncture=side
}
// One contact per pair until the two bodies have separated. Zones ±2 are bumpers.
export function contact(p,b,emit,c){
 const gap=wrap(b.s-p.s+L/2)-L/2,lateral=p.d-b.d
 const span=(lengths[p.car??0]+lengths[b.car??0])/2,width=(widths[p.car??0]+widths[b.car??0])/2
 let touching=contacts.get(p)
 if(!touching){touching=new WeakSet();contacts.set(p,touching)}
 if(p.service||b.service||p.ghost||b.ghost||b.done||b.time||Math.abs(gap)>span||Math.abs(lateral)>width){
  if(Math.abs(gap)>span+.22||Math.abs(lateral)>width+.22||p.service||b.service||p.ghost||b.ghost)touching.delete(b)
  return
 }
 const end=Math.abs(gap)>span*.74,side=lateral>0?-1:1,zone=end?2*Math.sign(gap):side
 const dv=Math.abs(p.v-b.v),slide=Math.abs(p.v*Math.sin(p.yaw-p.drift)-b.v*Math.sin(b.yaw-b.drift))
 const severity=clamp(Math.round(2+(end?1.26:.45)*dv+1.35*slide),2,46)
 if(end){
  const closing=(p.v-b.v)*Math.sign(gap)
  if(closing>0){p.v-=.61*closing*Math.sign(gap);b.v+=.39*closing*Math.sign(gap)}
  // Resolve overlap without moving an opponent across a lap or a finish line.
  if(gap>0)p.s-=span-gap+.025
  else b.s-=span+gap+.025
 }else{
  const push=(width-Math.abs(lateral)+.04)*.5
  p.d-=side*push;b.d+=side*push
 }
 if(touching.has(b))return
 touching.add(b)
 damageCar(p,severity,zone,side,c);damageCar(b,severity,-zone,-side,c)
 emit('bump',side)
 return {severity,zone:-zone,side:-side}
}

