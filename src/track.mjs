export let L=1170,circuit=-1,corners=[],stands=[],bounds
export const courses=[{name:'Lydden Hill RX',country:'Velika Britanija',length:1170,desc:'1.170 m',label:'Lydden Hill'},{name:'Red Bull Ring',country:'Avstrija',length:4326,desc:'4.326 m',label:'Spielberg'}]
export const wrap=s=>((s%L)+L)%L,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b)),mix=(a,b,t)=>a+(b-a)*t,turn=x=>Math.atan2(Math.sin(x),Math.cos(x))
export const smooth=(x,a,b)=>{const f=clamp((x-a)/(b-a));return f*f*(3-2*f)}
const rx=[[0,0],[-60,0],[-100,-4],[-132,-23],[-152,-63],[-146,-103],[-117,-125],[-78,-125],[-15,-98],[35,-77],[57,-76],[81,-92],[115,-149],[141,-181],[170,-186],[195,-169],[201,-137],[189,-91],[163,-42],[129,-12],[80,0]]
// Independent spline landmarks for the clockwise GP layout. Rotate to start straight.
const gp=[[0,0],[-180,48],[-233,62],[-254,66],[-270,63],[-284,45],[-308,9],[-353,-55],[-390,-111],[-426,-184],[-448,-234],[-467,-264],[-499,-301],[-546,-348],[-565,-370],[-568,-384],[-556,-397],[-526,-402],[-461,-405],[-402,-399],[-284,-376],[-208,-367],[-135,-364],[-105,-360],[-94,-346],[-101,-323],[-124,-299],[-161,-278],[-198,-271],[-266,-279],[-310,-286],[-335,-286],[-357,-272],[-368,-249],[-366,-224],[-345,-183],[-320,-142],[-302,-124],[-277,-117],[-254,-125],[-222,-158],[-194,-176],[-161,-186],[-86,-189],[104,-193],[132,-190],[150,-172],[161,-138],[174,-90],[175,-70],[161,-54],[123,-35],[83,-22]].map(([x,z])=>[(x-.266*z)/1.0348,(.266*x+z)/1.0348])
const rxNotes=[
 [100,383,280,1,'Chesson’s Drift','Dolg desni','Dolg desni, na sredini se zapre.'],
 [514,587,542,-1,'Devil’s Elbow','Oster levi','Oster levi, nato navkreber.'],
 [691,841,762,1,'North Bend','Desna lasnica','Desna lasnica čez vrh.'],
 [935,1070,1003,1,'Paddock Bend','Hiter desni','Hiter desni proti cilju.']
]
const gpNotes=[
 [422,503,464,1,'Niki Lauda','Desni','Desni v klanec, nato dolg vzpon.'],
 [1010,1232,1070,-1,'Münzer','Rahel levi','Rahel levi med vzponom.'],
 [1334,1448,1383,1,'Vrh','Ostra desna','Tesna desna lasnica na vrhu.'],
 [2150,2260,2201,1,'Rauch','Oster desni','Oster desni po dolgem spustu.'],
 [2328,2485,2422,1,'Travnik','Dolg desni','Dolg desni proti notranjosti dirkališča.'],
 [2644,2836,2681,-1,'Breg','Dolg levi','Dolg levi, izhod se odpre navzdol.'],
 [2965,3121,3062,-1,'Graz','Levi','Levi skozi dolino in nazaj na vzpon.'],
 [3160,3325,3194,1,'Greben','Hiter desni','Hiter desni na ravnino pod grebenom.'],
 [3743,3856,3781,1,'Jochen Rindt','Desni','Desni čez slep prevoj, sledi še desni.'],
 [3970,4070,4003,1,'Ciljni ovinek','Oster desni','Desni na ciljno ravnino.']
]
// Original training circuit, wide approaches and a change of direction over the ridge.
courses.push({name:'Kraški krog',country:'Slovenija',length:2400,desc:'2.400 m',label:'Kraški krog'})
const kras=[[0,0],[-100,0],[-190,0],[-249,-16],[-292,-59],[-308,-118],[-292,-177],[-249,-220],[-190,-236],[-104,-236],[-58,-248],[-24,-282],[0,-324],[34,-358],[80,-370],[155,-370],[220,-353],[268,-305],[285,-240],[285,-130],[268,-65],[220,-17],[155,0],[80,0]]
const krasNotes=[
 [220,867,736,1,'Borovci','Dolg desni','Širok desni zavoj v polkrogu.'],
 [925,1110,1018,-1,'Burja','Levi','Levo navzgor, nato zamenjaj smer.'],
 [1140,1330,1231,1,'Sedlo','Desni','Desno čez sedlo, sledi ravnina.'],
 [1400,1740,1504,1,'Kamnolom','Desni','Desno mimo kamnoloma.'],
 [1865,2220,2080,1,'Vas','Desni','Desno ob vasi na ciljno ravnino.']
]
const path=[],limits=[],at=s=>path[wrap(s)]
export function height(x,z){
 if(circuit===2)return -11*Math.sin(.0047*z)+3*Math.sin(.008*x-.002*z)
 if(circuit===1){
  const u=(-z+.266*x)/1.0348,w=(x+.266*z)/1.0348
  return 60.25*smooth(u,-30,610)*(.69+.31*smooth(-w,200,810))+12*smooth(-w,0,500)*(1-smooth(u,70,480))+6*Math.sin(w*.009)*Math.sin(u*.006)
 }
 return 1.8*Math.sin(.014*x-.014*z)+1.2*Math.sin(.022*z+.006*x)+12.5*Math.exp(-((x-193)**2+(z+203)**2)/11600)+3.6*Math.exp(-((x+180)**2+(z+130)**2)/6200)
}
export function road(s,d=0){
 const t=wrap(s),i=Math.floor(t),a=path[i],b=at(i+1),f=t-i
 const h=a.h+turn(b.h-a.h)*f,x=mix(a.x,b.x,f)+Math.cos(h)*d,z=mix(a.z,b.z,f)+Math.sin(h)*d
 return {x,z,y:d===0?mix(a.y,b.y,f):height(x,z),h,k:mix(a.k,b.k,f),grade:mix(a.grade,b.grade,f)}
}
export const gravel=s=>{if(circuit)return false;let t=wrap(s);return (t>=122&&t<406)||(t>=480&&t<605)||(t>=995&&t<1054)}
export const half=s=>at(Math.floor(s)).width
export const barrier=s=>half(s)+(circuit?8.2:5.7)
export const surface=(s,d)=>Math.abs(d)>half(s)?2:gravel(s)?1:0
export const surfaces=['asfalt','makadam','trava']
export function edgeWarning(p){
 const side=Math.sign(p.d),gap=half(p.s+1)-Math.abs(p.d)-.84
 const outward=side*p.v*Math.sin(p.yaw-p.drift),ahead=2.05+clamp(outward*.3,0,2.1)
 const urgency=clamp(1-gap/ahead)
 if(!side||gap>=ahead||Math.abs(p.v)<.45)return null
 return {side,urgency,gap,period:.39-.24*urgency}
}
export const line=s=>clamp(road(s).k*75-road(s+46).k*49,-2.35,2.35)
export function next(s){
 const t=wrap(s),c=corners.find(c=>t<=c.b)||corners[0]
 return {...c,delta:c.a-t+(t>corners.at(-1).b?L:0)}
}
export const limit=(s,rain=0)=>{const i=Math.floor(wrap(s));return mix(limits[0][i],limits[1][i],rain)}
export const cornerSpeed=(n,rain=0,top=210)=>5*Math.floor(Math.min(top,3.6*limit(n.slowest,rain))/5)
export const recommendation=(s,rain=0,top=210)=>cornerSpeed(next(s),rain,top)
export function guide(p){
 const look=clamp(7+Math.abs(p.v)*.49,8,42)
 const r=road(p.s,p.d),a=road(p.s+look,line(p.s+look)),delta=turn(Math.atan2(a.x-r.x,r.z-a.z)-r.h-p.yaw)
 return clamp(delta*2.35,-1,1)
}
export function setCircuit(id=0){
 id=Number.isInteger(id)&&courses[id]?id:0
 if(id===circuit)return
 circuit=id;L=courses[id].length;path.length=limits.length=0
 const nodes=[rx,gp,kras][id],pts=[]
 let total=0
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
 for(let i=0;i<nodes.length;i++){
  const [a,b,c,d]=[-1,0,1,2].map(n=>nodes[(i+n+nodes.length)%nodes.length])
  const m=dist(b,c),n=dist(a,b),l=dist(c,d)
  for(let q=0;q<100;q++){
   const t=q/100
   const [x,z]=[0,1].map(k=>{
    const v=m*(c[k]-a[k])/(m+n),u=m*(d[k]-b[k])/(m+l)
    return mix(b[k],c[k],t*t*(3-2*t))+t*(1-t)*((1-t)*v-t*u)
   })
   if(pts.length>0){const prev=pts.at(-1);total+=Math.hypot(x-prev.x,z-prev.z)}
   pts.push({x,z,s:total})
  }
 }
 total+=Math.hypot(pts.at(-1).x,pts.at(-1).z);pts.push({x:0,z:0,s:total})
 let j=0
 for(let i=0;i<L;i++){
  const t=i*total/L;while(pts[j+1].s<t)j++
  const a=pts[j],b=pts[j+1],f=(t-a.s)/(b.s-a.s)
  const x=mix(a.x,b.x,f)*L/total,z=mix(a.z,b.z,f)*L/total
  path.push({x,z,y:height(x,z)})
 }
 // Smooth spline joins, including the seam at the timing line.
 const radius=id?13:6
 for(let pass=0;pass<2;pass++){
  const temp=path.map((_,i)=>{
   let x=0,z=0;for(let j=-radius;j<=radius;j++){const a=at(i+j);x+=a.x;z+=a.z}
   return {x:x/(2*radius+1),z:z/(2*radius+1)}
  })
  for(let i=0;i<L;i++){const {x,z}=temp[i];path[i]={x,z,y:height(x,z)}}
 }
 const xs=path.map(p=>p.x),zs=path.map(p=>p.z)
 const hi=Math.max(...xs),lo=Math.min(...xs),near=Math.max(...zs),far=Math.min(...zs)
 bounds={x:(hi+lo)/2,z:(near+far)/2,w:hi-lo,h:near-far}
 for(let i=0;i<L;i++){
  const a=at(i-3),b=at(i+3),p=at(i)
  p.h=Math.atan2(b.x-a.x,a.z-b.z);p.grade=(b.y-a.y)/6
 }
 corners=[rxNotes,gpNotes,krasNotes][id].map(([a,b,ap,dir,name,word,hint])=>({a,b,ap,dir,name,word,hint}))
 for(let i=0;i<L;i++){
  const p=at(i);p.k=turn(at(i+7).h-at(i-7).h)/14
  const shoulder=corners.reduce((r,c)=>Math.max(r,smooth(i,c.a-45,c.a+14)*(1-smooth(i,c.b-8,c.b+44))),0)
  p.width=(id?8.1:7.55)+shoulder*(id?1.32:1.75)
 }
 for(let wet=0;wet<=1;wet++){
  const l=path.map((p,s)=>Math.min(92,Math.sqrt((gravel(s)?8.7:12.25)*(wet?.70:1)/Math.max(.0005,Math.abs(p.k)))))
  for(let j=L*2-1;j>=0;j--){let i=j%L;l[i]=Math.min(l[i],Math.sqrt(l[(i+1)%L]**2+2*(gravel(i)?6.6:9.55)*(wet?.69:1)))}
  limits.push(l)
 }
 // A landmark apex need not coincide with the tightest part of a varying-radius bend.
 for(const n of corners){
  n.slowest=n.ap
  for(let i=n.a;i<=n.b;i++)if(limit(i)<limit(n.slowest))n.slowest=i
 }
 stands=(id===2?[[30,-1,'stadium'],[370,-1,'cheer'],[740,1,'clap'],[1040,1,'roar'],[1270,-1,'crowd'],[1640,-1,'clap'],[2060,-1,'cheer'],[2310,-1,'crowd']]:id?[[25,-1,'stadium'],[425,-1,'clap'],[681,1,'cheer'],[1380,-1,'roar'],[1750,1,'clap'],[2100,-1,'crowd'],[2620,1,'stadium'],[3008,1,'cheer'],[3650,-1,'roar'],[4020,-1,'clap'],[4210,-1,'crowd']]:[[48,-1,'stadium'],[180,1,'cheer'],[333,-1,'clap'],[537,1,'roar'],[648,1,'crowd'],[760,-1,'stadium'],[957,1,'clap'],[1125,-1,'cheer']])
 .map(([s,side,key],i)=>({s,side,key,...road(s,(barrier(s)+9)*side),big:key==='stadium'||key==='roar'}))
}
setCircuit(0)
