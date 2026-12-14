import {newCar} from './sim.mjs'
import {clamp} from './track.mjs'
// One data channel. Player exchanges the two SDP descriptions manually.
export class Link{
 constructor(cb){this.event=cb;this.other=newCar(0,2.4);this.code='';this.lan=true;this.active=false}
 stop(){
  this.active=false;this.remoteCircuit=0;this.remoteCar=0;this.code='';this.me=false;this.them=false
  if(this.pc){this.pc.onconnectionstatechange=null;this.pc.close();this.pc=null}
  this.ch=null
 }
 async open(lan,offer=''){
  this.stop();this.host=!offer;this.lan=lan
  let pc=this.pc=new RTCPeerConnection({iceServers:lan?[]:[{urls:'stun:stun.l.google.com:19302'}]})
  pc.onconnectionstatechange=()=>{if(this.pc===pc&&['disconnected','failed','closed'].includes(pc.connectionState))this.lost()}
  const setup=channel=>{
   this.ch=channel
   channel.onopen=()=>{if(pc===this.pc){this.active=true;this.event('connected')}}
   channel.onmessage=({data})=>{
    if(typeof data!=='string'||data.length>190)return
    try{
     const choice=/^ready\|([0-2])\|([0-4])$/.exec(data)
     if(choice){this.remoteCircuit=+choice[1];this.remoteCar=+choice[2];data='ready'}
     if(['ready','pause','resume','leave','go','again'].includes(data)){
      if(data==='ready')this.them=true
      this.event(data);return
     }
     const impact=/^impact\|(\d{1,2})\|(-?[12])\|(-?1)$/.exec(data)
     if(!this.host&&impact){
      this.event('impact',{severity:clamp(+impact[1],2,46),zone:+impact[2],side:+impact[3]});return
     }
     let a=JSON.parse(data)
     if(!Array.isArray(a)||a.length!==14||!a.every(x=>Number.isFinite(x)))return
     let b=this.other
     b.s=clamp(a[0],-9000,9000);b.d=clamp(a[1],-20,20);b.v=clamp(a[2],-10,95);b.yaw=clamp(a[3],-3.15,3.15)
     b.rpm=clamp(a[4],1000,9000);b.wind=a[5]%1000;b.brake=clamp(a[6]);b.wheel=clamp(a[7],-1,1);b.time=clamp(a[8],0,30000)
     b.damage=clamp(a[9],0,100);b.puncture=Math.sign(a[10]);b.impactZone=clamp(Math.round(a[11]),-2,2);b.service=clamp(a[12],0,8);b.ghost=clamp(a[13],0,2)
    }catch{}
   }
   channel.onclose=()=>{if(this.pc===pc)this.lost()}
  }
  if(offer){pc.ondatachannel=e=>setup(e.channel);await this.accept(offer,'offer')}
  else setup(pc.createDataChannel('APEX23'))
  await pc.setLocalDescription(await (offer?pc.createAnswer():pc.createOffer()))
  await new Promise(res=>{pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')res()};if(pc.iceGatheringState==='complete')res();setTimeout(res,4200)})
  if(this.pc!==pc)return
  this.code='RX2.'+btoa(pc.localDescription.sdp)
  return this.code
 }
 async accept(code,type='answer'){
  const v=code.trim()
  if(!v.startsWith('RX2.')||v.length>12000)throw Error()
  const sdp=atob(v.slice(4))
  if(!sdp.includes('m=application')||sdp.includes('m=video')||sdp.includes('m=audio'))throw Error()
  await this.pc.setRemoteDescription({sdp,type})
 }
 lost(){this.stop();this.event('lost')}
 send(s){if(this.ch?.readyState==='open'&&this.ch.bufferedAmount<8500)this.ch.send(s)}
 state(p,done){this.send(JSON.stringify([p.s,p.d,p.v,p.yaw,p.rpm,p.wind,p.brake,p.wheel,done,p.damage,p.puncture,p.impactZone,p.service,p.ghost].map(x=>+x.toFixed(3))))}
}
