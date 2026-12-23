import * as T from './three.module.min.js'
import {palettes, paints, defaultVehicleId, getVehicle, normalizeColor} from './vehicles.mjs'
export {palettes, paints}
export const rgb=(c,metal=.12,rough=.65)=>new T.MeshStandardMaterial({color:c,metalness:metal,roughness:rough,side:T.DoubleSide})
export const lit=c=>new T.MeshBasicMaterial({color:c,side:T.DoubleSide})
export function draw(w,h,fn){
 const a=document.createElement('canvas');a.width=w;a.height=h;fn(a.getContext('2d'),w,h)
 const t=new T.CanvasTexture(a);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
export function decal(map,light=false){let m=light?lit(0xffffff):rgb(0xffffff,.1,.4);m.map=map;m.transparent=true;m.alphaTest=.07;return m}
export function mesh(g,geo,mat,x=0,y=0,z=0){
 const m=new T.Mesh(geo,mat);g.add(m);m.position.set(x,y,z);return m
}
const cube=new T.BoxGeometry(1,1,1),plane=new T.PlaneGeometry(1,1)
cube.userData.shared=true;plane.userData.shared=true
export function box(g,m,x,y,z,w,h,d){
 const b=mesh(g,cube,m,x,y,z);b.scale.set(w,h,d);return b
}
export function panel(g,m,x,y,z,w,h,ang=0){const p=mesh(g,plane,m,x,y,z);p.scale.set(w,h,1);p.rotation.y=ang;return p}
export function quad(g,m,a,b,c,d,flip=false){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(flip?[1,0,0,0,0,1,1,1]:[0,0,1,0,1,1,0,1],2))
 geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();return mesh(g,geo,m)
}
export function batch(g){
 const bins=new Map(),keep=[]
 for(const o of g.children){
  if(!o.isMesh||o.userData.keep){keep.push(o);continue}
  let group=bins.get(o.material);if(!group){group={p:[],n:[],uv:[]};bins.set(o.material,group)}
  o.updateMatrix()
  // Most of the circuit is made of world-space quads. Expand their indices
  // straight into the shared draw buffers and skip per-face geometry copies.
  const source=o.geometry,index=source.index?.array
  const geom=o.matrix.equals(identity)?source:source.clone().applyMatrix4(o.matrix)
  const {position,normal,uv}=geom.attributes,p=position.array,n=normal?.array,u=uv?.array
  const count=index?.length??position.count
  for(let j=0;j<count;j++){
   const k=index?index[j]:j,a=k*3,b=k*2
   group.p.push(p[a],p[a+1],p[a+2])
   if(n)group.n.push(n[a],n[a+1],n[a+2]);else group.n.push(0,1,0)
   if(u)group.uv.push(u[b],u[b+1]);else group.uv.push(0,0)
  }
  if(geom!==source)geom.dispose()
 }
 g.clear()
 for(const o of keep)g.add(o)
 for(const [m,b] of bins){
  const geom=new T.BufferGeometry()
  for(let [k,a,n] of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2]])geom.setAttribute(k,new T.Float32BufferAttribute(a,n))
  mesh(g,geom,m)
 }
}
const identity=new T.Matrix4()
function plate(num,c1,c2){
 return draw(1024,450,(c,w,h)=>{
 c.fillStyle=c1;c.beginPath();c.moveTo(0,h);c.lineTo(w,8);c.lineTo(w,120);c.lineTo(460,h);c.fill()
 c.fillStyle=c2;c.beginPath();c.moveTo(320,h);c.lineTo(w,118);c.lineTo(w,157);c.lineTo(450,h);c.fill()
 c.fillStyle='#0b1019';c.fillRect(228,24,355,315);c.fillStyle=c2;c.fillRect(228,24,355,63)
 c.fillStyle='#101421';c.textAlign='center';c.font='900 48px Arial';c.fillText('R A L L Y   X',404,75)
 c.fillStyle='#fff';c.font='italic 1000 248px Arial';c.fillText(num,393,296,331)
 c.textAlign='left';c.font='italic 900 61px Arial';c.fillText('APEX  /  RX',45,424)
 })
}
function nameTag(name){
 return draw(640,128,(c,w,h)=>{
 ;['white','#1956ea','#ff354b'].forEach((v,i)=>{c.fillStyle=v;c.fillRect(7,22+i*28,132,28)})
 c.fillStyle='white';c.font='italic 900 85px Arial';c.fillText(name.toUpperCase(),164,95,450)
 })
}
export function textMap(s,ink='#fff',bg='#121929',w=1024,h=128){
 return draw(w,h,(c,w,h)=>{if(bg){c.fillStyle=bg;c.fillRect(0,0,w,h)}c.fillStyle=ink;c.font='italic 900 '+Math.round(h*.79)+'px Arial';c.textAlign='center';c.fillText(s,w/2,h*.785,w*.91)})
}
export function buildCar(scene,{color=0,num='23',name='Miha',car=defaultVehicleId}={},simple=false){
 const vehicle=getVehicle(car)
 const col=normalizeColor(color,vehicle.visual.defaultColor)
 if(shells[vehicle.model.builder])return sportModel(scene,vehicle,col,num,name,simple)
 if(vehicle.model.builder==='impreza-sedan')return impreza(scene,col,num,name,simple,vehicle)
 if(vehicle.model.builder==='italia-coupe')return italia(scene,col,num,name,simple,vehicle)
 const g=new T.Group();scene.add(g)
 const [base,a,b]=palettes[col],paint=rgb(vehicle.model.paletteOverrides?.[col]??base,.55,.235),blue=rgb(a,.33,.23),acid=rgb(b,.18,.27),dark=rgb(0x0c1018,.36,.33),glass=rgb(0x091626,.51,.115),black=rgb(0x08090d,.02,.78),metal=rgb(0x566579,.74,.27),silver=rgb(0xb9c7d7,.78,.27)
 const led=lit(0xe4f8ff),red=lit(0xe80b24),tail=rgb(0x550615,.3,.2)
 const label=decal(plate(num,a,b)),tag=decal(nameTag(name)),banner=decal(textMap('A P E X   /   R X','#0a101d',b))
 const rim=rgb(vehicle.model.rimColor??0x364052,.71,.22)
 const baseGroup=new T.Group();g.add(baseGroup)
 const body=new T.Group();baseGroup.add(body)
 // Bodywork loft, from splitter to diffuser. Wheel flare cutouts in lower side panels.
 const slices=[[-1.987,.71,.2,.61],[-1.88,.84,.18,.738],[-1.58,.89,.16,.805],[-1.25,.913,.15,.844],[-.99,.89,.15,.853],[-.82,.85,.153,.875],[-.35,.845,.15,.879],[.55,.852,.15,.915],[.87,.89,.15,.921],[1.27,.915,.15,.945],[1.62,.893,.15,.935],[1.84,.85,.178,.90],[1.97,.755,.22,.85]]
 const ring=([z,w,y,top])=>[[-w*.94,y,z],[-w,top-.157,z],[-w*.94,top-.062,z],[-w*.78,top-.009,z],[0,top+.018,z],[w*.78,top-.009,z],[w*.94,top-.062,z],[w,top-.157,z],[w*.94,y,z]]
 for(let i=1;i<slices.length;i++){
  const p=ring(slices[i-1]),q=ring(slices[i])
  for(let k=0;k<8;k++)quad(body,paint,p[k],p[k+1],q[k+1],q[k])
  for(const side of [-1,1]){
   const stripe=(s,x)=>[side*s[1]*x,s[3]+.025-.036*x,s[0]]
   if(i<6){
    quad(body,blue,stripe(slices[i-1],.21),stripe(slices[i-1],.52),stripe(slices[i],.52),stripe(slices[i],.21))
    quad(body,acid,stripe(slices[i-1],.56),stripe(slices[i-1],.61),stripe(slices[i],.61),stripe(slices[i],.56))
   }
  }
 }
 for(const i of [0,slices.length-1]){
  const p=ring(slices[i])
  for(let k=0;k<4;k++)quad(body,paint,p[k],p[k+1],p[7-k],p[8-k])
 }
 box(body,black,0,.187,0,1.63,.13,3.8)
 // Sloped glass and roof
 const top=vehicle.model.roofHeight??1.381
 quad(body,glass,[-.794,.853,-.903],[.794,.853,-.903],[.625,top-.036,-.236],[-.625,top-.036,-.236])
 quad(body,banner,[-.66,top-.121,-.365],[.66,top-.121,-.365],[.623,top-.035,-.24],[-.623,top-.035,-.24],true)
 box(body,paint,0,top-.02,.47,1.29,.061,1.43)
 box(body,blue,0,top+.013,.46,.39,.01,1.41)
 box(body,black,0,top+.051,.18,.44,.075,.32)
 box(body,blue,0,top+.091,.18,.48,.025,.365)
 quad(body,glass,[-.72,.92,1.838],[.72,.92,1.838],[.615,top-.04,1.17],[-.615,top-.04,1.17])
 const doors=[]
 for(const s of [-1,1]){
  const side=(w,y,z)=>[w*s,y,z],x0=side(.798,.833,-.93),x1=side(.642,top-.038,-.225),x2=side(.65,top-.035,1.162),x3=side(.793,.899,1.74)
  quad(body,glass,x0,x3,x2,x1)
  quad(body,paint,side(.86,.81,-.98),side(.801,.851,-.86),side(.655,top-.034,-.185),side(.63,top,-.263))
  quad(body,paint,side(.822,.892,1.25),side(.83,.845,1.9),side(.636,top-.022,1.2),side(.638,top-.02,.986))
  quad(body,paint,side(.637,top-.007,-.254),side(.65,top-.003,1.185),side(.687,top-.061,1.21),side(.68,top-.064,-.288))
  quad(body,dark,side(.82,.842,.376),side(.824,.84,.493),side(.667,top-.059,.504),side(.663,top-.058,.399))
  quad(body,tag,side(.79,.947,.51),side(.79,.968,1.184),side(.75,1.09,1.134),side(.75,1.087,.51),s===1)
  quad(body,blue,side(.883,.435,.71),side(.932,.725,1.26),side(.88,.9,1.74),side(.884,.69,.79))
  box(body,dark,s*.89,.165,0,.12,.114,1.87)
  box(body,acid,s*.956,.176,0,.021,.039,1.88)
  let door=new T.Group();baseGroup.add(door);doors.push(door);door.position.set(s*.86,0,-.8)
  const dp=(x,y,z)=>[s*x,y,z]
  quad(door,paint,dp(.02,.24,0),dp(.03,.24,1.586),dp(.023,.87,1.59),dp(.006,.818,0))
  quad(door,label,dp(.035,.23,0),dp(.04,.23,1.58),dp(.04,.86,1.58),dp(.03,.819,0),s===1)
  box(door,metal,s*.039,.762,1.345,.035,.038,.184)
  box(door,dark,s*.047,.94,.13,.195,.054,.084)
  box(door,blue,s*.16,.979,.104,.175,.094,.164)
  box(door,glass,s*.166,.977,.193,.14,.065,.016)
  if(!simple)quad(door,glass,dp(-.034,.837,0),dp(-.044,.86,1.19),dp(-.18,top-.081,1.19),dp(-.178,top-.081,.6))
  batch(door)
  // rear lights and side turn lights
  box(body,tail,s*.604,.732,1.961,.39,.193,.052)
  for(let j=0;j<3;j++){const v=box(body,red,s*(.504+j*.098),.749,1.997,.035,.13,.022);v.rotation.z=-s*.32}
  box(body,red,s*.605,.828,1.996,.37,.017,.025)
  box(body,tail,s*.82,.753,1.833,.089,.139,.24)
  box(body,red,s*.858,.786,1.858,.028,.036,.201)
  box(body,dark,s*.602,.593,-1.964,.37,.144,.071)
  box(body,led,s*.597,.632,-2.006,.36,.027,.02).rotation.z=s*.072
  box(body,led,s*.749,.572,-2,.052,.13,.035).rotation.z=-s*.22
  box(body,black,s*.649,.342,-1.988,.213,.21,.05)
  for(let i=0;i<3;i++)box(body,blue,s*.655,.263+.063*i,-2.018,.198,.018,.025)
  for(let i=0;i<4;i++){const m=box(body,black,s*.408,.81+.01*i,-1.474+.065*i,.24,.027,.043);m.rotation.x=-.14}
  box(body,blue,s*.723,.432,1.964,.17,.052,.041)
  box(body,dark,s*.583,1.192,1.725,.055,.418,.145).rotation.x=.31
  box(body,acid,s*.934,1.376,1.767,.025,.212,.445).rotation.x=-.14
 }
 box(body,black,0,.45,-2,.91,.346,.041)
 for(let i=0;i<7;i++)box(body,metal,0,.31+.045*i,-2.025,.903-.018*i,.012,.013)
 box(body,dark,0,.694,-1.944,.78,.101,.038)
 box(body,black,0,.146,-1.858,1.818,.079,.428)
 box(body,acid,0,.158,-2.075,1.789,.022,.021)
 box(body,black,0,.281,1.938,1.696,.206,.203)
 for(let i=-5;i<=5;i++)box(body,metal,i*.116,.215,2.025,.027,.154,.172)
 box(body,blue,0,.465,1.982,1.486,.046,.026)
 panel(body,decal(textMap('APEX   '+num,'#eaff20','#030811',512,144)),0,.585,2.004,.532,.155)
 for(const x of [-.693,.693]){
  const m=mesh(body,new T.CylinderGeometry(.085,.085,.19,16),metal,x,.29,2.023);m.rotation.x=Math.PI/2
  mesh(body,new T.CircleGeometry(.069,18),black,x,.29,2.121)
 }
 box(body,dark,0,1.401,1.747,1.85,.069,.378).rotation.x=-.19
 box(body,blue,0,1.444,1.931,1.871,.052,.046)
 box(body,red,0,1.326,1.249,.565,.025,.022)
 // The two RX derivatives keep their shared chassis but have distinct aero kits.
 if(vehicle.model.aero==='rally'){
  for(const x of [-.32,-.108,.108,.32]){
   mesh(body,new T.CylinderGeometry(.098,.098,.097,16),dark,x,.695,-2.047).rotation.x=Math.PI/2
   mesh(body,new T.CircleGeometry(.079,16),led,x,.695,-2.101).rotation.y=Math.PI
  }
  for(const s of [-1,1])box(body,metal,s*.56,top+.035,.51,.035,.057,1.22)
 }else if(vehicle.model.aero==='sprint'){
  for(const s of [-1,1]){
   box(body,acid,s*.818,.25,-2.005,.27,.028,.33).rotation.x=.17
   for(let j=0;j<3;j++)box(body,dark,s*.585,.85,-1.23+j*.096,.28,.036,.056)
   box(body,blue,s*.93,.25,.725,.123,.23,.42).rotation.x=.34
  }
  box(body,dark,0,1.54,1.84,1.91,.039,.19).rotation.x=-.24
 }
 const wheels=[]
 for(const x of [-1,1])for(const z of [-1.245,1.24]){
  const w=new T.Group();g.add(w);wheels.push(w);w.position.set(.888*x,.334,z)
  const disk=(r,width,offset,m)=>{let a=mesh(w,new T.CylinderGeometry(r,r,width,simple?16:32),m,x*offset,0,0);a.rotation.z=Math.PI/2;return a}
  disk(.331,.248,0,black);disk(.254,.019,.128,metal);disk(.223,.024,.138,dark);disk(.165,.028,.143,metal);disk(.062,.041,.161,silver)
  if(!simple){
   for(let j=0;j<12;j++){let t=j*Math.PI/6;box(w,rim,x*.169,.14*Math.cos(t),.14*Math.sin(t),.029,.184,.023).rotation.x=t+.23}
   for(let j=0;j<5;j++){let t=j*2*Math.PI/5;box(w,black,x*.184,.04*Math.cos(t),.04*Math.sin(t),.012,.015,.015)}
   const ring=mesh(w,new T.TorusGeometry(.238,.007,6,36),acid,.15*x,0,0);ring.rotation.y=Math.PI/2
  }
  for(let j=0;j<15;j++){
   const t1=(j/15*1.13-.065)*Math.PI,t2=((j+1)/15*1.13-.065)*Math.PI
   const pt=(t,r,d)=>[x*d,.334+Math.sin(t)*r,z+Math.cos(t)*r]
   quad(body,black,pt(t1,.34,1.033),pt(t2,.34,1.033),pt(t2,.39,1.034),pt(t1,.39,1.034))
   quad(body,j<4||j>11?blue:paint,pt(t1,.387,1.031),pt(t2,.387,1.031),pt(t2,.444,.84),pt(t1,.444,.84))
  }
  box(body,black,x*.9,.228,z+.373,.24,.322,.03)
  batch(w)
 }
 batch(body)
 const shadow=decal(draw(128,256,(c,w,h)=>{c.filter='blur(8px)';c.fillStyle='rgba(0,0,0,.96)';c.fillRect(11,14,106,228)}),true)
 shadow.alphaTest=.008;shadow.depthWrite=false
 panel(g,shadow,0,.032,0,2.78,5.25).rotation.x=-Math.PI/2
 const outline=lit(0xffff00);outline.wireframe=true
 const halo=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(2.16,1.53,4.35)),new T.LineBasicMaterial({color:0xffff00}));g.add(halo);halo.position.y=.79;halo.visible=false
 return {g,body:baseGroup,red,doors,wheels,halo}
}


// 2005 Impreza. Sections describe the sill, shoulder and hood in metres.
function impreza(scene,color,num,name,simple,vehicle){
 const g=new T.Group(),body=new T.Group(),doors=[],wheels=[]
 scene.add(g);g.add(body)
 const paint=rgb(vehicle.model.paletteOverrides?.[color]??palettes[color][0],.46,.21),glass=rgb(0x0b172a,.5,.122)
 const dark=rgb(0x10131c,.16,.54),rubber=rgb(0x111215,.01,.88),gold=rgb(0xe4ab48,.63,.24)
 const red=lit(0xe11125),silver=rgb(0xc0c9d2,.73,.27),lamp=lit(0xfff8de),amber=lit(0xff9811)
 const sideDecal=decal(plate(num,'#18356c','#ffc95a')),tag=decal(nameTag(name))
 const rows=[[-2.205,.68,.64],[-2.128,.801,.74],[-1.85,.851,.806],[-1.27,.863,.84],[-.91,.826,.85],[-.61,.829,.85],[.16,.842,.862],[.88,.848,.889],[1.27,.859,.932],[1.78,.837,.95],[2.12,.789,.92],[2.21,.69,.818]]
 const section=([z,w,h])=>[[-w*.92,.17,z],[-w,h-.127,z],[-w*.956,h-.043,z],[-w*.76,h,z],[0,h+.016,z],[w*.76,h,z],[w*.956,h-.043,z],[w,h-.127,z],[w*.92,.17,z]]
 for(let j=1;j<rows.length;j++){
  const a=section(rows[j-1]),b=section(rows[j])
  for(let k=0;k<8;k++)quad(body,paint,a[k],b[k],b[k+1],a[k+1])
 }
 for(const i of [0,rows.length-1]){
  const a=section(rows[i])
  for(let k=0;k<4;k++)quad(body,paint,a[k],a[k+1],a[7-k],a[8-k])
 }
 box(body,rubber,0,.172,0,1.53,.1,4.14)
 // Scoop, mesh radiator opening, lower air dam and front splitter.
 quad(body,paint,[-.294,.94,-1.558],[.294,.94,-1.558],[.236,.865,-.946],[-.236,.865,-.946])
 box(body,dark,0,.894,-1.56,.547,.077,.022)
 box(body,paint,0,.941,-1.56,.6,.018,.052)
 box(body,dark,0,.412,-2.208,.901,.226,.025)
 for(let j=0;j<6;j++)box(body,silver,0,.325+.033*j,-2.224,.85,.009,.009)
 box(body,dark,0,.644,-2.195,.657,.142,.054)
 box(body,paint,0,.657,-2.224,.134,.061,.019)
 box(body,dark,0,.17,-2.095,1.64,.065,.258)
 // The cabin tapers from the shoulders to the two curved roof rails.
 quad(body,glass,[-.769,.844,-.96],[.769,.844,-.96],[.62,1.375,-.24],[-.62,1.375,-.24])
 quad(body,glass,[-.743,.923,1.596],[.743,.923,1.596],[.613,1.379,.91],[-.613,1.379,.91])
 const roof=[[-.264,1.372],[-.094,1.419],[.5,1.43],[.823,1.411],[.933,1.374]]
 for(let j=1;j<roof.length;j++){
  const [z,y]=roof[j-1],[v,h]=roof[j]
  quad(body,paint,[-.635,y,z],[.635,y,z],[.635,h,v],[-.635,h,v])
 }
 for(const s of [-1,1]){
  const pt=(x,y,z)=>[x*s,y,z]
  quad(body,paint,pt(.293,.94,-1.56),pt(.235,.864,-.945),pt(.29,.836,-.949),pt(.333,.835,-1.56))
  const head=(x,y,z)=>pt(x,y,z)
  quad(body,dark,head(.31,.556,-2.224),head(.819,.578,-2.121),head(.78,.771,-2.123),head(.342,.721,-2.222))
  for(let j=0;j<2;j++){
   const o=mesh(body,new T.SphereGeometry(1,16,10),j?silver:lamp,s*(.467+j*.165),.646,-2.203+j*.036)
   o.scale.set(.095,.064,.036)
  }
  box(body,amber,s*.748,.661,-2.148,.043,.09,.028)
  box(body,paint,s*.636,.38,-2.162,.342,.26,.1).rotation.y=-s*.19
  box(body,dark,s*.636,.331,-2.223,.235,.047,.015)
  // Windshield surround, window frames, rear doors and side skirts.
  quad(body,paint,pt(.823,.82,-1),pt(.732,.842,-.982),pt(.584,1.392,-.25),pt(.661,1.363,-.208))
  quad(body,paint,pt(.819,.861,1.022),pt(.79,.895,1.686),pt(.609,1.38,.925),pt(.634,1.385,.728))
  quad(body,glass,pt(.806,.843,.167),pt(.81,.872,1.16),pt(.628,1.358,.778),pt(.635,1.376,.168))
  quad(body,dark,pt(.813,.844,.104),pt(.813,.851,.221),pt(.645,1.394,.23),pt(.645,1.394,.104))
  for(let j=1;j<roof.length;j++){
   const [z,y]=roof[j-1],[v,h]=roof[j]
   quad(body,paint,pt(.629,y,z),pt(.629,h,v),pt(.664,h-.06,v),pt(.664,y-.06,z))
  }
  box(body,paint,.836*s,.211,0,.084,.121,1.847)
  box(body,dark,.845*s,.535,.149,.023,.541,.01)
  box(body,paint,.857*s,.772,.855,.033,.039,.159)
  quad(body,tag,pt(.794,.949,.291),pt(.794,.972,.978),pt(.749,1.102,.923),pt(.749,1.087,.291),s>0)
  const door=new T.Group();doors.push(door);body.add(door);door.position.set(s*.824,0,-.832)
  quad(door,paint,pt(.023,.268,0),pt(.033,.268,.972),pt(.015,.844,.972),pt(-.012,.824,0))
  quad(door,sideDecal,pt(.034,.284,.037),pt(.044,.284,.952),pt(.029,.78,.952),pt(.014,.773,.037),s>0)
  quad(door,glass,pt(-.008,.819,-.088),pt(-.016,.841,.979),pt(-.179,1.374,.976),pt(-.177,1.329,.616))
  box(door,paint,s*.038,.784,.814,.037,.036,.149)
  box(door,dark,s*.067,.901,.133,.16,.043,.058)
  box(door,paint,s*.148,.953,.133,.186,.101,.122)
  box(door,glass,s*.148,.956,.198,.155,.076,.01)
  batch(door)
  // High, body-colour two-post wing, inset lamps and wraparound indicators.
  box(body,paint,s*.647,1.115,1.947,.064,.423,.271).rotation.x=.12
  box(body,paint,s*.648,1.285,1.972,.061,.084,.326)
  box(body,dark,s*.601,.731,2.185,.376,.204,.069)
  box(body,red,s*.61,.764,2.225,.353,.096,.018)
  box(body,silver,s*.607,.681,2.224,.328,.04,.019)
  box(body,red,s*.787,.756,2.093,.036,.092,.218)
  box(body,red,s*.65,.328,2.195,.14,.026,.037)
 }
 box(body,paint,0,1.304,1.972,1.375,.054,.308).rotation.x=-.09
 box(body,paint,0,.964,1.961,1.335,.051,.294)
 box(body,red,0,1.29,2.128,.455,.021,.012)
 panel(body,decal(textMap('STi   /   '+num,'#132142','#eff3f9',512,160)),0,.556,2.219,.446,.14)
 panel(body,decal(textMap('S U B A R U','#f0f3ff','#091931',512,96)),0,.782,2.22,.517,.08)
 mesh(body,new T.CylinderGeometry(.076,.076,.21,24),silver,-.549,.226,2.171).rotation.x=Math.PI/2
 mesh(body,new T.CircleGeometry(.063,24),dark,-.549,.226,2.28)
 for(const s of [-1,1])for(const z of [-1.27,1.27]){
  const w=new T.Group();g.add(w);wheels.push(w);w.position.set(.751*s,.319,z)
  const disk=(r,d,x,m)=>{mesh(w,new T.CylinderGeometry(r,r,d,simple?18:32),m,x*s,0,0).rotation.z=Math.PI/2}
  disk(.317,.223,0,rubber);disk(.222,.022,.109,gold);disk(.195,.019,.119,dark);disk(.154,.01,.131,silver);disk(.058,.034,.145,gold)
  for(let j=0;j<10;j++){
   const t=Math.PI*j/5
   box(w,gold,.143*s,.131*Math.cos(t),.131*Math.sin(t),.028,.168,.026).rotation.x=t+.087
  }
  for(let j=0;j<22;j++){
   const pt=(j,r,x)=>[s*x,.319+Math.sin(j*Math.PI/22)*r,z+Math.cos(j*Math.PI/22)*r]
   quad(body,rubber,pt(j,.319,.872),pt(j+1,.319,.872),pt(j+1,.344,.875),pt(j,.344,.875))
   quad(body,paint,pt(j,.344,.875),pt(j+1,.344,.875),pt(j+1,.405,.847),pt(j,.405,.847))
  }
  batch(w)
 }
 batch(body)
 const shadow=decal(draw(128,256,c=>{c.filter='blur(8px)';c.fillStyle='rgba(0,0,0,.95)';c.fillRect(10,14,108,228)}),true)
 shadow.alphaTest=.008;shadow.depthWrite=false
 panel(g,shadow,0,.032,0,2.48,5.43).rotation.x=-Math.PI/2
 const halo=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.95,1.52,4.59)),new T.LineBasicMaterial({color:0xffff00}));g.add(halo);halo.position.y=.76;halo.visible=false
 return {g,body,red,doors,wheels,halo}
}

// Custom bodywork. Coordinates in metres, origin midway between the two axles.
function italia(scene,color,num,name,simple,vehicle){
 const g=new T.Group(),body=new T.Group(),wheels=[],doors=[]
 g.add(body);scene.add(g)
 const pi=Math.PI,paint=rgb(vehicle.model.paletteOverrides?.[color]??palettes[color][0],.37,.205)
 const black=rgb(0x080c11,.15,.43),rubber=rgb(0x141519,.03,.87),inset=rgb(0x05070c,.05,.97)
 const glass=rgb(0x0b1626,.59,.093),silver=rgb(0xced1d4,.75,.19),grey=rgb(0x595c64,.67,.29),yellow=rgb(0xffbe13)
 const red=lit(0xff1122),led=lit(0xe4f7ff),plate=decal(textMap('458   /   '+num,'#e4f2f7','#121824',640,146))
 const tag=decal(nameTag(name)),number=decal(draw(392,392,(c,n)=>{
  c.fillStyle='white';c.beginPath();c.arc(n/2,n/2,189,0,2*pi);c.fill()
  c.strokeStyle='#151a21';c.lineWidth=7;c.beginPath();c.arc(n/2,n/2,177,0,2*pi);c.stroke()
  c.fillStyle='#11151c';c.font='italic 1000 231px Arial';c.textAlign='center';c.fillText(num,n/2,275,326)
 }))
 function blob(root,m,x,y,z,w,h,d){
  const a=mesh(root,new T.SphereGeometry(1,18,12),m,x,y,z);a.scale.set(w,h,d);return a
 }
 function rod(root,m,a,b,r=.012){
  const v=new T.Vector3(...a),d=new T.Vector3(...b).sub(v)
  const o=mesh(root,new T.CylinderGeometry(r,r,d.length(),8),m,...v.addScaledVector(d,.5).toArray())
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o
 }
 function smoothSkin(rows,m){
  const p=rows.flat(2),n=rows[0].length,ids=[]
  for(let i=1;i<rows.length;i++)for(let j=1;j<n;j++){
   const k=i*n+j;ids.push(k-n-1,k-1,k,k-n-1,k,k-n)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(ids);geo.computeVertexNormals()
  mesh(body,geo,m)
 }
 // z, half width, hood elevation, shoulder, centre of waist.
 const sections=[[-2.264,.57,.40,.39,.31],[-2.213,.73,.477,.457,.36],[-2.08,.842,.537,.582,.41],[-1.88,.907,.596,.692,.46],[-1.65,.939,.632,.779,.49],[-1.325,.955,.668,.83,.5],[-1,.943,.696,.804,.51],[-.78,.924,.726,.77,.48],[-.42,.911,.753,.741,.44],[.12,.913,.777,.728,.44],[.52,.93,.792,.758,.44],[.83,.953,.812,.817,.49],[1.12,.968,.837,.872,.51],[1.325,.968,.858,.874,.52],[1.58,.961,.869,.851,.52],[1.89,.946,.868,.836,.54],[2.12,.906,.87,.816,.54],[2.231,.838,.88,.793,.57],[2.264,.731,.864,.777,.59]]
 const sampled=[]
 for(let i=0;i<sections.length-1;i++){
  const a=sections[i],b=sections[i+1],n=Math.ceil((b[0]-a[0])/.039)
  for(let j=0;j<n;j++)sampled.push(a.map((x,k)=>x+(b[k]-x)*j/n))
 }
 sampled.push(sections.at(-1))
 const hood=[],side=[[],[]]
 for(const [z,w,h,f,q] of sampled){
  const ring=[[0,h,z]]
  for(const s of [-1,1]){
   const arc=Math.abs(Math.abs(z)-1.325)
   const bottom=arc<.365?.347+Math.sqrt(.365**2-arc**2):.145
   const arched=arc<.365
   const row=[[.36*w*s,h-.01,z],[.62*w*s,.73*h+.27*f-.026,z],[.773*w*s,f-.028,z],[.861*w*s,f,z],[.948*w*s,f-.041,z],[.991*w*s,Math.max(f-.105,bottom+.02),z]]
   if(s>0)ring.push(...row);else ring.unshift(...row.reverse())
   const wa=arched?w:w-(Math.abs(z)<.91?.034:0)
   side[s>0?1:0].push([[.991*w*s,Math.max(f-.105,bottom+.02),z],[s*w,Math.max(bottom+.01,(f+q)/2),z],[s*wa,Math.max(q,bottom+.005),z],[s*(arched?w:wa-.02),bottom,z]])
  }
  hood.push(ring)
 }
 smoothSkin(hood,paint);side.forEach(a=>smoothSkin(a,paint))
 box(body,inset,0,.165,0,1.52,.09,4.35)
 // Curved front glass, roof and rear engine cover.
 const roof=[[-1.053,.675,.712,.702],[-.92,.687,.791,.753],[-.57,.665,.984,.914],[-.28,.616,1.136,1.042],[-.17,.598,1.177,1.109],[.003,.586,1.204,1.139],[.34,.604,1.213,1.154],[.557,.606,1.183,1.131],[.72,.59,1.144,1.102],[1.19,.535,1.017,.966],[1.67,.475,.899,.866],[1.82,.463,.877,.849]]
 const arcs=roof.map(([z,w,h,e])=>Array.from({length:19},(_,i)=>{let x=(i-9)/9;return [w*x,h+(e-h)*x*x,z+Math.sign(z)*.072*(1-x*x)]}))
 smoothSkin(arcs.slice(0,5),glass);smoothSkin(arcs.slice(4,8),paint);smoothSkin(arcs.slice(7),glass)
 for(let j=0;j<5;j++)box(body,black,0,.991-j*.022,1.425+j*.085,.92,.026,.038).rotation.x=.23
 for(let s of [-1,1]){
  const X=(x,y,z)=>[x*s,y,z],q=(m,...a)=>quad(body,m,...a.map(([x,y,z])=>X(x,y,z)))
  // A-pillar, window and swept C-pillar.
  for(let j=1;j<roof.length;j++){
   const [z,w,h,e]=roof[j-1],[zz,ww,hh,ee]=roof[j]
   const sill=(z)=>[.804-.048*Math.max(0,z),.736+.06*Math.max(0,z),z]
   q(j>7||j===1?paint:glass,[w,e,z],[ww,ee,zz],sill(zz),sill(z))
   rod(body,paint,X(w,e,z),X(ww,ee,zz),j>4?.025:.031)
   if(j<8)rod(body,black,X(...sill(z)),X(...sill(zz)),.014)
  }
  rod(body,black,X(.598,1.145,.471),X(.789,.762,.45),.026)
  q(black,[.674,.828,.74],[.762,.785,.75],[.718,.853,1.37],[.659,.913,1.13])
  const door=new T.Group();body.add(door);doors.push(door);door.position.set(s*.917,0,-.806)
  const shell=new T.Group();door.add(shell);shell.position.copy(door.position).multiplyScalar(-1)
  const d=(m,...a)=>quad(shell,m,...a.map(([x,y,z])=>X(x,y,z)))
  d(paint,[.927,.201,-.768],[.925,.196,.48],[.936,.666,.548],[.929,.676,-.781])
  d(paint,[.919,.244,-.739],[.945,.332,.481],[.959,.442,.565],[.922,.376,-.746])
  d(glass,[.811,.743,-.893],[.802,.758,.43],[.623,1.131,.427],[.619,1.079,-.219])
  q(inset,[.945,.272,.475],[.964,.39,.903],[.951,.653,.777],[.937,.621,.557])
  q(black,[.92,.201,-.768],[.914,.196,.48],[.928,.668,.548],[.922,.676,-.781])
  rod(shell,black,X(.94,.655,.543),X(.944,.262,.48),.007)
  rod(shell,black,X(.91,.679,-.786),X(.939,.64,.543),.007)
  blob(shell,grey,s*.946,.644,.378,.02,.018,.091)
  rod(shell,black,X(.855,.723,-.659),X(1.015,.82,-.603),.028)
  blob(shell,paint,1.041*s,.84,-.578,.136,.063,.078)
  blob(shell,glass,1.041*s,.84,-.526,.117,.05,.036)
  panel(shell,number,.957*s,.479,-.148,.429,.429,s*pi/2)
  const tagP=panel(shell,tag,s*.785,.837,.162,.508,.1,s*pi/2);tagP.rotation.order='YXZ';tagP.rotation.x=-.44
  batch(shell)
  box(body,black,.911*s,.134,.009,.096,.056,1.90)
  rod(body,paint,X(.941,.18,-.953),X(.955,.23,.932),.039)
  // Narrow lighting units climbing the front fenders.
  const lamp=[[.599,.503,-2.16],[.722,.611,-2.034],[.787,.713,-1.876],[.807,.778,-1.683],[.821,.822,-1.451]]
  for(let j=1;j<lamp.length;j++){
   const [x,y,z]=lamp[j-1],[xx,yy,zz]=lamp[j],d=j<=2?.078:.052,e=j<2?.088:j===2?.052:.044
   q(black,[x-d,y+.007,z],[x+d,y+.007,z],[xx+e,yy+.013,zz],[xx-e,yy+.013,zz])
   rod(body,led,X(x-d*.83,y+.025,z),X(xx-e*.83,yy+.027,zz),.007)
  }
  blob(body,led,s*.704,.616,-2.052,.065,.044,.049)
  for(let j=0;j<8;j++){
   const t=j/8
   blob(body,led,s*(.785+.04*t),.705+.155*t-.042*t*t,-1.937+.51*t,.019,.016,.018)
  }
  q(paint,[0,.141,-2.251],[.769,.149,-2.177],[.716,.464,-2.209],[0,.401,-2.263])
  q(paint,[.716,.464,-2.209],[.769,.149,-2.177],[.894,.149,-1.909],[.856,.458,-2.016])
  q(inset,[0,.174,-2.267],[.72,.203,-2.224],[.667,.378,-2.238],[0,.317,-2.281])
  q(black,[0,.314,-2.29],[.33,.327,-2.271],[.693,.25,-2.238],[.285,.268,-2.269])
  q(black,[0,.11,-2.261],[.783,.127,-2.19],[.801,.181,-2.18],[0,.169,-2.29])
  for(let k=0;k<8;k++)box(body,grey,s*(.06+.073*k),.245,-2.284+.005*k,.006,.123,.007)
  // Twin circular rear lights and a wide carbon grille.
  q(paint,[0,.136,2.214],[.803,.165,2.166],[.855,.809,2.226],[0,.863,2.266])
  q(paint,[.8,.165,2.166],[.938,.172,1.91],[.921,.745,2.076],[.852,.81,2.219])
  q(inset,[.006,.516,2.264],[.832,.508,2.227],[.845,.774,2.25],[0,.728,2.28])
  for(let j=0;j<5;j++)rod(body,grey,X(.31,.556+.034*j,2.278),X(.821,.551+.034*j,2.25),.005)
  blob(body,black,s*.669,.716,2.243,.166,.163,.069)
  mesh(body,new T.TorusGeometry(.119,.027,9,38),red,s*.669,.717,2.301)
  blob(body,red,s*.669,.716,2.312,.051,.051,.014)
  q(black,[0,.112,2.252],[.818,.147,2.199],[.768,.315,2.235],[0,.365,2.268])
  box(body,red,.639*s,.351,2.242,.224,.029,.012)
  for(let j=0;j<4;j++)box(body,black,s*(.29+j*.144),.162,2.191,.019,.164,.21).rotation.x=-.155
 }
 panel(body,plate,0,.456,2.263,.548,.123)
 box(body,red,0,.843,2.278,.577,.019,.021)
 for(let j=-1;j<2;j++){
  const x=j*.153,y=j?.251:.228,r=j?.072:.061
  mesh(body,new T.CylinderGeometry(r,r,.206,24),silver,x,y,2.237).rotation.x=pi/2
  mesh(body,new T.CircleGeometry(r-.012,24),inset,x,y,2.342)
 }
 for(const s of [-1,1])for(const z of [-1.325,1.325]){
  const w=new T.Group(),width=z<0?.235:.295,x=z<0?.836:.803,y=.345
  w.position.set(s*x,y,z);g.add(w);wheels.push(w)
  const disk=(r,depth,a,m)=>{mesh(w,new T.CylinderGeometry(r,r,depth,simple?24:48),m,s*a,0,0).rotation.z=pi/2}
  const a=width/2
  disk(.341,width,0,rubber);disk(.263,.012,a,black);disk(.208,.015,a+.012,grey);disk(.071,.034,a+.021,black)
  mesh(w,new T.TorusGeometry(.249,.011,7,44),silver,s*(a+.005),0,0).rotation.y=pi/2
  for(let j=0;j<5;j++){
   const ang=j*pi*.4
   for(let f of [-1,1])box(w,silver,s*(a+.022),.141*Math.cos(ang+f*.08),.141*Math.sin(ang+f*.08),.023,.209,.023).rotation.x=ang+f*.145
  }
  disk(.038,.013,a+.041,yellow)
  box(body,yellow,s*(x+a+.017),y,z+Math.sign(z)*.173,.019,.16,.054)
  for(let k=0;k<22;k++){
   const pt=(i,r,x)=>[s*x,y+Math.sin(pi*i/22)*r,z+Math.cos(pi*i/22)*r]
   quad(body,inset,pt(k,.337,.92),pt(k+1,.337,.92),pt(k+1,.368,.962),pt(k,.368,.962))
   quad(body,paint,pt(k,.363,.962),pt(k+1,.363,.962),pt(k+1,.393,.947),pt(k,.393,.947))
  }
  batch(w)
 }
 batch(body)
 const shadow=decal(draw(128,256,c=>{c.filter='blur(8px)';c.fillStyle='rgba(0,0,0,.96)';c.fillRect(10,14,108,228)}),true)
 shadow.alphaTest=.008;shadow.depthWrite=false
 panel(g,shadow,0,.038,0,2.61,5.48).rotation.x=-pi/2
 const halo=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(2.07,1.32,4.62)),new T.LineBasicMaterial({color:0xffff00}));g.add(halo);halo.position.y=.69;halo.visible=false
 return {g,body,red,doors,wheels,halo}
}



// Body stations in metres, front at negative Z. The passenger cell and
// wheel openings stay clear so the interior is visible with either door open.
const shells={
 'green-hell':[.826,-.52,.087,.729,1.73,.655,.623,.795,10,.112],
 // belt, windscreen foot, roof start/end, rear glass foot,
 // roof half-width, nose and tail height, spokes, and sill clearance
 roadster: [.76,-.66,-.16,.52,.78,.62,.48,.72,7,.13],
 pickup: [1.09,-1.00,-.48,.44,.55,.81,.94,1.04,6,.26],
 estate: [.94,-.96,-.37,1.65,2.06,.73,.68,.92,10,.16],
 fastback: [.87,-.74,-.08,.54,1.82,.67,.67,.85,5,.135],
 prototype: [.72,-0.95,-.51,.19,.91,.49,.32,.66,9,.085]
}
function sportModel(scene,vehicle,col,num,name,simple){
 const kind=vehicle.model.builder,open=kind==='roadster',truck=kind==='pickup'
 const wagon=kind==='estate',gt=kind==='fastback',proto=kind==='prototype'
 const amg=kind==='green-hell'
 const [belt,front,a,b,rear,roof,nose,tail,spokes,base]=shells[kind]
 const {length,width,height:h}=vehicle.dimensions
 const l=length/2,w=width/2,axle=vehicle.physics.wheelbase/2,r=vehicle.physics.wheelRadius
 const g=new T.Group(),body=new T.Group(),doors=[],wheels=[]
 scene.add(g);g.add(body)
 const [colour,trim,accent]=palettes[col]
 const paint=rgb(vehicle.model.paletteOverrides?.[col]??colour,amg?.34:.52,amg?.52:.24),stripe=rgb(trim,.36,.33),edge=rgb(accent,.24,.31)
 const rubber=rgb(0x0b0c10,.04,.84),carbon=rgb(0x151c28,.42,.4),alloy=rgb(0xc2cddd,.76,.26)
 const glass=rgb(0x142738,.4,.15),led=lit(0xe4f7ff),red=lit(0xf02629)
 if(!simple){glass.transparent=true;glass.opacity=.61;glass.depthWrite=false}
 const number=decal(textMap(num,'#ffffff','#131925',256,160)),tag=decal(nameTag(name))
 const bar=(m,p,q,d)=>{
  const u=new T.Vector3(...p),v=new T.Vector3(...q),dir=v.clone().sub(u)
  const o=box(body,m,...u.lerp(v,.5).toArray(),d,dir.length(),d)
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
 }
 // Longitudinal shoulders. Narrow the nose and tail, crown the bonnet
 // and leave separate apertures for the cockpit and pickup bed.
 const rearDeck=truck?rear+.09:rear
 const stations=[
  [-l,w*(proto?.73:.88),nose],[-l+.18,w*.97,nose+.06],
  [-axle,w,belt], [front,w*.96,belt]
 ]
 stations.push([rearDeck,w*.96,belt])
 if(!wagon)stations.push([l-.29,w,tail+.025])
 stations.push([l,w*.91,tail])
 const sill=belt-.054
 for(let j=1;j<stations.length;j++){
  const [z0,x0,y0]=stations[j-1],[z1,x1,y1]=stations[j]
  const cut=z0===front||truck&&z0>=rearDeck
  for(const s of [-1,1]){
   const point=(x,y,z,t)=>[s*x*t,y-.07*t**3,z]
   const strip=(m,u,v)=>quad(body,m,point(x0,y0,z0,u),point(x0,y0,z0,v),point(x1,y1,z1,v),point(x1,y1,z1,u))
   if(!cut){
    if(amg){strip(paint,0,.59);strip(paint,.59,.79);strip(paint,.79,.92)}
    else{strip(paint,0,.24);strip(stripe,.24,.39);strip(edge,.39,.42);strip(paint,.42,.92)}
   }
   strip(paint,.92,1)
  }
 }
 box(body,carbon,0,base,0,width*.86,.085,length-.22)
 const end=truck?.43:proto?.56:Math.min(.78,rear-.08)
 const cabin=w*.91
 quad(body,glass,[-cabin,belt,front],[cabin,belt,front],[roof,h-.035,a],[-roof,h-.035,a])
 if(!open){
  box(body,amg?carbon:paint,0,h-.03,(a+b)/2,roof*2+.06,.06,b-a+.06)
  if(!amg)box(body,stripe,0,h+.002,(a+b)/2,roof*.45,.008,b-a)
  quad(body,glass,[-roof,h-.04,b],[roof,h-.04,b],[cabin,belt,rear],[-cabin,belt,rear])
 }
 box(body,carbon,0,sill-.08,front+.075,width*.85,.15,.22)
 box(body,carbon,0,(base+belt)/2,rear,width*.91,belt-base,.07)
 for(const s of [-1,1]){
  const side=(x,y,z)=>[x*s,y,z]
  bar(paint,side(cabin,belt,front),side(roof,h-.02,a),.061)
  if(!open){
   bar(paint,side(cabin,belt,rear),side(roof,h-.02,b),gt?.12:.079)
   if(b>end)quad(body,glass,side(cabin,belt,end),side(cabin,belt,rear),side(roof,h-.04,b),side(roof,h-.04,end))
   else if(rear>end)quad(body,glass,side(cabin,belt,end),side(cabin,belt,rear),side(roof,h-.04,b),side(cabin,belt,end))
   if(wagon){
    bar(carbon,side(cabin,belt,1.22),side(roof,h,1.22),.06)
    bar(alloy,side(roof*.88,h+.035,a+.17),side(roof*.88,h+.035,b-.1),.038)
   }
  }
  // Sills, wheel cut-outs, flared arches and body ends.
  const clearance=r+.05
  const sidePanel=(z1,z2,y1,y2,x1,x2)=>{
   if(z1>=z2)return
   quad(body,paint,side(x1,base,z1),side(x2,base,z2),side(x2,y2,z2),side(x1,y1,z1))
  }
  sidePanel(-l,-axle-clearance,nose-.06,sill,w*.88,w)
  sidePanel(axle+clearance,l,sill,tail-.06,w,w*.91)
  sidePanel(-axle+clearance,front,sill,sill,w,w*.96)
  sidePanel(end,axle-clearance,sill,sill,w*.96,w)
  box(body,carbon,s*w*.935,base+.048,0,.12,.12,2*(axle-clearance))
  box(body,edge,s*w,base+.05,0,.014,.026,2*(axle-clearance))
  const door=new T.Group();body.add(door);doors.push(door)
  door.position.set(s*w*.96,0,front)
  const span=end-front,dh=belt-base-.11
  box(door,paint,0,base+.07+dh/2,span/2,.055,dh,span)
  box(door,stripe,s*.03,base+.15,span/2,.012,.09,span)
  panel(door,number,s*.04,base+dh*.6+.09,span*.52,.44,.263,s*Math.PI/2)
  box(door,alloy,s*.042,belt-.11,span-.14,.03,.027,.135)
  box(door,carbon,s*.09,belt+.054,.15,.23,.06,.105)
  box(door,amg?carbon:paint,s*.19,belt+.083,.15,.145,.096,.16)
  const topEnd=Math.min(end,b)-front
  const dp=(x,y,z)=>[s*(x-w*.96),y,z]
  if(!open){
   quad(door,glass,dp(cabin,belt,0),dp(cabin,belt,span),dp(roof,h-.045,topEnd),dp(roof,h-.045,a-front))
   if(topEnd===span)quad(door,carbon,dp(cabin,belt,span-.052),dp(cabin,belt,span),dp(roof,h-.03,span),dp(roof,h-.03,span-.052))
  }
  const labelY=open?belt-.164:belt+.025
  const tagX=open?w*.96+.04:cabin+.018
  quad(door,tag,dp(tagX,labelY,span-.57),dp(tagX,labelY,span-.02),
   dp(tagX-(open?0:.05),labelY+.105,span-.02),dp(tagX-(open?0:.05),labelY+.105,span-.57),s===1)
  batch(door)
  if(!simple){
   const seat=s*w*.42,forward=amg?-.138:proto?.23:truck?.135:0
   box(body,carbon,seat,base+.19,.2-forward,.48,.13,.5)
   box(body,carbon,seat,(belt+base)/2+.14,.45-forward,.48,belt-base,.118).rotation.x=.13
   box(body,stripe,seat,belt+.138,.49-forward,.31,.205,.135)
   for(const offset of [-.11,.11])box(body,edge,seat+offset,belt-.075,.378-forward,.037,.39,.03).rotation.x=.13
   if(open){
    for(const dx of [-.169,.169])box(body,alloy,seat+dx,belt+.15,.62,.048,.3,.05)
    box(body,alloy,seat,belt+.30,.62,.38,.05,.05)
   }
  }
  // Wheels are ordered left front, left rear, right front, right rear.
  for(const z of [-axle,axle]){
   const wheel=new T.Group();g.add(wheel);wheels.push(wheel)
   const wr=amg&&z<0?.33755:r
   wheel.position.set(s*(amg?(z<0?.8465:.8415):w-.12),wr,z)
   const disk=(rad,depth,offset,m)=>{
    mesh(wheel,new T.CylinderGeometry(rad,rad,depth,simple?14:32),m,s*offset,0,0).rotation.z=Math.PI/2
   }
   disk(wr,amg?(z<0?.275:.325):.218,0,rubber)
   disk(wr*(truck?.59:.77),.022,amg?.144:.109,amg?carbon:alloy)
   disk(wr*(truck?.51:.69),.022,amg?.155:.12,carbon)
   if(!simple){
    disk(amg?(z<0?.195:.18):.135,.011,amg?.17:.133,alloy)
    if(amg)box(body,rgb(0xffbf02),s*(w+.025),wr,z+Math.sign(z)*.14,.026,.188,.076)
    for(let i=0;i<spokes;i++){
     const angle=i*2*Math.PI/spokes
     box(wheel,amg?rubber:truck?stripe:alloy,s*(amg?.197:.15),r*.38*Math.cos(angle),r*.38*Math.sin(angle),.027,r*(truck?.42:.65),proto?.024:.036).rotation.x=angle+.13
    }
    disk(.056,.026,amg?.204:.153,edge)
   }
   batch(wheel)
   // A recessed liner closes the arch behind the spinning tyre.
   const linerTop=Math.min(2*r,truck?belt-.42:belt-.06)
   box(body,rubber,s*(w-.255),(base+linerTop)/2,z,.042,linerTop-base,.69)
   for(const sign of [-1,1])box(body,carbon,s*(w-.092),(base+r)/2,z+sign*(r+.048),.17,r-base+.015,.035)
   const steps=simple?7:16
   const arch=(i,radius,x)=>{
    const angle=Math.PI*i/steps
    return side(x,r+Math.sin(angle)*radius,z+Math.cos(angle)*radius)
   }
   for(let j=0;j<steps;j++){
    const p=arch(j,clearance,w),q=arch(j+1,clearance,w)
    quad(body,paint,p,q,side(w*.96,Math.max(belt-.06,q[1]+.015),q[2]),side(w*.96,Math.max(belt-.06,p[1]+.015),p[2]))
    quad(body,truck?carbon:paint,p,q,arch(j+1,clearance-.034,w+.047),arch(j,clearance-.034,w+.047))
   }
  }
 }
 if(!simple){
  const steer=mesh(body,new T.TorusGeometry(.144,.019,7,24),rubber,-w*.42,belt-.065,front+.29)
  steer.rotation.x=-.35
  box(body,alloy,-w*.42,belt-.065,front+.29,.256,.023,.04)
  box(body,carbon,0,base+.157,.11,.21,.23,.84)
  box(body,alloy,0,base+.34,.06,.044,.18,.044)
 }
 // Separate lamp clusters, grilles and aero packages.
 for(const dir of [-1,1]){
  const y=dir<0?nose:tail
  box(body,paint,0,(base+y-.035)/2,dir*(l-.045),width*(dir<0?(proto?.73:.88):.91),y-base-.035,.095)
  box(body,carbon,0,base+.04,dir*(l-.04),width*.93,.096,.2)
  box(body,edge,0,base+.023,dir*(l+.064),width*.93,.022,.015)
 }
 box(body,carbon,0,(base+nose)/2-.024,-l-.016,width*(truck?.59:.46),(nose-base)*.55,.044)
 for(const s of [-1,1]){
  const cx=s*w*(proto?.59:.67)
  if(gt||open){
   for(const dx of gt?[-.083,.083]:[0]){
    mesh(body,new T.CylinderGeometry(.082,.082,.062,16),led,cx+dx,nose-.132,-l-.032).rotation.x=Math.PI/2
    mesh(body,new T.TorusGeometry(.09,.015,6,16),carbon,cx+dx,nose-.132,-l-.06)
   }
  }else{
   box(body,led,cx,nose-.094,-l-.026,truck?.24:.31,truck?.16:.042,.05).rotation.z=s*(proto?.18:.04)
   if(proto)box(body,led,s*.78,.54,-axle-.42,.09,.04,.45).rotation.x=-.44
  }
  for(let i=0;i<(gt?3:1);i++){
   box(body,red,s*(w*.64+i*.076),tail-(truck?.25:.14),l+.021,gt?.05:truck?.135:.37,truck?.39:gt?.16:.067,.045)
  }
  const pipe=mesh(body,new T.CylinderGeometry(.066,.066,.155,16),alloy,s*w*.62,base+.11,l)
  pipe.rotation.x=Math.PI/2
  mesh(body,new T.CircleGeometry(.051,16),rubber,s*w*.62,base+.11,l+.079)
  if(proto){
   box(body,carbon,s*.65,.81,l-.19,.035,.43,.115).rotation.x=.22
   box(body,edge,s*.968,.994,l-.17,.029,.21,.4)
   box(body,carbon,s*.95,.437,.756,.12,.33,.31).rotation.x=-.42
  }
 }
 if(amg){
  // Wide tapered grille, tucked headlamps, heat outlets, double diffuser.
  const black=rgb(0x080c10,.48,.29)
  quad(body,black,[-.49,.19,-l-.051],[.49,.19,-l-.051],[.554,.57,-l-.047],[-.554,.57,-l-.047])
  for(let i=-7;i<=7;i++){
   const x=i*.068
   box(body,alloy,x,.379,-l-.059,.015,.356-.062*(i/7)**4,.015).rotation.z=-i*.012
  }
  mesh(body,new T.TorusGeometry(.098,.011,6,24),alloy,0,.383,-l-.083)
  for(const s of [-1,1]){
   box(body,black,s*.707,.316,-l-.034,.307,.185,.054)
   box(body,led,s*.791,.563,-l+.009,.071,.021,.214).rotation.x=.12
   box(body,black,s*.707,.265,-l-.074,.276,.021,.038)
   box(body,carbon,s*.52,belt+.002,-axle,.203,.022,.343).rotation.x=.06
   for(let j=0;j<4;j++)box(body,black,s*.524,belt+.019,-axle-.12+j*.077,.191,.018,.036)
   box(body,carbon,s*(w-.018),.547,-.716,.04,.194,.314).rotation.x=.1
   box(body,alloy,s*w,.58,-.716,.023,.024,.314)
   bar(paint,[s*.562,tail,l-.34],[s*.562,1.031,l-.176],.069)
   box(body,black,s*.858,1.054,l-.194,.033,.122,.263)
   box(body,red,s*.68,tail-.09,l+.024,.397,.021,.038)
  }
  box(body,black,0,1.042,l-.188,1.735,.044,.251).rotation.x=-.13
  box(body,black,0,.185,l+.01,1.15,.174,.141)
  for(const x of [-.49,-.33,.33,.49])box(body,carbon,x,.164,l+.055,.02,.152,.213)
  box(body,alloy,0,.221,l+.112,.394,.121,.052)
  box(body,rubber,0,.221,l+.142,.361,.095,.037)
  box(body,alloy,0,.221,l+.168,.013,.103,.015)
 }
 if(!simple&&!truck&&!amg){
  for(let i=0;i<4;i++)box(body,alloy,0,base+.075+i*(nose-base)*.10,-l-.041,width*.43,.009,.011)
  for(const s of [-1,1]){
   box(body,carbon,s*w*.68,base+.092,-l-.014,.26,.115,.04)
   box(body,edge,s*w*.68,base+.073,-l-.039,.207,.019,.01)
  }
 }
 if(proto){
  box(body,carbon,0,.996,l-.17,1.93,.062,.36).rotation.x=-.16
  for(let i=-4;i<=4;i++)box(body,carbon,i*.115,.176,l,.03,.164,.25)
 }else if(truck){
  box(body,carbon,0,belt-.39,(l+rear)/2,width*.84,.054,l-rear)
  for(const s of [-1,1])box(body,paint,s*w*.889,belt-.215,(l+rear)/2,.122,.42,l-rear)
  for(let j=0;j<4;j++)box(body,alloy,0,nose-.255-j*.074,-l-.043,1.1,.022,.02)
 }else if(wagon){
  box(body,paint,0,h-.03,b+.1,1.56,.075,.29)
  box(body,red,0,h-.055,b+.25,.47,.031,.013)
 }else if(gt){
  box(body,carbon,0,tail+.047,l-.075,width*.87,.094,.145)
  for(let i=0;i<5;i++)box(body,carbon,0,belt+.016,-axle+i*.075,.39,.034,.04)
 }
 panel(body,decal(textMap(vehicle.name.toUpperCase(),'#fff','#0a121b',512,112)),0,tail-.19,l+.021,.69,.147)
 batch(body)
 const halo=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(width+.21,h+.1,length+.2)),new T.LineBasicMaterial({color:0xffff00}))
 g.add(halo);halo.position.y=h/2;halo.visible=false
 const shadow=decal(draw(96,192,(c,w,h)=>{c.filter='blur(6px)';c.fillStyle='#030507';c.fillRect(10,11,w-20,h-22)}),true)
 shadow.depthWrite=false
 panel(g,shadow,0,.026,0,width*1.41,length*1.21).rotation.x=-Math.PI/2
 return {g,body,red,doors,wheels,halo}
}
