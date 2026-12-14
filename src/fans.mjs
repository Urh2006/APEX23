import * as T from './three.module.min.js'
import {rgb,box,panel,batch,decal,textMap} from './car.mjs'
import {circuit,stands} from './track.mjs'

// Stand origins are also the emitters the listener passes in the audio mix.
export function buildFans(scene){
 let seed=1209
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const choose=a=>a[Math.floor(rand()*a.length)]
 const steel=rgb(0x8996a9),dark=rgb(0x1c2b43),red=rgb(0xdc2223),white=rgb(0xf4f3ed),blue=rgb(0x154cc7)
 const shirt=[0xec342a,0x0d459a,0xf5c314,0x39c09f,0x2868ed,0xd82857,0xff6826,0xf3f3ff,0x151f2f]
 const skin=[0xf1ba8f,0xd38c64,0xffd5ae,0xa86346,0x844635]
 const posters=['A P E X   /   2 3',circuit===2?'K R A S':circuit?'S P I E L B E R G':'L Y D D E N',circuit===2?'S L O V E N I J A':circuit?'A U S T R I A':'R A L L Y C R O S S'].map((s,i)=>decal(textMap(s,'#fff',i?'#152135':'#1955c9')))
 const cube=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,7,5),mat=new T.MeshLambertMaterial()
 const tx=new T.Object3D(),col=new T.Color()
 const crowd=stands.map(({x,y,z,h,side,big,key},index)=>{
  const group=new T.Group();scene.add(group);group.position.set(x,y,z);group.rotation.y=-h-side*Math.PI/2
  const w=big?44:23,rows=big?7:4,paint=circuit?red:blue
  const people=[]
  for(let j=0;j<rows;j++){
   box(group,j%2?steel:dark,0,j*.57-.52,-j,w,2.25,1.04)
   for(let i=1;i<w;i++){
    if(i%11===0||rand()<(big?.09:.20))continue
    people.push({x:i-w/2+.24*(rand()-.5),y:.61+j*.57,z:-j+.16*rand(),size:.84+.21*rand(),color:choose(shirt),skin:choose(skin),hair:choose([0x3a2521,0x221f23,0xb87c37,0x22262b,0xe73928,0xffe491]),phase:rand()*6.28,tempo:6+rand()*5,clap:rand()<(key==='clap'?.78:.27)})
   }
  }
  for(let i=-w/2;i<w/2+.4;i+=5)box(group,steel,i,.92,.58,.08,1.42,.08)
  box(group,steel,0,1.56,.58,w,.08,.08)
  box(group,paint,0,.16,.63,w,1.23,.14)
  for(let i=0;i<(big?3:2);i++)panel(group,posters[(index+i)%3],(i-(big?1:.5))*(big?14:11),.19,.71,10.65,1.13)
  if(big){
   for(let i=0;i<=6;i++)box(group,dark,w*(i/6-.5),3.7,-rows,.17,8.35,.17)
   box(group,dark,0,7.53,-3.3,w+.8,.23,10.9).rotation.x=.062
   box(group,paint,0,7.54,2.15,w+.8,.6,.18)
   box(group,white,0,7.65,2.25,w+.8,.115,.02)
  }
  const flags=[]
  for(let k=0;k<(big?4:2);k++){
   const a=new T.Group();group.add(a);flags.push(a)
   a.position.set(-w/2+2+k*11,big?2.48:1.75,big?-2.8:-1.6)
   box(a,steel,0,1.14,0,.055,2.87,.055)
   for(let l=0;l<3;l++)box(a,[k%2?white:red,k%2?blue:white,red][l],.79,2.42-l*.31,0,1.6,.312,.045)
   batch(a)
  }
  batch(group)
  const inst=(geo,count)=>{
   const m=new T.InstancedMesh(geo,mat,people.length*count);m.boundingSphere=new T.Sphere(new T.Vector3(0,3,-rows/2),w*.5+3);group.add(m);return m
  }
  const body=inst(cube,3),head=inst(sphere,2),arms=inst(cube,2),hands=inst(sphere,2)
  function part(m,i,c,x,y,z,w,h,d,az=0,ax=0){
   tx.position.set(x,y,z);tx.scale.set(w,h,d);tx.rotation.set(ax,0,az,'ZXY');tx.updateMatrix()
   m.setMatrixAt(i,tx.matrix);if(c!=null)m.setColorAt(i,col.setHex(c))
  }
  for(const [i,p] of people.entries()){
   const {x,y,z,size:s,color,skin,hair}=p
   for(let j=0;j<2;j++)part(body,i*3+j,0x263244,x+(j-.5)*.24,y+.38*s,z,.17,.76*s,.24)
   part(body,i*3+2,color,x,y+1.06*s,z,.46*s,.68*s,.29)
   part(head,i*2,skin,x,y+1.57*s,z+.021,.17*s,.215*s,.18*s)
   part(head,i*2+1,hair,x,y+1.674*s,z,.183*s,.137*s,.19*s)
  }
  function wave(t,init=false){
   for(const [i,p] of people.entries()){
    const {x,y,z,size:s,phase,clap}=p
    for(let j=0;j<2;j++){
     const side=j?1:-1,r=Math.sin(t*p.tempo+phase+(clap?0:j*1.1))
     const az=clap?side*(.14+.27*r):side*(-.54+.51*r)
     const ax=clap?.64:.2,dy=.64*s*Math.cos(ax),dx=-Math.sin(az)*dy,dz=.64*s*Math.sin(ax)
     const sx=x+.215*s*side,sy=y+1.31*s,up=Math.cos(az)*dy
     part(arms,i*2+j,init?p.color:null,sx+dx*.5,sy+up*.5,z+dz*.5,.135,.65*s,.142,az,ax)
     part(hands,i*2+j,init?p.skin:null,sx+dx,sy+up,z+dz,.088,.117,.091)
    }
   }
   arms.instanceMatrix.needsUpdate=hands.instanceMatrix.needsUpdate=true
   flags.forEach((f,i)=>{f.rotation.z=Math.sin(t*3.1+i)*.25;f.rotation.y=.27*Math.sin(t*5+i)})
  }
  wave(0,true)
  return {x,z,group,wave,arms,hands,head}
 })
 let last=-1
 return (t,p,c)=>{
  const update=Math.abs(t-last)>(c.eco?1/15:1/30)
  if(update)last=t
  for(const a of crowd){
   const d=(a.x-p.x)**2+(a.z-p.z)**2
   a.group.visible=d<(c.eco?245:440)**2
   a.arms.visible=a.hands.visible=d<(c.eco?120:200)**2
   a.head.visible=d<(c.eco?190:300)**2
   if(update&&!c.still&&d<160**2)a.wave(t)
  }
 }
}
