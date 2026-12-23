import * as T from './three.module.min.js'
import {rgb,lit,draw,mesh,box,panel,quad,batch,buildCar,decal,textMap} from './car.mjs'
import {L,wrap,clamp,mix,road,half,height,line,gravel,limit,next,corners,circuit,bounds,barrier,stands} from './track.mjs'
import {buildFans} from './fans.mjs'
import {getVehicle,normalizeColor} from './vehicles.mjs'
export function disposeCar(car){
 car.g.traverse(o=>{
  if(!o.isMesh&&!o.isLineSegments)return
  if(o.geometry&&!o.geometry.userData?.shared)o.geometry.dispose()
  const mats=Array.isArray(o.material)?o.material:[o.material]
  for(const m of mats){if(m){if(m.map)m.map.dispose();m.dispose()}}
 })
}
const pi=Math.PI,vec=(...a)=>new T.Vector3(...a)
let seed=33452
function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
function noise(c,n,base,amount){
 const a=c.getImageData(0,0,n,n)
 for(let i=0;i<a.data.length;i+=4){
  const d=(rand()+rand()-1)*amount
  for(let j=0;j<3;j++)a.data[i+j]=base[j]+d
  a.data[i+3]=255
 }
 c.putImageData(a,0,0)
}
function worldEnv(inside){
 const map=draw(1024,512,(c,w,h)=>{
  const grad=c.createLinearGradient(0,0,0,h)
  const palette=inside?['#c3d6e5','#283349','#627b93','#0d162a','#354458']:['#7abaff','#deebf2','#fff6da','#7a8568','#445056']
  palette.forEach((v,i)=>grad.addColorStop(i/4,v));c.fillStyle=grad;c.fillRect(0,0,w,h)
  for(let i=0;i<8;i++){c.fillStyle=inside?'#fff':'#fffde4';c.fillRect(i*128,inside?107:183,80,inside?26:35)}
 });map.mapping=T.EquirectangularReflectionMapping;return map
}
function lights(scene,inside){
 scene.environment=worldEnv(inside);scene.environmentIntensity=inside?1.18:.82
 scene.add(new T.HemisphereLight(inside?0xd4e8ff:0xfffaff,inside?0x4c6c93:0x9ca990,inside?1.38:1.75))
 const sun=new T.DirectionalLight(inside?0xe7eeff:0xffedd0,inside?2.75:2.1);sun.position.set(-80,112,-64);scene.add(sun)
 if(inside){
  for(const [x,y,z,col,p] of [[3,2,-3,0x699eff,10],[-3,1,1,0x229eff,16],[0,3,-2,0xf2ffff,10],[2,1.9,3,0x87faff,9]]){
   const l=new T.PointLight(col,p,9);l.position.set(x,y,z);scene.add(l)
  }
 }
 return sun
}
function garage(){
 const scene=new T.Scene();scene.background=new T.Color(0x0d1523);lights(scene,true)
 scene.fog=new T.FogExp2(0x142436,.047)
 const floor=rgb(0x374458,.44,.255),frame=rgb(0x151e2f),rail=rgb(0x324359,.55,.3),lamp=lit(0xeeffff),blue=lit(0x2da4ff),yellow=lit(0xdafa27)
 floor.roughnessMap=draw(256,256,(c,n)=>noise(c,n,[199,199,199],98))
 const g=new T.Group();scene.add(g)
 for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++)box(g,floor,i*2,-.045,j*2,1.987,.07,1.987)
 box(g,frame,0,-.091,0,24,.02,24);box(g,frame,0,5.6,0,28,.26,28)
 const stripe=decal(textMap('2 3','#425365','#1b283d',512,384)),brand=decal(textMap('A P E X   /   R X','#eaff2b','#11192a',1024,160),true)
 for(const x of [-1,1]){
  box(g,rail,0,2.7,x*7.95,21,6,.45);box(g,frame,x*8,2.7,0,.5,6,16)
  for(let i=-8;i<=8;i+=4){
   box(g,frame,i,2.68,x*7.47,.38,5.65,.4)
   box(g,rail,x*7.7,2.68,i,.3,5.6,.38)
   box(g,lamp,x*7.47,2.24,i,.071,3.8,.12)
   box(g,frame,0,5.16,i,16,.47,.23)
   box(g,lamp,x*3.1,4.87,i,5.3,.061,.17)
   box(g,blue,x*3.1,4.91,i+.23,5.3,.04,.055)
   for(let j=0;j<12;j++)box(g,frame,i+1.98,.4+j*.344,x*7.64,3.6,.05,.1)
  }
  for(const y of [.23,.37,4.3])box(g,blue,0,y,x*7.24,18,.065,.09)
  for(const z of [-2.8,2.8])box(g,blue,x*2.114,.002,z,.8,.008,.069)
  box(g,blue,x*2.51,.002,0,.079,.008,5.66)
  box(g,rail,0,.004,x*3.5,17,.017,.32)
  for(let j=-20;j<=20;j++)box(g,yellow,j*.392,.015,x*3.5,.19,.01,.316).rotation.y=-.45
  for(let j=-2;j<3;j++)box(g,rail,x*5.4,.51,j*1.35,1.04,1.02,1.34)
 }
 panel(g,stripe,-3.95,2.26,7.131,4.48,3.54,pi)
 panel(g,brand,.22,2.96,7.12,3.7,.58,pi)
 for(let j=0;j<3;j++)for(let i=0;i<4;i++)mesh(g,new T.CylinderGeometry(.405,.405,.28,32),frame,-2.17-j*.84,.15+i*.284,5.22)
 // Falloff from service lights on the polished garage floor
 const glow=decal(draw(128,256,(c,w,h)=>{c.filter='blur(18px)';c.fillStyle='rgba(137,211,255,.32)';c.fillRect(35,43,58,162)}),true)
 glow.depthWrite=false;glow.blending=T.AdditiveBlending;glow.alphaTest=.005
 for(let x of [-4,-2,2,4])panel(g,glow,x,.007,0,1.74,7).rotation.x=-pi/2
 batch(g);return scene
}
function sky(scene){
 const geo=new T.SphereGeometry(900,40,30)
 const material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{wet:{value:0},glare:{value:1}},vertexShader:
 'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 dir; uniform float wet; uniform float glare;
 float rnd(vec2 p){return fract(sin(dot(p,vec2(27.1,81.7)))*43758.54);}
 float n(vec2 p){vec2 i=floor(p);vec2 f=fract(p); f=f*f*(3.-2.*f);return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+vec2(1,1)),f.x),f.y);}
 void main(){vec3 v=normalize(dir);float h=max(.001,v.y);vec2 p=v.xz/(h+.09)*1.8;
 float c=n(p)*.5+n(p*2.2)*.28+n(p*5.)*.14+n(p*11.)*.08;
 vec3 day=mix(vec3(.92,.93,.91),vec3(.19,.51,.84),pow(h,.42));
 day=mix(day,vec3(.99,.97,.94),smoothstep(.45,.76,c)*.89);
 vec3 rain=mix(vec3(.65,.71,.76),vec3(.23,.30,.39),pow(h,.57))+(.5-c)*.19;
 float sun=max(0.,dot(v,normalize(vec3(-.84,.32,-.4))));
 gl_FragColor=vec4(mix(day,rain,wet)+glare*(1.-wet)*(.3*pow(sun,15.)+.55*pow(sun,700.)),1.0);}`})
 return mesh(scene,geo,material)
}
function track(scene){
 let g=new T.Group();scene.add(g)
 const asphalt=rgb(0xffffff,.07,.87),stone=rgb(0xffffff,.05,.96),field=rgb(0xffffff),off=rgb(0x958369)
 ;[asphalt,stone,field].forEach((m,i)=>{
  m.map=draw(512,512,(c,n)=>{
   noise(c,n,[[87,91,97],[174,139,99],circuit===2?[145,147,83]:[105,135,77]][i],i?86:46)
   if(i==2){for(let j=0;j<2000;j++){c.fillStyle='rgba(64,92,55,.08)';c.fillRect(512*rand(),512*rand(),rand()*48,rand()*44)}}
   else for(let j=0;j<1200;j++){c.fillStyle=i?'rgba(75,49,20,.14)':'rgba(21,24,26,.046)';c.fillRect(rand()*512,rand()*512,rand()*(i?4:3),i?rand()*5:rand()*90)}
  })
  m.map.wrapS=m.map.wrapT=T.RepeatWrapping
 })
 const ground=circuit?new T.PlaneGeometry(2570,2570,228,228):new T.PlaneGeometry(1250,1250,137,137);ground.rotateX(-pi/2)
 const xyz=ground.attributes.position
 for(let i=0;i<xyz.count;i++){const u=xyz.getX(i),v=xyz.getZ(i),x=u+bounds.x,z=v+bounds.z
  const gap=circuit?Math.hypot(Math.max(0,Math.abs(u)-bounds.w*.5),Math.max(0,Math.abs(v)-bounds.h*.5)):Math.hypot(u,v)-182
  const far=clamp((gap-90)/(circuit?296:124)),rise=circuit?186+33*rand()+56*Math.sin(.011*x+.016*z)+27*Math.sin(.032*x+.017*z):17+22*rand()+13*Math.sin(.033*x+.017*z)
  xyz.setXYZ(i,x,height(x,z)-.25+far*far*rise,z)}
 ground.computeVertexNormals();field.map.repeat.setScalar(circuit?164:78);mesh(scene,ground,field)
 const white=rgb(0xf6f7f9),red=rgb(0xdc3b27),steel=rgb(0x929eab,.51),post=rgb(0x434a54),dark=rgb(0x162338),blue=rgb(0x0375e0),black=rgb(0x171b1f),rubber=rgb(0x383c45)
 const highlight=lit(0xfaff18),edges=new T.Group(),guides=new T.Group();scene.add(edges,guides)
 const arrows=['#26ff86','#ffb70c','#ff3a4b'].map((col,i)=>decal(draw(128,256,(c,w,h)=>{
  c.fillStyle=col;c.strokeStyle='#151a1e';c.lineWidth=7
  for(let j=0;j<=i;j++){let y=6+j*76;c.beginPath();c.moveTo(64,y);c.lineTo(120,y+30);c.lineTo(120,y+70);c.lineTo(64,y+40);c.lineTo(8,y+70);c.lineTo(8,y+30);c.closePath();c.fill();c.stroke()}
 }),true))
 const flag=decal(draw(256,128,c=>{for(let i=0;i<8;i++)for(let j=0;j<4;j++){c.fillStyle=(i+j)%2?'white':'#14191f';c.fillRect(i*32,j*32,32,32)}}))
 const sign=[decal(textMap(circuit===2?'KRAŠKI   KROG':circuit?'APEX  /  GP':'APEX  /  RX','#efff40','#122036')),decal(textMap(circuit===2?'SLOVENIJA':circuit?'SPIELBERG':'RALLYCROSS','#fff','#005eca')),decal(textMap('    › › ›     ','#181720','#f4f4f4')),decal(textMap('    ‹ ‹ ‹    ','#181720','#f4f4f4'))]
 function pt(s,d,y=.03){const p=road(s,d);return [p.x,p.y+y,p.z]}
 function strip(gr,m,s,t,l,r,el=l,er=r,y=.03){return quad(gr,m,pt(s,l,y),pt(s,r,y),pt(t,er,y),pt(t,el,y))}
 for(let i=0;i<L;i+=2){
  if(circuit&&i&&i%540===0){batch(g);g=new T.Group();scene.add(g)}
  let j=i+2,v=half(i),w=half(j),is=gravel(i),p=road(i),b=road(j)
  const seg=strip(g,is?stone:asphalt,i,j,-v,v,-w,w)
  seg.geometry.setAttribute('uv',new T.Float32BufferAttribute([0,i/9,1,i/9,1,j/9,0,j/9],2))
  for(let s of [-1,1]){
   const y=v*s,z=w*s
   strip(g,off,i,j,y,y+s*.84,z,z+s*.84,.019)
   strip(g,white,i,j,y,y-s*.129,z,z-s*.129,.052)
   if(Math.abs(p.k)>.005)strip(g,i%4?white:red,i,j,y,y+s*.644,z,z+s*.644,.069)
   if(!is)strip(g,rubber,i,j,s*2.35,s*2.56,s*2.35,s*2.56,.039)
   strip(edges,highlight,i,j,y-s*.29,y+s*.5,z-s*.29,z+s*.5,.087)
   if(i%6===0){
    const t=i+6,x=s*barrier(i),xx=s*barrier(t)
    for(let k=0;k<2;k++)quad(g,k===0?post:steel,pt(i,x,.11+k*.37),pt(t,xx,.11+k*.37),pt(t,xx,.459+k*.37),pt(i,x,.459+k*.37))
    const [px,py,pz]=pt(i,x,.47);box(g,post,px,py,pz,.14,1.12,.15)
    if(i%18===0&&Math.abs(p.k)>.005&&Math.sign(p.k)!=s){
     const u=road(i,x);panel(g,sign[s<0?2:3],u.x,u.y+1.35,u.z,2.88,1.02,-p.h-s*.41)
    }else if(i%24==0&&i!==0){
     quad(g,sign[i%48==0?1:0],pt(i,x,.82),pt(i+6,xx,.82),pt(i+6,xx,1.8),pt(i,x,1.8),s>0)
    }
   }
  }
  if(i%6===0){
   const type=limit(i+35)<limit(i)-4?2:Math.abs(p.k)>.008||limit(i+65)<limit(i)-3?1:0
   strip(guides,arrows[type],i,i+5,line(i)-1.12,line(i)+1.12,line(i+5)-1.12,line(i+5)+1.12,.113)
  }
  if(i<14&&i>0&&i%4==0)for(let s of [-1,1])strip(g,white,L-i,L-i+.14,s*3-1,s*3+1,s*3-1,s*3+1,.061)
 }
 for(let x=-7;x<7;x+=3.5)strip(g,flag,0,1.75,x,x+3.5,x,x+3.5,.062)
 for(const s of [-1,1]){const p=road(0,s*11);box(g,dark,p.x,p.y+3,p.z,.7,6,.76)}
 const gate=road(0);box(g,black,gate.x,gate.y+5.25,gate.z,.9,1.81,22.7)
 for(let k of [-1,1])panel(g,sign[0],gate.x+k*.46,gate.y+5.25,gate.z,22.44,1.72,k*pi/2)
 const animate=buildFans(scene)
 // Distance boards face approaching cars on the outside of each bend.
 const boards=[50,100,150].map(n=>decal(textMap(String(n),'#071222','#ffffff',310,168)))
 for(const [index,c] of corners.entries()){
  const prev=corners[(index+corners.length-1)%corners.length]
  for(let j=0;j<(circuit?3:1);j++){
   const dist=(j+1)*50
   if(wrap(c.a-prev.b)<dist+16)continue
   const s=c.a-dist,p=road(s,-Math.sign(road(c.ap).k)*(half(s)+3))
   box(g,post,p.x,p.y+.6,p.z,.12,1.3,.12)
   panel(g,boards[j],p.x,p.y+1.35,p.z,2.4,1.25,-p.h)
  }
 }
 // Team buildings behind the armco on the inside of the starting line.
 for(let j=0;j<(circuit?14:6);j++){
  const p=road(j*9-32,barrier(0)+11),unit=new T.Group()
  unit.position.set(p.x,p.y,p.z);unit.rotation.y=-p.h-pi/2;scene.add(unit)
  box(unit,white,0,1.02,0,8.96,6.6,10);box(unit,dark,0,2.01,5.02,7.88,3.8,.1)
  box(unit,circuit===2?rgb(0x108872):circuit?red:blue,0,4.27,5.05,9,.54,.11)
  if(circuit){
   box(unit,dark,0,5.67,0,8.99,2.3,9)
   for(let x=-4;x<5;x+=2)box(unit,steel,x,5.63,4.51,.1,2.34,.1)
   box(unit,white,0,7.02,0,9,.4,11.4)
  }
  batch(unit)
 }
 if(circuit===2){
  // Limestone terraces by the quarry, pale stucco houses and red tiled roofs.
  const rock=rgb(0xc3bba4),tile=rgb(0xab452b),wall=rgb(0xf0dcaf),shutter=rgb(0x18534f)
  for(let i=0;i<24;i++){
   const p=road(1445+i*9,-45),r=road(1445+i*9,-57)
   box(g,rock,p.x,p.y+1,p.z,13,6+3*rand(),14).rotation.y=-p.h
   box(g,rock,r.x,r.y+4,r.z,15,12+4*rand(),14).rotation.y=-r.h
  }
  for(let j=0;j<9;j++){
   const p=road(1870+j*17,-41-j%3*8),house=new T.Group()
   scene.add(house);house.position.set(p.x,p.y,p.z);house.rotation.y=-p.h+pi/2
   box(house,wall,0,2.4,0,10,7.2,7)
   for(const s of [-1,1]){
    box(house,tile,0,6.65,1.9*s,11,.34,4.27).rotation.x=.38*s
    for(const x of [-3,0,3])for(const y of [1.4,4.4])box(house,shutter,x,y,3.54*s,1.35,1.75,.12)
   }
   box(house,wall,3.1,7,.2,.77,3,.78)
   batch(house)
  }
 }
 seed=732
 const trees=[],samples=[]
 for(let s=0;s<L;s+=12)samples.push(road(s))
 for(let j=0;j<(circuit?5600:2600);j++){
  const x=bounds.x+(rand()-.5)*(bounds.w+555),z=bounds.z+(rand()-.5)*(bounds.h+493)
  if(samples.some(p=>(p.x-x)**2+(p.z-z)**2<1725)||stands.some(p=>(p.x-x)**2+(p.z-z)**2<746))continue
  if(rand()>(circuit?.67:.56))continue
  if(circuit===2&&samples.slice(118,178).some(p=>(p.x-x)**2+(p.z-z)**2<4800))continue
  trees.push({x,z,y:height(x,z)-.8,h:6+rand()*12})
 }
 const treeM=rgb(0xffffff),groves=new Map()
 for(const tree of trees){
  const key=Math.floor(tree.x/305)+','+Math.floor(tree.z/305)
  if(!groves.has(key))groves.set(key,[])
  groves.get(key).push(tree)
 }
 for(const trees of groves.values())for(let k of [0,1,2]){
  let inst=new T.InstancedMesh(k?(circuit?new T.ConeGeometry(.84,2,7):new T.IcosahedronGeometry(1,0)):new T.CylinderGeometry(.03,.055,.77,5),treeM,trees.length)
  trees.forEach(({x,y,z,h},i)=>{
   const a=k==1?.384:k==2?.299:1
   const mat=new T.Matrix4().makeScale(a*h,k?.367*h:h,a*h).setPosition(x+(k==2&&!circuit?h*.15:0),y+h*(k==0?.282:k==1?.594:.801),z)
   inst.setMatrixAt(i,mat);inst.setColorAt(i,k?new T.Color().setHSL(.214+rand()*.1,.26+rand()*.21,.161+.181*rand()):new T.Color(0x544334))
  });scene.add(inst)
 }
 batch(g);batch(edges);batch(guides)
 return {edges,guides,asphalt,stone,field,animate}
}
// Mesh coordinates are local to the body; update only on impact, repair or rewind.
function deformation(car,damage=0,zone=0){
 const key=damage?damage+':'+zone:0
 if((car.damageKey||0)===key)return
 car.damageKey=key
 const depth=damage?Math.min(.34,.035+damage*.0035):0
 car.body.traverse(o=>{
  if(!o.isMesh||o.parent===car.doors[0]||o.parent===car.doors[1])return
  const p=o.geometry.attributes.position
  const original=o.userData.intact??=p.array.slice()
  for(let i=0;i<p.count;i++){
   const x=original[i*3],y=original[i*3+1],z=original[i*3+2]
   const end=Math.abs(zone)===2,sign=Math.sign(zone)
   const mask=clamp(((end?-z:x)*sign-(end?1.23:.53))/(end?.92:.34))
   const dent=depth*mask*(end?.92-.16*y:.74+.14*Math.sin(z*3))
   p.setXYZ(i,x-(end?0:sign*dent*.49),y+dent*.18,z+(end?sign*dent:0))
  }
  p.needsUpdate=true
  o.geometry.computeVertexNormals()
 })
}
export class Renderer{
 constructor(canvas){
  this.r=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  this.cam=new T.PerspectiveCamera(54,1,.055,1300)
  this.garage=garage()
  const jack=this.jack=new T.Group();this.garage.add(jack);jack.visible=false
  const jackPaint=rgb(0xd72620),rim=rgb(0xc8d1df,.61,.27)
  box(jack,jackPaint,0,.056,0,1.05,.112,.58)
  box(jack,rim,0,.228,0,.28,.34,.28)
  box(jack,jackPaint,0,.396,0,.6,.072,.46)
  batch(jack)
  this.res=1;this.slow=0;this.particles=[]
  this.tmp=new T.Object3D()
 }
 size(c){
  let w=innerWidth,h=innerHeight,ratio=Math.min(1.5,devicePixelRatio,1590/w)*this.res*(c.eco?.73:1)
  if(this.w==w&&this.h==h&&this.scale==ratio)return
  this.w=w;this.h=h;this.scale=ratio
  this.r.setPixelRatio(ratio);this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix()
 }
 build(){
  if(this.id===circuit)return
  this.id=circuit;this.worlds??=[];this.particles=[]
  if(this.worlds[circuit]){Object.assign(this,this.worlds[circuit]);return}
  const scene=this.circuit=new T.Scene()
  this.sun=lights(scene,false)
  scene.fog=new T.FogExp2(0xc5d5e0,.0036)
  this.sky=sky(scene)
  this.track=track(scene)
  this.dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({transparent:true,opacity:.082,depthWrite:false}),74)
  scene.add(this.dust)
  this.enemy=[]
  const {sun,sky:skyDome,track:tr,dust,enemy}=this
  this.worlds[circuit]={circuit:scene,sun,sky:skyDome,track:tr,dust,enemy}
 }
 setPlayer(c){
  const vehicle=getVehicle(c.car),color=normalizeColor(c.color,vehicle.visual.defaultColor)
  const k=[vehicle.id,c.name,color,c.num].join()
  if(k===this.key)return
  if(this.player){
   this.player.g.removeFromParent()
   disposeCar(this.player)
  }
  this.key=k;this.player=buildCar(this.garage,{...c,car:vehicle.id,color})
 }
 menu(c,settings,tm){
  this.size(c);this.setPlayer(c)
  let car=this.player,cam=this.cam
  if(car.g.parent!==this.garage)this.garage.add(car.g)
  deformation(car,settings.damage,settings.impactZone);car.g.visible=true;car.g.rotation.set(0,0,0);car.g.position.set(0,0,0);car.halo.visible=false
  const servicing=!!settings.service
  const lift=servicing?clamp(Math.min(settings.duration-settings.service,settings.service)*1.6):0
  this.jack.visible=servicing&&lift>.01
  this.jack.scale.y=.35+.65*lift
  car.g.position.y=.29*lift
  const wide=cam.aspect>1.3,span=wide?1:1.26,camCfg=getVehicle(c.car).camera
  let a=.87+(c.still?0:Math.sin(tm*.16)*.36)
  if(settings.demo)a=settings.view===2?2.85:settings.view===1?camCfg.garageEngineAngle:1.24
  if(servicing)a=(settings.side||1)*2.12
  const spanAtCar=camCfg.garageSpan*span*Math.max(1,1.74/cam.aspect),rad=6.84
  cam.fov=360/pi*Math.atan(Math.tan(pi/10)*spanAtCar/rad)
  cam.position.set(Math.sin(a)*rad,1.85+Math.cos(a)*.12+(settings.demo&&settings.view===1?camCfg.garageEngineHeightOffset:0),-Math.cos(a)*rad)
  cam.lookAt(0,.66,0);cam.setViewOffset(this.w,this.h,servicing?0:-this.w*(wide?.205:.215),0,this.w,this.h)
  car.doors.forEach((o,j)=>o.rotation.y=(settings.open?1:0)*(j?1:-1)*1.01)
  car.body.rotation.set(0,0,0);car.wheels.forEach(w=>{w.rotation.set(0,0,0);w.scale.setScalar(1)})
  const wheel=car.wheels[settings.side<0?1:3]
  const x=wheel.position.x
  if(servicing&&settings.side&&!c.still){
   const release=clamp(Math.min(2.4-settings.service,settings.service-.8)*2.2)
   wheel.position.x+=settings.side*release*.77
   wheel.rotation.x=release*.86
  }
  car.red.color.setHex(0xf41925);this.r.render(this.garage,cam)
  wheel.position.x=x
 }
 race(c,game,tm,dt){
  this.size(c);this.setPlayer(c)
  if(game.p.service){
   this.menu(c,{demo:true,view:2,open:false,service:game.p.service,duration:game.practice||game.school?4:8,side:game.p.puncture,damage:game.p.service>1?game.p.damage:0,impactZone:game.p.impactZone},tm)
   return
  }
  this.build()
  const {p,ai,rain}=game,cam=this.cam,tr=this.track,car=this.player
  if(car.g.parent!==this.circuit)this.circuit.add(car.g)
  cam.clearViewOffset()
  this.sky.material.uniforms.wet.value=rain
  this.sky.material.uniforms.glare.value=c.glare?1:0
  this.circuit.fog.density=(circuit?.00234:.0034)+.0027*rain+.0017*c.dim
  this.circuit.fog.color.setHex(0xc4d8e6).lerp(new T.Color(0x728294),rain)
  this.sun.intensity=(1-.74*rain)*(c.dim?1.2:2.28)
  tr.field.color.setScalar(c.dim?.36:1)
  tr.asphalt.roughness=.91-rain*.645;tr.asphalt.color.setScalar(1-.48*rain)
  tr.stone.color.setScalar(1-.49*rain);tr.edges.visible=c.edges;tr.guides.visible=c.line
  tr.edges.children[0].material.color.set(c.edgeColor)
  const facing=road(p.s,p.d),reverse=p.rev,inside=c.cam===1
  tr.animate(tm,facing,c)
  const a=facing.h+p.yaw+(reverse?pi:0)
  const d=inside?.31:c.cam===2?-10:-6.15,ht=inside?getVehicle(c.car).camera.cockpitHeight:c.cam===2?4.85:2.25
  const shake=c.shake?(p.tyres[0]&&Math.abs(p.v)>2?.017*Math.sin(tm*64):0)+p.impact*.14*Math.cos(tm*49):0
  const fx=Math.sin(a),fz=-Math.cos(a)
  cam.fov=c.fov+clamp(Math.abs(p.v)/54)*4;cam.updateProjectionMatrix()
  let x=facing.x+fx*d,z=facing.z+fz*d
  cam.position.set(x,height(x,z)+ht+shake,z)
  const ty=inside?.78:c.cam===2?1.33:.83
  cam.lookAt(facing.x+fx*9,height(facing.x+fx*9,facing.z+fz*9)+ty+shake,facing.z+fz*9)
  cam.rotateZ(c.shake?p.lat*.0018:0)
  this.sky.position.copy(cam.position)
  const pose=(a,b)=>{
   a.g.visible=!!b&&!b.service&&!b.done&&!b.time
   if(!a.g.visible)return
   deformation(a,b.damage,b.impactZone)
   const r=road(b.s,b.d)
   a.g.position.set(r.x,r.y+.061-(b.puncture?.031:0),r.z)
   a.g.rotation.set(r.grade,-r.h-b.yaw-b.drift*.52,0,'YXZ')
   a.wheels.forEach((o,j)=>o.rotation.set(-b.wind,j%2==0?-b.wheel*.4:0,0,'YXZ'))
   a.wheels.forEach((wheel,j)=>{
    const flat=b.puncture&&Math.sign(j-1.5)===b.puncture&&j%2===0
    wheel.scale.y=wheel.scale.z=flat?.81:1
   })
   a.red.color.setHex(b.brake>.15?0xff8069:0xcf0620)
   a.body.rotation.x=-b.acc*.0036;a.body.rotation.z=b.lat*.006-(b.puncture||0)*.05
   a.doors.forEach(o=>o.rotation.y=0)
   a.halo.visible=!!c.outline&&a!==car
  }
  pose(car,p);car.g.visible=!inside
  const world=this.worlds[circuit]
  if(game.duel){
   this.enemy.forEach(e=>{e.g.visible=false})
   const opp=ai[0],oppVehicle=getVehicle(opp?.car),oppColor=normalizeColor(opp?.color,oppVehicle.visual.defaultColor)
   const gKey=oppVehicle.id+':'+oppColor
   if(world.guestKey!==gKey){
    if(world.guest){
     world.guest.g.removeFromParent()
     disposeCar(world.guest)
    }
    world.guestKey=gKey
    world.guest=buildCar(this.circuit,{name:'RX',num:58,car:oppVehicle.id,color:oppColor},true)
   }
   pose(world.guest,opp)
  }else{
   if(world.guest)world.guest.g.visible=false
   // Each circuit owns its meshes. Replace stale models when the grid changes.
   while(this.enemy.length>ai.length){
    const old=this.enemy.pop()
    old.g.removeFromParent();disposeCar(old)
   }
   ai.forEach((bot,i)=>{
    const {name,num,color}=bot.driver
    const key=bot.car+':'+num+':'+color
    let e=this.enemy[i]
    if(e?.gridKey!==key){
     if(e){e.g.removeFromParent();disposeCar(e)}
     e=this.enemy[i]=buildCar(this.circuit,{car:bot.car,name,num,color},true)
     e.gridKey=key
    }
    pose(e,bot)
   })
  }
  const dust=this.dust
  if(!game.go)this.particles.length=0
  if(dt>0&&Math.abs(p.v)>6&&(p.tyres[0]||rain>.3||p.slip>.39)&&rand()<(c.less?.16:.86)){
   const v=road(p.s-Math.sign(p.v)*1.6,p.d+(rand()>.5?1:-1)*.96)
   this.particles.unshift({...v,age:0});this.particles.length=Math.min(74,this.particles.length)
  }
  if(dt>0&&!c.less)for(const b of ai){
   if(b.done||b.service||b.ghost||Math.abs(wrap(b.s-p.s+L/2)-L/2)>130)continue
   const spark=game.time<b.sparkUntil
   if(!spark&&(b.v<7||(!b.tyres[0]&&!b.tyres[1]&&b.skid<.57&&rain<.4)||rand()>.42))continue
   const pt=road(b.s-1.75,b.d+(spark?Math.sign(b.d)*.9:(rand()-.5)*1.75))
   this.particles.unshift({...pt,age:0,spark,dirt:b.tyres.includes(2)||b.tyres.includes(1)})
   this.particles.length=Math.min(74,this.particles.length)
  }
  this.particles=this.particles.filter(pt=>(pt.age+=dt)<(pt.spark?.34:1.02))
  dust.count=this.particles.length;dust.material.color.setHex(0xffffff)
  this.particles.forEach((v,i)=>{
   this.tmp.position.set(v.x,v.y+.18+v.age*.62,v.z);this.tmp.scale.setScalar((.103+Math.sin(v.age*3.02)*.51)*(p.rev?.56:1));this.tmp.updateMatrix()
   if(v.spark){this.tmp.scale.set(.034,.033,.25);this.tmp.updateMatrix()}
   this.particleColor??=new T.Color()
   this.particleColor.setHex(v.spark?0xffad27:rain>.3?0xdde8fa:(v.dirt??p.tyres[0])?0xcba376:0xf5f8ff)
   dust.setColorAt(i,this.particleColor)
   dust.setMatrixAt(i,this.tmp.matrix)
  });if(dust.instanceColor)dust.instanceColor.needsUpdate=true;dust.frustumCulled=false;dust.instanceMatrix.needsUpdate=true
  this.r.render(this.circuit,cam)
 }
}
