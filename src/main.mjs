import {AudioMix,songNames,post} from './audio.mjs'
import {Renderer} from './view.mjs'
import {paints} from './car.mjs'
import {vehicles} from './sim.mjs'
import {corners,L,clamp,courses,circuit,setCircuit} from './track.mjs'
import {Race,dashboard,fmt,seconds,tracks,modes,camNames,stageNames} from './race.mjs'
import {Link} from './peer.mjs'
const $=s=>document.getElementById(s)
const key='apex23-01'
const names=['Slepi','Slabovidni','Videči']
const presets=[
 {speak:true,navigator:true,coach:true,traffic:true,exitCue:0,sayGround:true,guide:true,edge:true,size:100,hud:100,theme:0,edges:false,line:false,outline:false,dim:false,still:false,glare:true,shake:true,less:false,solid:false,bold:false,stroke:2},
 {speak:true,navigator:true,coach:true,traffic:true,exitCue:0,sayGround:true,guide:false,edge:true,size:150,hud:150,theme:2,edges:true,line:true,outline:true,dim:true,still:true,glare:false,shake:false,less:true,solid:true,bold:true,stroke:4},
 {speak:false,navigator:false,coach:false,traffic:false,exitCue:0,sayGround:false,guide:false,edge:false,size:100,hud:100,theme:0,edges:false,line:false,outline:false,dim:false,still:false,glare:true,shake:true,less:false,solid:false,bold:false,stroke:2}
]
const binds=[
 ['gas','Plin','ArrowUp'],['brake','Zavora','ArrowDown'],['left','Levo','ArrowLeft'],['right','Desno','ArrowRight'],
 ['up','Višja prestava','KeyA'],['down','Nižja prestava','KeyZ'],['reverse','Vzvratna vožnja','KeyV'],['hand','Ročna zavora','Space'],
 ['traffic','Položaj tekmecev','KeyT'],['speed','Povej hitrost','KeyS'],['gear','Prestava in vrtljaji','KeyD'],['where','Položaj na progi','KeyF'],['camera','Pogled','KeyC'],
 ['reset','Vrni na progo','KeyR'],['repair','Servis in menjava gume','KeyP'],['rewind','Ponovi odsek','KeyB'],['trans','Vrsta menjalnika','KeyG'],
 ['quieter','Stišaj glasbo','Comma'],['louder','Pojačaj glasbo','Period'],['mute','Glasba','KeyM'],['song','Naslednja skladba','KeyN'],['house','House glasba','KeyH'],['note','Naslednji ovinek','KeyO'],['read','Celotno stanje','KeyI']
]
const basic=Object.fromEntries(binds.map(([id,n,k])=>[id,k]))
const blank={...presets[0],profile:-1,circuit:0,keyAssist:true,progressive:true,stiColor:6,uiVol:65,fansVol:65,sceneMusic:true,gtColor:2,custom:[],color:0,num:'23',name:'Miha',car:0,owned:[0],level:0,wins:0,balance:0,reader:'auto',
 engine:74,turnPan:60,tyre:67,groundVol:70,edgeVol:90,exitVol:78,enemies:46,voice:96,copilot:100,amb:64,effects:72,music:45,lastMusic:45,song:0,beacon:74,rate:115,
 interval:0,automatic:true,autoBrake:true,autoSteer:true,difficulty:0,laps:3,weather:0,damage:true,cam:0,fov:57,eco:false,opacity:95,
 edgeColor:'#f6ff19',ink:'#ffffff',paper:'#132236',history:[],bindings:{...basic},lesson:0,vibration:true,wheel:false,turnAxis:0,gasAxis:2,brakeAxis:3,invert:true}
let c=structuredClone(blank)
try{
 const stored=JSON.parse(localStorage.getItem(key)||'{}')
 Object.assign(c,stored)
 if(stored.profile===2){c.traffic=stored.traffic??false;c.coach=stored.coach??false}
 if(stored.tyre!=null&&stored.groundVol==null)c.groundVol=stored.tyre
 if(stored.beacon!=null&&stored.edgeVol==null&&stored.beacon!==74)c.edgeVol=stored.beacon
 if(stored.profile>=0&&stored.sayGround==null)c.sayGround=stored.profile!==2
}catch{}
c.owned=[0,3,4,...c.owned.filter(i=>i===1||i===2)]
setCircuit(c.circuit);c.circuit=circuit
// Preserve assigned controls when adding shortcuts in later builds.
const previousBindings=c.bindings;c.bindings={...basic,...previousBindings}
for(const [id,,k] of binds){
 if(!Object.hasOwn(previousBindings,id)&&Object.values(previousBindings).includes(k)){
  c.bindings[id]=Array.from('QWERTYUIOPASDFGHJKLZXCVBNM',x=>'Key'+x).find(v=>!Object.values(c.bindings).includes(v))||k
 }
}
const prefKeys=Object.keys(presets[0])
const save=()=>{
 if(c.profile>=0)c.custom[c.profile]=Object.fromEntries(prefKeys.map(k=>[k,c[k]]))
 try{localStorage.setItem(key,JSON.stringify(c))}catch{}
}
const audio=new AudioMix(c),link=new Link(network)
const garage={on:false,open:false,demo:false,rpm:1200,gas:0,view:0}
let renderer=null,graphics=true
const pressed=new Set()
let current='welcome',cursor=0,rows=[],stack=[],race=null,result=null,paused=false,mode='race',title='',detail='',capturing='',input=null,toastID,volumeHeld=0
let feed=-1,pad=null,oldButtons=[],duelStatus='',peerBusy=false
let renderRequired=true
const keyName=k=>({KeyZ:'Y',KeyY:'Z',Comma:'Vejica',Period:'Pika',Space:'Preslednica',ArrowUp:'Puščica gor',ArrowDown:'Puščica dol',ArrowLeft:'Puščica levo',ArrowRight:'Puščica desno',ShiftRight:'Desna dvigalka',ShiftLeft:'Leva dvigalka',Backspace:'Vračalka'})[k]||String(k).replace(/^Key|^Digit/,'')
const bound=id=>keyName(c.bindings[id])
const readers=['auto','jaws','nvda','system']
const themes=[['#f7fbff','#060b14'],['#ffffff','#000000'],['#ffff00','#000000'],['#000000','#ffffff'],['#000000','#ffff00'],['#76ff7a','#000000']]
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const speak=t=>audio.say(t,'menu',true)
const active=()=>!!race&&!paused&&!race.done&&current==='drive'
function toast(t,force=false,silent=false){
 if(!silent)audio.say(t,'menu',force)
 clearTimeout(toastID);$('toast').hidden=false;$('toast').textContent=t
 toastID=setTimeout(()=>$('toast').hidden=true,clamp(1250+t.length*31,1750,7000))
}
function notify(text){toast(text,true)}
function appearance(){
 const root=document.documentElement.style,colors=themes[c.theme]||[c.ink,c.paper]
 for(const [k,v] of Object.entries({ui:c.size/100,hd:c.hud/100,stroke:c.stroke+'px',op:c.opacity/100,ink:colors[0],bg:colors[1],
 accent:c.theme?colors[0]:'#deff27',muted:c.theme?colors[0]:'#bad0e0',active:c.theme?colors[0]:'#075cce',selected:c.theme?colors[1]:'#fff'}))root.setProperty('--'+k,v)
 document.body.className=Object.entries({contrast:c.theme!==0,large:c.size>=150,maxed:c.size>=225,huge:c.hud>=150,bold:c.bold,solid:c.solid}).filter(x=>x[1]).map(x=>x[0]).join(' ')
 renderRequired=true;audio.apply()
}
function choose(n,first=false){
 save();c.profile=n;Object.assign(c,presets[n],c.custom[n]||{});save();appearance()
 if(first){go('home',true);if(!c.speak)notify('Profil za videče. F2 vključi govor.')}
 else {refresh();notify('Profil za '+['slepe','slabovidne','videče'][n]+'. Govor '+on(c.speak)+'. F2 za govor.')}
}
function on(b){return b?'Vključeno':'Izključeno'}
function act(label,run,hint='',value='',adjust=null){return {label,run,hint,value:String(value),adjust}}
const note=label=>({...act(label,()=>speak(label),'Enter znova prebere besedilo.'),info:true})
const sub=(label,k,hint='')=>act(label,()=>go(k),hint)
function option(label,key,list,hint='',values=null,change=null){
 const options=values||list.map((_,n)=>n)
 let i=options.indexOf(c[key]);if(i<0)i=0
 const f=d=>{c[key]=options[(i+d+options.length)%options.length];if(change)change();modify()}
 return act(label,()=>f(1),hint||'S puščicama levo in desno spremeni izbiro.',list[i],f)
}
function toggle(label,k,hint='',cb=null){return option(label,k,['Izključeno','Vključeno'],hint,[false,true],cb)}
function range(label,k,min=0,max=100,step=5,unit=' %',hint='',cb=null){
 const f=d=>{c[k]=clamp(c[k]+d*step,min,max);if(cb)cb();modify()}
 return act(label,()=>f(c[k]<max?1:-1),hint||'Puščici levo in desno za spremembo.',c[k]+unit,f)
}
function modify(){
 save();appearance();refresh()
 const r=rows[cursor];if(r)audio.say(r.label+'. '+r.value+'.','menu',current==='access'||current==='speech'||current==='welcome')
}
const describe=i=>{
 const r=rows[i];if(!r)return ''
 return r.label+'. '+(r.value?r.value+'. ':'')+(r.adjust?'Nastavitev. ':r.info?'':'Gumb. ')+(i+1)+' od '+rows.length+'. '+(r.info?'':r.hint)
}
function paint(){
 const div=$('list'),old=div.scrollTop
 div.classList.toggle('cue-list',current==='cues');div.replaceChildren()
 $('title').textContent=title;$('section').textContent=current==='welcome'?'Prvi zagon':paused?'Premor':current==='home'?courses[circuit].label+'  /  '+courses[circuit].country:'APEX 23   /   '+(names[c.profile]||'Rallycross')
 $('detail').textContent=detail;$('detail').scrollTop=0
 $('carlabel').innerHTML='<strong>'+vehicles[c.car].name+'</strong><span>#'+esc(c.num)+' &nbsp; / &nbsp; '+vehicles[c.car].power+' KM &nbsp; / &nbsp; '+(c.car===3?'V8 · RWD':c.car===4?'BOXER · AWD':'4 × 4')+'</span>'
 $('carlabel').hidden=paused||current==='results'
 rows.forEach((r,i)=>{
  const o=document.createElement('button');o.type='button';o.role='menuitem';o.tabIndex=-1;o.className='row'+(r.info?' info':'')
  o.innerHTML='<small>'+String(i+1).padStart(2,'0')+'</small><span>'+esc(r.label)+'</span>'+(r.value?'<em>'+esc(r.value)+'</em>':'')+'<b class="go">'+(r.adjust?'‹ ›':'›')+'</b>'
  o.setAttribute('aria-label',describe(i));o.onmousedown=e=>e.preventDefault()
  o.onclick=()=>{audio.wake();cursor=i;select(false);if(current!=='cues')audio.click(r.run===back?'back':'ok');r.run()}
  div.append(o)
 })
 div.scrollTop=old;select(false);renderRequired=true
}
function select(read=true){
 if(read)audio.stopPreview()
 cursor=(cursor+rows.length)%rows.length
 Array.from($('list').children).forEach((el,i)=>el.classList.toggle('chosen',cursor===i))
 const el=$('list').children[cursor];if(!el)return
 $('hint').textContent=rows[cursor].hint||'Enter za izbiro. Escape za vrnitev.'
 $('hint').scrollTop=0
 $('section').dataset.count=rows.length>5?(cursor+1)+' / '+rows.length:''
 el.scrollIntoView({block:'nearest'})
 if(read)audio.say(describe(cursor))
}
function refresh(){if(current!=='drive'){createMenu();cursor=Math.min(cursor,rows.length-1);paint()}}
function go(page,reset=false,idx=0){
 audio.stopPreview();++stereoId
 if(['welcome','home','results'].includes(page)){audio.sceneMusic('menu');save()}
 if(reset)stack=[]
 else if(current!=='drive')stack.push([current,cursor])
 current=page;cursor=idx;pressed.clear();capturing=''
 $('panel').hidden=false;$('hud').hidden=true;$('effects').hidden=true;$('toast').hidden=true
 if(page!=='garage'){garage.on=false;garage.open=false;garage.demo=false}
 else garage.demo=true
 $('list').scrollTop=0;refresh();if(!cursor)document.querySelector('main').scrollTop=0
 const intro=current==='welcome'?'Dobrodošli v igri Apeks 23. S puščicama gor in dol izberite način dostopnosti in pritisnite Enter. ':title+'. '
 audio.say(intro+(current==='welcome'?'':detail+' ')+describe(cursor),'menu',current==='welcome')
}
function back(){
 if(capturing){capturing='';refresh();return}
 if(current==='welcome'){go('quit');return}
 if(current==='home'){go('quit');return}
 if(current==='pause'){resume();return}
 if(current==='results'||current==='net'){home();return}
 const a=stack.pop()
 if(a){current='drive';go(a[0],false,a[1])}else if(paused)go('pause',true);else home()
}
function home(){
 if(race?.duel||link.active)link.send('leave')
 link.stop();setCircuit(c.circuit);race=null;paused=false;go(c.profile<0?'welcome':'home',true)
}
function profileRows(first){
 return ['Govor, slovenski sovoznik, prostorska smer in zvočni robovi.','Povečava, visok kontrast in poudarjena proga.','Polna grafika brez govornih in zvočnih navodil.'].map((h,i)=>act(names[i],()=>choose(i,first),h,c.profile===i?'Izbrano':''))
}
function edit(title,info,initial,cb,read=false,limit=12000){
 const box=$('edit');input=box.querySelector('textarea');input.readOnly=read;input.value=initial;input.maxLength=limit;input.setAttribute('aria-label',title)
 box.querySelector('h2').textContent=title;box.querySelector('p').textContent=info;box.hidden=false
 input.focus();input.select();pressed.clear();audio.say(title+'. '+info+' Enter za potrditev, Escape za preklic.')
 input.onkeydown=e=>{
  if(e.code==='Escape'||e.code==='Enter'||e.code==='NumpadEnter'){
   e.preventDefault();e.stopPropagation();const value=input.value.trim();box.hidden=true;input=null;document.body.focus();refresh()
   if(e.code!=='Escape')cb(value);else audio.say('Preklicano. '+describe(cursor))
  }
 }
}
function setText(label,k,n,ok){
 edit(label,'Vpiši do '+n+' znakov.',c[k],v=>{if(!ok.test(v)){toast('Neveljaven vnos.');return}c[k]=v;modify()},false,n)
}
function paintEdit(label,k){
 return act(label,()=>edit(label,'Vnesi šest šestnajstiških mest, na primer F F F F 0 0.',c[k].slice(1),v=>{
  if(!/^[a-f0-9]{6}$/i.test(v))return toast('Neveljavna barva.')
  c[k]='#'+v;if(k!=='edgeColor'){if(c.ink===c.paper)c.paper=c.ink==='#000000'?'#ffffff':'#000000';c.theme=6}modify()
 },false,6),'Koda barve RGB.',c[k])
}
const quick=(m)=>{mode=m;go('setup')}
function createMenu(){
 let v=vehicles[c.car],prior=c.car,track=courses[circuit];detail=''
 const changeCar=()=>{
  const group=i=>i===3?'gtColor':i===4?'stiColor':'rxColor'
  if(group(prior)!==group(c.car)){
   c[group(prior)]=c.color
   c.color=c[group(c.car)]??0
  }
 }
 const selection=sub('Proga in avto','selection',track.name+'. '+v.name+'. Bližnjica F10.')
 switch(current){
 case 'welcome':
  title='Dostopnost';detail='Izberi začetni profil. Vsako nastavitev lahko pozneje spremeniš.';rows=profileRows(true);break
 case 'home':
  title='Glavni meni';rows=[
   act('Hitra dirka',()=>quick('race'),'Ti in trije tekmeci. F10 za izbiro proge in avta.'),
   act('Prosti trening',()=>quick('free'),'Vozi brez časovne omejitve. Vadba vzvratne vožnje in ponovitev odseka.'),
   act('Vožnja na čas',()=>quick('clock'),'En merjen krog po progi brez nasprotnikov.'),
   sub('Šola vožnje','school','Izberi ovinek in ga ponavljaj od iste točke.'),
   sub('Garaža','garage','Motor, vrata, videz in tehnični podatki vozila.'),
   sub('Kariera','career','Trije izzivi, nagrade in nakup dodatnih dirkalnikov.'),
   sub('Dvoboj','net','Neposredna povezava z drugim računalnikom.'),
   sub('Moji rezultati','history','Časi, uvrstitve in analiza zadnjih voženj.'),
   sub('Nastavitve','settings','Pomoč pri vožnji, zvok, grafika, tipke in izhod za prenos.'),
   sub('Dostopnost','access','Govor, orientacija in prilagoditve prikaza.'),
   selection,sub('O igri','about'),sub('Izhod','quit','Zapri igro.')];break
 case 'setup':
  title=modes[mode];detail=track.name+'  ·  '+track.desc+'  ·  '+v.name
  rows=[act('Na start',()=>launch(mode),'Drži puščico gor za plin. Za vožnjo nazaj pri mirujočem avtu drži '+bound('reverse')+'.'),
   option('Vreme','weather',tracks,'Pri spremenljivem vremenu začne po trinajstih sekundah deževati.'),
   ...(mode==='race'?[range('Število krogov','laps',1,8,1,'')]:[]),
   sub('Pomoč pri vožnji','driver',driverState()),selection,sub('Opis proge','track'),sub('Dostopnost','access'),act('Nazaj',back)];break
 case 'selection':
  title='Proga in avto';detail='Levo ali desno spremeni izbiro. Escape jo shrani in te vrne.'
  rows=[option('Proga','circuit',courses.map(t=>t.name+' · '+t.desc),'Izbiraj s puščicama levo in desno.',null,()=>{setCircuit(c.circuit);c.lesson=0}),
    option('Avto','car',c.owned.map(i=>vehicles[i].name),'Vsa vozila iz tvoje garaže. Levo in desno za menjavo.',c.owned,changeCar),
    sub('Opis proge','track'),sub('Tehnični podatki','specs'),sub('Garaža','garage'),act('Nazaj',back)];break
 case 'track':
  title=track.name;rows=[...(circuit===2?[
   note('Izvirna proga na slovenskem Krasu. Krog meri 2.400 metrov. Pet asfaltnih ovinkov, štirje desni in en levi.'),
   note('Po 220 metrih sledi dolg, širok desni zavoj pri borovcih. Nad dolino zavij levo in nato desno. Za menjavo smeri prisluhni pozivu Zdaj.'),
   note('Po sedlu vodi pot mimo kamnoloma in kamnitih hiš. Dva desna zavoja te vrneta na ciljno ravnino.')
  ]:circuit?[
   note('Spielberg, Avstrija. Približek proge za veliko nagrado. Deset ovinkov v smeri urinega kazalca, sedem desnih in trije levi. Krog meri 4.326 metrov. Povsod asfalt.'),
   note('Prvi desni v klanec, nato dolg vzpon skozi blag levi. Upočasni že na vzponu za tesno desno lasnico. Od najnižje do najvišje točke je približno 65 metrov.'),
   note('Po spustu dvakrat desno, nato skozi dva leva v dolini. Za sedmim takoj zamenjaj smer v desno. Zadnja dva desna čez prevoj te vrneta na ciljno ravnino.')
  ]:[
   note('Približek proge iz leta 2016. Krog v smeri urinega kazalca meri 1.170 metrov. 60 odstotkov je asfalta in 40 odstotkov makadama.'),
   note('Startna ravnina. Po 100 metrih sledi dolg desni ovinek, ki preide na makadam. Drugi ovinek je oster levi, nato se proga vzpne.'),
   note('Na vrhu te čaka desna lasnica. Spustu sledi hitrejši desni ovinek, krajši makadam in asfaltna ciljna ravnina.')]),
   note('Visok, mehak ton kaže smer popravka. Nizek opozarja na rob na isti strani. Če ga slišiš levo, si preblizu levega roba.'),act('Nazaj',back)];break
 case 'school':
  title='Šola vožnje';detail=track.label+'. Izberi ovinek. Začetek je do 84 metrov pred njim.'
  rows=corners.map((o,i)=>act(o.name,()=>{c.lesson=i;launch('school')},o.hint+' Tipka '+bound('rewind')+' ponovi odsek.'))
  rows.push(selection,sub('Pomoč pri vožnji','driver',driverState()),sub('Opis proge','track'),act('Nazaj',back));break
 case 'garage':
  title='Garaža';detail=v.name+' · '+paints[c.color]+' barva, dirkalna poslikava. Številka '+c.num+'. Na steklu '+c.name+' in slovenska zastava.'
  rows=[act(garage.on?'Ugasni motor':'Zaženi motor',()=>{
   garage.on=!garage.on;if(garage.on)audio.play(c.car===3?'gtIgnition':'start','motor',.77,c.car===3?1:c.car===4?.95:1.15);refresh();toast(garage.on?'Motor teče. Drži puščico desno za plin.':'Motor ugasnjen.')
  },'Na tej postavki drži puščico desno za plin. Spusti za prosti tek.'),
  act(garage.open?'Zapri vrata':'Odpri vrata',()=>{garage.open=!garage.open;audio.play(garage.open?'open':'close','sfx',.86,1,-.28);refresh();toast(garage.open?'Vrata odprta.':'Vrata zaprta.')}),
  null,
  option('Barva','color',paints),act('Številka',()=>setText('Številka','num',2,/^[0-9]{1,2}$/),'Številka na vratih.',c.num),
  act('Ime voznika',()=>setText('Ime voznika','name',14,/^[\p{L}\p{M} .'-]{1,14}$/u),'Napis na stranskem steklu.',c.name),sub('Tehnični podatki','specs'),sub('Izbira vozila','shop'),act('Nazaj',back)]
  rows[2]=act('Poslušaj',()=>listen(1),'Puščici za menjavo položaja in zvoka.',['V kabini','Pri motorju','Pri izpuhu'][garage.view],listen);break
 case 'specs':
  title=v.name;rows=c.car===4?[
   note('Subaru Impreza WRX STi. Štirivratna športna limuzina, kanadska izvedba za leto 2005. Modra karoserija, zlate napere, odprtina na pokrovu motorja in visoko zadnje krilo.'),
   note('Spredaj je 2,5-litrski bokserski štirivaljnik s 16 ventili, turbopolnilnikom in hladilnikom polnilnega zraka. Moč 300 ameriških konjskih moči, približno 304 metrične, pri 6.000 vrtljajih. Navor približno 407 njutonmetrov pri 4.000.'),
   note('Stalni štirikolesni pogon, nastavljiv sredinski diferencial in šeststopenjski ročni menjalnik. Končno prestavno razmerje 3,9. V igri lahko vključiš samodejno prestavljanje.'),
   note('Dolžina 4.415, širina brez ogledal 1.740, višina 1.430 in medosje 2.540 milimetrov. Masa 1.504 kilograme. Rezervoar 60 litrov.'),
   note('Pnevmatike 225 skozi 45 na 17-palčnih kovanih platiščih. Zavore Brembo, spredaj 323 in zadaj 313 milimetrov. Obračalni krog 11,4 metra.'),
   note('Fizika in videz sta približka. Igra omeji hitrost na 250 kilometrov na uro. Posnetek motorja WRX STI je prirejen, letnik posnetega vozila ni potrjen.'),act('Nazaj',back)]:c.car===3?[
   note('Ferrari 458 Italia. Dvosedežni kupe. Sredinsko nameščen atmosferski bencinski motor V8 s kotom 90 stopinj. Prostornina 4.499 kubičnih centimetrov.'),
   note('570 konjskih moči pri 9.000 vrtljajih. Navor 540 njutonmetrov pri 6.000. Vrtina 94 in gib bata 81 milimetrov. Kompresijsko razmerje 12,5 proti ena.'),
   note('Pogon zadaj, sedemstopenjski menjalnik F1 z dvema sklopkama. Pravi avto ima elektronski diferencial E-Diff 3, nadzor oprijema F1-Trac in sistem ABS.'),
   note('Tovarniški podatki. Več kot 325 kilometrov na uro. Do 100 v manj kot 3,4 sekunde, do 200 v 10,4 sekunde. Z mesta 400 metrov v 11,3 sekunde in kilometer v 20,3 sekunde.'),
   note('Dolžina 4.527, širina 1.937, višina 1.213 milimetrov. Medosje 2.650, kolotek spredaj 1.672 in zadaj 1.606 milimetrov.'),
   note('Suha masa 1.380 kilogramov, masa za vožnjo 1.485 z lahkimi platišči in športnimi sedeži. 42 odstotkov teže na prednji osi in 58 na zadnji. Rezervoar 86, prtljažnik 230 litrov.'),
   note('Pnevmatike spredaj 235 skozi 35, zadaj 295 skozi 35. Platišča 20 palcev, širina spredaj 8,5 in zadaj 10,5 palca. Karbonsko keramični koluti premera 398 in 360 milimetrov.'),
   note('127 konjskih moči na liter prostornine. Suha masa na konjsko moč je 2,42 kilograma. Tovarniški čas kroga v Fioranu je minuta in 25 sekund.'),
   note('Po takratnem evropskem merilnem ciklu je poraba znašala 13,3 litra na 100 kilometrov in izpust 307 gramov ogljikovega dioksida na kilometer.'),
   note('Zavorna pot od 100 do mirovanja 32,5 metra, od 200 pa 128 metrov. V igri so fizika, prestavna razmerja, zvok in zunanja podoba približki.'),act('Nazaj',back)]:[
   note(c.car?'Izmišljen tekmovalni model na skupni osnovi.':'Različica iz leta 2018. Štirivaljni bencinski turbo motor, 1.998 kubičnih centimetrov.'),
   note(v.power+' konjskih moči. Pogon na vsa štiri kolesa. Šeststopenjski sekvenčni menjalnik. Najvišja hitrost '+v.top+' kilometrov na uro.'),
   ...(!c.car?[note('850 njutonmetrov pri 4.500 vrtljajih. Največja moč pri 6.000. Omejitev 8.000 vrtljajev na minuto. Tovarniški pospešek do sto v dveh sekundah.'),
   note('Dolžina 3.965, širina 1.850, višina 1.380 milimetrov. Platišča 17 palcev. Hod vzmetenja 300 milimetrov. Štiribatne zavore.')]:[]),
   note('Vozni model, poslikava, zvoki in grafika so prilagojeni tej igri.'),act('Nazaj',back)];break
 case 'career':
  title='Kariera';detail='Dobroimetje '+c.balance+' točk. Zmage '+c.wins+'.'
  rows=[act(stageNames[c.level],()=>launch('career'),'Za napredovanje se uvrsti med prva dva. Zmaga prinese 500 točk, drugo mesto 300, ostala 100.',(c.level+1)+' / 3'),
   note(['En krog, suha steza.','Dva kroga v dežju.','Trije krogi v spremenljivem vremenu.'][c.level]),selection,sub('Nakup vozil','shop'),sub('Pomoč pri vožnji','driver',driverState()),act('Nazaj',back)];break
 case 'shop':
  title='Vozila';detail='Dobroimetje '+c.balance+' točk. Peugeot, Ferrari in Subaru so brezplačni. Boreal in Vihar sta izmišljena.'
  rows=vehicles.map((v,i)=>act(v.name,()=>{
   if(!c.owned.includes(i)){
    if(c.balance<v.price)return toast('Premalo točk. Zberi še '+(v.price-c.balance)+'.')
    c.balance-=v.price;c.owned.push(i)
   }
   c.car=i;changeCar();save();refresh();toast('Izbrano vozilo '+v.name+'. Stanje '+c.balance+' točk.')
  },v.power+' konjskih moči. '+v.top+' kilometrov na uro. '+(c.owned.includes(i)?'Enter izbere vozilo.':'Enter kupi vozilo s točkami iz kariere.'),c.car===i?'Izbran':c.owned.includes(i)?'V garaži':v.price+' točk'))
  rows.push(act('Nazaj',back));break
 case 'settings':
  title='Nastavitve';rows=[sub('Pomoč pri vožnji','driver',driverState()),sub('Zvok in glasba','audio'),sub('Grafika in pogled','video'),sub('Upravljanje','keys'),sub('Igralni plošček in volan','controller'),sub('Prenos v živo','stream'),sub('Dostopnost','access'),act('Nazaj',back)];break
 case 'driver':
  title='Vožnja';detail=driverState()
  rows=[option('Stopnja','difficulty',['Začetnik','Napredni','Profesionalni'],'Nastavi pomoč in hitrost tekmecev. Posamezne pomoči lahko nato spremeniš.',null,()=>{
   c.autoBrake=c.difficulty===0;c.autoSteer=c.difficulty===0;c.automatic=c.difficulty<2
  }),toggle('Samodejno krmiljenje','autoSteer','Če ga izključiš, sam izbereš smer ovinka. Nastavitev Vodene puščice omogoča daljši pritisk.'),
  toggle('Samodejno zaviranje','autoBrake','Upočasni pred ovinkom glede na podlago in dež.'),toggle('Samodejni menjalnik','automatic','Med vožnjo ga preklopiš s tipko '+bound('trans')+'.'),
  toggle('Vodene puščice','keyAssist','Velja pri ročnem krmiljenju s tipkovnico. Ob pozivu Zdaj drži pravo smer. Ob Poravnaj jo spusti. Izključi za povsem ročno zavijanje.'),
  toggle('Poškodbe vozila','damage','Trki z ograjo in vozili zmanjšajo moč in lahko predrejo gumo. Za servis pritisni '+bound('repair')+'.'),
  toggle('Postopni plin','progressive','Pri ročnem zaviranju kratek pritisk doda manj plina. V ovinku moč narašča počasneje. Velja za tipkovnico.'),act('Nazaj',back)];break
 case 'access':
  title='Dostopnost';rows=[sub('Profil igralca','profiles','Ločen od pomoči pri vožnji.'),sub('Govor in branje','speech'),sub('Slabovidnost','vision'),
   toggle('Glasovni sovoznik','navigator','F4. Slovenske napovedi pred ovinki.'),
   toggle('Prostorska smer','guide','F3. Visok ton na levi pomeni, da zavij levo. Višji in hitrejši ton pomeni večji popravek.'),
   toggle('Opozorila ob robu','edge','Hitrejše brnenje pomeni bližji rob. Če ga slišiš levo, popravi v desno, in obratno.'),
   option('Konec ovinka','exitCue',['Glas in ton','Samo glas','Samo ton','Izključeno'],'Sovoznik reče Poravnaj pred izhodom. Dva naraščajoča tona na sredini označita konec. F4 vključi sovoznika.'),
   toggle('Govori podlago','sayGround','Ko je čas med navodili, sovoznik pove prehod med asfaltom in makadamom.'),
   toggle('Nasveti v ovinku','coach','Sovoznik opozori na previsoko hitrost in pri vodenih puščicah spomni na smer.'),
   toggle('Položaj tekmecev','traffic','Sovoznik sporoči bližino, razdaljo in stran. Za seznam med vožnjo pritisni '+bound('traffic')+'.'),
   sub('Zvočni znaki','cues','F9. Poslušaj vsakega posebej. Puščici gor in dol izbereta primer. Enter ga predvaja.'),
   act('Preizkus slušalk',stereo,'Najprej levi kanal, nato desni, nato smer na sredini in opozorilo ob levem robu.'),
   sub('Zvok in glasba','audio'),act('Nazaj',back)];break
 case 'cues':
  title='Zvočni znaki';detail='Puščici gor in dol za izbiro. Enter za poslušanje ali ponovitev.'
  rows=[
   ['Konec ovinka','exit','Dva tona na sredini, drugi je višji. Spusti tipko za zavijanje in po potrebi popravi smer.'],
   ['Levi rob','left','Brnenje na levi se pospešuje, ko se bližaš levemu robu. Popravi v desno.'],
   ['Desni rob','right','Brnenje na desni se pospešuje, ko se bližaš desnemu robu. Popravi v levo.'],
   ['Asfalt in makadam','gravel','Najprej gladko kotaljenje. Nato udarci kamenčkov in na koncu spet asfalt.'],
   ['Trava levo','grassL','Levi kolesi zapeljeta na travo, desni ostaneta na asfaltu. Nato se vrneš na asfalt.'],
   ['Trava desno','grassR','Desni kolesi zapeljeta na travo, levi ostaneta na asfaltu. Nato se vrneš na asfalt.'],
   ['Prostorska smer','guide','Višji ton vodi proti idealni liniji. Najprej levo, nato sredina in na koncu desno.'],
   ['Meja oprijema','grip','Naraščajoč šum pnevmatik napove zdrs. Popusti plin.'],
   ['Prehitevanje','traffic','Tekmec se približa od zadaj, te prehiti po levi in odpelje naprej. Uporabi stereo slušalke.']
  ].map(([label,id,hint])=>act(label,()=>{if(id==='traffic'&&!c.enemies||id==='grip'&&!c.tyre||['gravel','grassL','grassR'].includes(id)&&!c.groundVol)notify('Zvok je utišan. Glasnost nastavi v meniju Zvok in glasba.');else audio.preview(id)},hint))
  rows.push(sub('Zvok in glasba','audio','Ločene glasnosti smeri, roba, konca ovinka in podlage.'),act('Nazaj',back));break
 case 'profiles':
  title='Profil igralca';rows=profileRows(false);rows.push(act('Ponastavi ta profil',()=>{Object.assign(c,presets[c.profile]);modify()},'Vrne izvirne nastavitve dostopnosti za trenutni profil.'),act('Nazaj',back));break
 case 'speech':
  title='Govor';detail='Zaznano: '+([audio.info.jaws?'JAWS':'',audio.info.nvda?'NVDA':'',audio.info.voice||'Sistemski glas'].filter(Boolean).join(', '))+'.'
  rows=[toggle('Branje zaslona','speak','F2. Vpliva na menije in podatke, govor sovoznika preklopiš posebej.'),
   option('Bralnik','reader',['Samodejno','JAWS','NVDA','Glas Windows'],'Če bralnik ni dosegljiv, igra uporabi glas Windows. F2 lahko vedno znova vključiš.',readers,()=>post('refresh')),
   range('Hitrost glasu Windows','rate',75,170,5),range('Glasnost glasu Windows','voice',10,100),
   option('Hitrost in prestava','interval',['Na zahtevo','Na 5 sekund','Na 10 sekund','Na 20 sekund'],'Samodejno branje med vožnjo. Navodila imajo prednost.',[0,5,10,20]),
   act('Preizkus govora',()=>speak('Preizkus govora. Igra Apeks 23. Naslednji ovinek je desno.')),act('Nazaj',back)];break
 case 'vision':
  title='Slabovidnost'
  rows=[range('Pisava menijev','size',100,300,25),range('Merilniki in zemljevid','hud',100,300,25),toggle('Krepka pisava','bold'),
   range('Debelina obrobe','stroke',1,7,1,' pik'),range('Ozadje merilnikov','opacity',55,100,5),
   option('Barvna shema','theme',['Običajna','Bela na črni','Rumena na črni','Črna na beli','Črna na rumeni','Zelena na črni','Po meri']),
   paintEdit('Barva besedila','ink'),paintEdit('Barva ozadja','paper'),toggle('Enobarvni meni','solid'),
   toggle('Osvetljeni robovi','edges'),paintEdit('Barva robov','edgeColor'),toggle('Dirkalna linija','line','En znak pomeni pospešuj, dva pripravo in trije zaviranje.'),
   toggle('Okvirji tekmecev','outline'),toggle('Zatemnjena okolica','dim'),toggle('Manj prahu in dežja','less'),toggle('Mirujoča garaža in tribune','still','Umiri pogled v garaži in ustavi gibanje navijačev. Zvok ostane vključen.'),
   toggle('Bleščanje sonca','glare'),toggle('Tresenje kamere','shake'),sub('Grafika in pogled','video'),act('Nazaj',back)];break
 case 'audio':
  title='Zvok in glasba';rows=[
   option('Skladba','song',songNames,'House glasba s tipko '+bound('house')+'. Naslednja skladba tudi s tipko '+bound('song')+'.',null,()=>{if(!c.music)c.music=c.lastMusic}),
   range('Glasba','music',0,100,5,' %','Tudi med vožnjo. '+bound('quieter')+' stiša, '+bound('louder')+' pojača.',()=>{if(c.music)c.lastMusic=c.music}),
   range('Motor','engine'),range('Premik motorja v ovinku','turnPan',0,100,5,' %','Pri ničli ostane motor na sredini. Večji odstotek pomeni večji stereo premik v smer zavoja.'),range('Pnevmatike','tyre',0,100,5,' %','Zaviranje in zdrs pnevmatik.'),range('Podlaga','groundVol',0,100,5,' %','Kotaljenje po asfaltu, makadamu in travi.'),range('Tekmeci','enemies'),range('Okolica','amb'),range('Učinki','effects'),
   range('Navijači','fansVol'),range('Zvoki menija','uiVol'),toggle('Menjava skladb','sceneMusic','Ob vstopu v dirko in ob vrnitvi v meni se zamenja glasba. Med premorom ostane ista.'),
   range('Sovoznik','copilot',5,100),range('Prostorska smer','beacon',5,100),range('Opozorila ob robu','edgeVol',5,100),range('Konec ovinka','exitVol',5,100,5,' %','Glasnost dveh tonov na sredini. Glas nastavi pri sovozniku.'),sub('Govor','speech'),act('Nazaj',back)];break
 case 'video':
  title='Grafika';rows=[option('Kamera','cam',camNames),range('Vidno polje','fov',40,90,5,' stopinj'),toggle('Tresenje kamere','shake'),
   toggle('Bleščanje','glare'),toggle('Manj učinkov','less'),toggle('Varčna grafika','eco','Nižja ločljivost prikaza 3D za počasnejše računalnike.'),
   act('Celozaslonski način',()=>post('screen'),'Preklop s tipko F11.'),note('Zameglitev gibanja je ves čas izključena.'),act('Nazaj',back)];break
 case 'keys':
  title='Upravljanje';detail=capturing?'Pritisni želeno tipko. Escape prekliče.':'Enter začne spremembo tipke. Y je fizično pod A.'
  rows=binds.map(([id,n])=>act(n,()=>{capturing=id;refresh();speak('Pritisni tipko za '+n+'. Escape prekliče.')},'Enter za spremembo tipke.',bound(id)))
  rows.push(act('Privzete tipke',()=>{c.bindings={...basic};save();refresh();toast('Privzete tipke obnovljene.')}),act('Nazaj',back));break
 case 'controller':
  title='Krmilnik';detail=pad?'Povezano. '+pad.id:'Za zaznavo pritisni gumb na priklopljenem krmilniku.'
  rows=[note('Plošček. Leva ročica zavija. Desni sprožilec doda plin, levi zavira. Ramenska gumba prestavljata. A potrdi, B gre nazaj, X vključi vzvratno, Y je ročna zavora.'),
   toggle('Vibracije','vibration'),toggle('Način za volan','wheel','Deluje pri volanih, ki se prikažejo kot igralni krmilnik. Osi šteješ od nič.'),
   range('Os volana','turnAxis',0,11,1,''),range('Os plina','gasAxis',0,11,1,''),range('Os zavore','brakeAxis',0,11,1,''),toggle('Obrni pedala','invert'),
   act('Preberi položaje osi',()=>toast(pad?Array.from(pad.axes,(x,i)=>'Os '+i+', '+Math.round(x*100)).join('. '):'Ni krmilnika.')),act('Nazaj',back)];break
 case 'stream':
  title='Prenos v živo';detail='Za občinstvo lahko podvojiš zvok dirke na ločen izhod brez govora in usmerjanja.'
  rows=[note('V programu za prenos zajemi sliko okna igre in samo dodatni zvočni izhod. Izberi drug izhod od svojih slušalk, na primer virtualni kabel. Igra sama nikamor ne oddaja.'),
   act('Izključi drugi izhod',()=>{audio.stream(-1);feed=-1;refresh();toast('Drugi izhod izključen.')}),...audio.devices.map((d,i)=>act(d,()=>{feed=i;audio.stream(i)},'Enter začne dodatno predvajanje. Ob izhodu iz igre se ustavi.',audio.device===d?'Aktiven':'')),act('Nazaj',back)];break
 case 'help':
  title='Pomoč';detail='S puščicama izberi vrstico. Page Up in Page Down pomikata besedilo.'
  rows=[note('V meniju izbiraj gor in dol. Levo in desno spremenita vrednost. Enter potrdi. Med vožnjo je Escape premor.'),
   note('Visok ton pomeni smer vožnje. Nizko brnenje označi nevarni rob. Če slišiš visok ton levo, zavij levo. Nizek na levi pomeni popravi v desno.'),
   note('F10 pred vožnjo odpre izbiro proge in avta. Pri ročnem krmiljenju z vodenimi puščicami ob besedi Zdaj drži napovedano smer do poziva Poravnaj. Brez vodenih puščic uporabljaj kratke pritiske.'),
   note('Poravnaj pomeni, da se ovinek izteka. Dva naraščajoča tona na sredini označita konec ovinka. S F9 lahko poslušaš posamezne zvočne znake.'),
   note('V ovinku s kratkimi pritiski ohranjaj hitrost. Ob pozivu Spusti plin spusti tipko. Z glasnejšim šumom gum se bližaš meji oprijema.'),
   note(bound('traffic')+' pove položaj tekmecev. Ob predrti gumi pritisni '+bound('repair')+' za servis. Servis traja štiri sekunde v treningu in šoli, drugod osem.'),
   note('Za vzvratno vožnjo drži '+bound('reverse')+'. Pri hitrosti najprej zavira. Ob spustu se ustavi in vrne v prvo prestavo.'),
   note('F1 pomoč. F2 govor. F3 smer. F4 sovoznik. F5 kontrast. F6 profil. F7 ponovi. F8 preberi zaslon. F9 zvočni znaki. F10 proga in avto. F11 cel zaslon.'),
   ...binds.map(([k,n])=>note(bound(k)+'. '+n+'.')),act('Nazaj',back)];break
 case 'pause':
  title='Premor';detail=race?modes[race.mode]+'  ·  '+race.speed+' km/h  ·  '+race.surface:''
  rows=[act('Nadaljuj',resume),sub('Pomoč','help'),sub('Nastavitve','settings'),sub('Dostopnost','access'),
   act('Preberi stanje',()=>speak(race.status)),...(!race.duel?[act('Začni znova',()=>launch(race.mode))]:[]),act('Končaj vožnjo',home)];break
 case 'results':
  title=race.school?'Konec vaje':'Cilj';detail=result.head
  rows=[...result.lines.map(note),...(race.duel?[note(duelStatus)]:[act('Ponovi vožnjo',()=>launch(race.mode))]),...(race.school?[act('Naslednji ovinek',()=>{c.lesson=(c.lesson+1)%corners.length;launch('school')})]:[]),act('Glavni meni',home)];break
 case 'history':
  title='Moji rezultati';detail=c.history.length?'Zadnjih '+c.history.length+' voženj.':'Prvi čas dosežeš z vožnjo na čas ali dirko.'
  rows=c.history.map(t=>act(t.head,()=>{result=t;go('review')},'Enter prebere analizo.'));rows.push(act('Nazaj',back));break
 case 'review':
  title='Analiza';detail=result.head;rows=[...result.lines.map(note),act('Nazaj',back)];break
 case 'net':
  title='Dvoboj';detail=duelStatus||'Dva voznika, dva kroga po suhem. Gostitelj izračuna trke.'
  rows=networkMenu();break
 case 'about':
  title='APEX 23';detail='Rallycross  ·  Windows  ·  Demo 0.5.1'
  rows=[note('Izvirna igra za Miho. Prostorski zvok, slovenski sovoznik in prikaz v treh razsežnostih.'),
   note('Zunanja podoba je lastna interpretacija. Med predlogami so Peugeot 208 WRX, Ferrari 458 Italia, Subaru Impreza WRX STi, Lydden Hill in Red Bull Ring. Kraški krog je izmišljen. Igra ni uradni izdelek proizvajalca ali dirkališča.'),
   note('Glasba MintoDog, cynicmusic, sdacfn in Of Far Different Nature. Učinki s Freesound so pod licenco CC0. Prirejen posnetek Ferrarija iz Goodwooda, avtor Edvvc, licenca CC BY-SA 3.0. Zvok Subaruja je priredba posnetka Hungarian Supercar Spotters, CC BY 3.0. Celoten seznam je v datoteki Posnetki v mapi igre.'),note('Pogon prikaza Three.js in Microsoft WebView2. Podatki o vožnjah se shranjujejo na tem računalniku.'),act('Nazaj',back)];break
 case 'quit':
  title='Zapri igro?';rows=[act('Nadaljuj',back),act('Izhod',()=>{save();audio.stopSpeech();link.stop();post('exit');if(!window.chrome?.webview)window.close()})];break
 }
}
function driverState(){return (c.automatic?'Samodejno':'Ročno')+' prestavljanje. Krmiljenje '+(c.autoSteer?'samodejno':c.keyAssist?'ročno z vodenimi puščicami':'ročno')+'. Zaviranje '+(c.autoBrake?'s pomočjo':'ročno')+'.'}
function listen(d){garage.view=(garage.view+d+3)%3;modify()}
let stereoId=0
function stereo(){
 const id=++stereoId
 audio.stopSpeech()
 ;[-1,1,0,-1].forEach((p,i)=>setTimeout(()=>{if(id===stereoId&&current==='access'){if(i===3)audio.edgePulse(-1,1);else audio.tone(870,.67,.242,p,'assist',651)}},1000*i))
}
audio.streamState=ok=>{if(!ok)feed=-1;refresh();toast(ok?'Drugi izhod vključen.':'Zvočni izhod ni na voljo.')}
function netMsg(text){duelStatus=text;if(current==='net'||current==='results'){refresh();audio.say(text)}}
function networkMenu(){
 if(link.active)return [
  act(link.me?'Čakam tekmeca':'Pripravljen',()=>{link.me=true;link.send('ready|'+circuit+'|'+c.car);startBoth()},'Gostitelj določi progo. Oba voznika potrdita pripravljenost.'),
  act('Prekini povezavo',home)]
 const newCode=async data=>{
  if(peerBusy)return;peerBusy=true
  netMsg('Pripravljam kodo.')
  try{const code=await link.open(link.lan,data);if(code&&current==='net')showCode()}
  catch{link.stop();netMsg('Neveljavna koda ali povezava ni mogoča.')}
  finally{peerBusy=false}
 }
 function showCode(){
  netMsg(link.host?'Pošlji povabilo in prilepi odgovor.':'Pošlji odgovor prijatelju in počakaj.')
  edit(link.host?'Povabilo':'Odgovor','Koda je označena. S Control C jo kopiraj in jo zasebno deli s soigralcem.',link.code,()=>audio.say(detail),true)
 }
 return [
  note('Namenjeno prijatelju, ki mu zaupaš. Povabilo in neposredna povezava lahko razkrijeta naslov IP. Če izbereš internet, igra ob povezovanju uporabi Googlov strežnik STUN. Nekatera omrežja ne dovolijo neposredne povezave.'),
  act('Omrežje',()=>{link.stop();link.lan=!link.lan;modify()},'Izberi domače omrežje ali internet.',link.lan?'Domače':'Internet'),
  act('Ustvari povabilo',()=>newCode(''),'Prvi igralec ustvari in pošlje kodo.'),
  act('Sprejmi povabilo',()=>edit('Prejeto povabilo','Prilepi ga s Control V.', '',v=>newCode(v)),'Drugi igralec prilepi povabilo in ustvari odgovor.'),
  ...(link.host&&link.code?[act('Vnesi odgovor',()=>edit('Odgovor soigralca','Prilepi kodo soigralca s Control V.','',async v=>{
   try{await link.accept(v);netMsg('Vzpostavljam povezavo.')}catch{netMsg('Odgovor ni veljaven.')}
  }))]:[]),...(link.code?[act('Znova pokaži kodo',showCode)]:[]),act('Nazaj',home)]
}
function network(k,data){
 if(k==='impact'&&active())race.receiveImpact(data)
 if(k==='connected')netMsg('Povezano. Ko sta oba pripravljena, se začne odštevanje.')
 if(k==='ready')startBoth()
 if(k==='go'&&!link.host&&link.me&&link.active&&!race){setCircuit(link.remoteCircuit);launch('duel')}
 if(k==='pause'&&active()&&race.duel)pause(false)
 if(k==='resume'&&paused&&race?.duel)resume(false)
 if(k==='lost'||k==='leave'){
  if(race?.duel&&!race.done){home();toast('Dvoboj prekinjen.')}
  else netMsg('Povezava končana.')
 }
}
function startBoth(){
 if(link.me&&link.them&&link.host&&!race){link.send('go');launch('duel')}
 else netMsg(link.me?'Čakam pripravljenost soigralca.':'Soigralec je pripravljen.')
}
function launch(m){
 mode=m;pressed.clear();stack=[];paused=false;garage.on=false;garage.open=false;garage.demo=false
 $('panel').hidden=true;$('hud').hidden=false;$('effects').hidden=false;$('toast').hidden=true
 current='drive'
 audio.sceneMusic('race');save();audio.wake()
 race=new Race(c,m,audio,link,vibrate)
 race.repairKey=bound('repair')
 // Prepare the windshield, steering wheel and text on the 2D layer before the countdown.
 dashboard(race,{...c,cam:1},0)
 dashboard(race,c,0)
 if(renderer&&graphics){
  try{renderer.race(c,race,0,0)}catch(e){fallback(e)}
 }
 last=performance.now();carry=0
}
function pause(send=true){
 if(!active())return
 if(race.duel&&send)link.send('pause')
 paused=true;pressed.clear();go('pause',true)
}
function resume(send=true){
 if(!race||race.done)return home()
 if(race.duel&&send)link.send('resume')
 stack=[];current='drive';paused=false;pressed.clear()
 $('panel').hidden=true;$('hud').hidden=false;$('effects').hidden=false;$('toast').hidden=true
 race.repairKey=bound('repair');last=performance.now();audio.say(race.p.service?race.status:race.p.puncture?race.flatMessage:'Nadaljuj.')
}
function finish(){
 const g=race
 let lines=[],head=modes[g.mode]+'. '+courses[circuit].label+'. '+(g.school?corners[c.lesson].name+'. ':g.ai.length&&!g.duel?'Mesto '+g.rank+' od 4. ':'')+fmt(g.time+g.penalty)
 if(g.career){
  const n=g.rank===1?500:g.rank===2?300:100
  c.balance+=n;if(g.rank===1)c.wins++
  if(g.rank<=2){c.level=(c.level+1)%3;lines.push(c.level?'Napreduješ v izziv '+stageNames[c.level]+'.':'Prvenstvo je končano. Začenjaš novo sezono.')}
  lines.push('Osvojene točke '+n+'. Dobroimetje '+c.balance+'.')
 }
 if(g.duel)duelStatus=duelResult()
 if(!g.school)lines.push('Najboljši krog '+seconds(g.best)+'. Največja hitrost '+g.max+' kilometrov na uro.')
 else lines.push('Odsek si prevozil v '+seconds(g.elapsed)+'. Največja hitrost '+g.max+' kilometrov na uro.')
 lines.push('Trki: '+g.hits+'. Poškodbe: '+Math.round(g.p.damage)+' odstotkov. Časovni pribitek: '+g.penalty+' sekund.')
 if(g.serviceTime)lines.push('Na servisu '+g.serviceTime+' '+(g.serviceTime===4?'sekunde':'sekund')+'. Čas je že vštet v rezultat.')
 lines.push(g.lost>.13?'V ovinku '+g.worst+' si bil '+seconds(g.lost)+' nad priporočeno hitrostjo. Naslednjič zaviraj prej.':g.hits?'Za čistejšo vožnjo spremljaj nizki zvok roba in popravi smer stran od njega.':'V ovinkih si dobro prilagodil hitrost. Poskusi še z manj pomoči.')
 lines.push(vehicles[c.car].name+'. '+tracks[g.weather]+'. '+driverState())
 result={head,lines}
 c.history.unshift(result);c.history=c.history.slice(0,20);save();go('results',true)
}
function duelResult(){
 return link.other.time?('Soigralec '+fmt(link.other.time)+'. '+(race.time+race.penalty<link.other.time?'Zmaga!':'Cilj je prvi prevozil soigralec.')):'Čakam čas drugega voznika.'
}
function all(){
 if(active())return race.status
 return ['Apeks 23. Rallycross. '+courses[circuit].name+'.',title,detail,vehicles[c.car].name+' številka '+c.num+', '+vehicles[c.car].power+' konjskih moči, '+(c.car===3?'zadnji pogon.':'štirikolesni pogon.'),...rows.map((r,i)=>(i===cursor?'Izbrano. ':'')+describe(i)), 'Puščici za izbiro. Enter potrdi. Escape nazaj. F1 pomoč. F2 govor.'].join(' ')
}
function special(k){
 if(k==='F1'){
  if(current==='help')back()
  else if(current==='welcome')speak(all())
  else{if(active())pause();go('help')}
 }else if(k==='F9'){
  if(current==='cues')back()
  else{if(active())pause();go('cues')}
 }else if(k==='F2'){
  c.speak=!c.speak;save();if(!active())refresh()
  if(c.speak)notify('Govor vključen. '+(active()?race.place:describe(cursor)))
  else notify('Govor izključen. F2 za vklop.')
 }else if(k==='F3'||k==='F4'){
  const prop=k==='F3'?'guide':'navigator';c[prop]=!c[prop];save();refresh();notify((k==='F3'?'Prostorska smer. ':'Sovoznik. ')+on(c[prop]))
 }else if(k==='F5'){
  c.theme=c.theme?0:2;appearance();save();refresh();notify('Visok kontrast. '+on(c.theme))
 }else if(k==='F6'&&c.profile>=0)choose((c.profile+1)%3)
 else if(k==='F7')speak(audio.last||all())
 else if(k==='F8')speak(all())
 else if(k==='F10'&&c.profile>=0&&!race&&!link.active&&!peerBusy&&current!=='net'&&current!=='selection'){audio.click();go('selection')}
 else if(k==='F11')post('screen')
 else return false
 return true
}
let volumeTimer
function setMusic(delta){
 const next=clamp(c.music+delta,0,100)
 if(c.music)c.lastMusic=c.music
 c.music=next
 if(next)c.lastMusic=next
 save();refresh()
 volumeHeld=performance.now()
 const msg='Glasba '+c.music+' %.'
 toast(msg,false,true);clearTimeout(volumeTimer)
 const announce=()=>{
  if(!c.speak||performance.now()-volumeHeld>3800)return
  if(active()&&audio.pilotNow&&audio.off>audio.ctx.currentTime){volumeTimer=setTimeout(announce,140);return}
  audio.say(msg,'level')
 }
 volumeTimer=setTimeout(announce,220)
}
function action(k){
 if(current==='cues')audio.stopPreview()
 if(current==='access')++stereoId
 if(special(k))return
 if((active()||k==='Period'||k==='Comma')&&(k===c.bindings.quieter||k===c.bindings.louder)){
  setMusic(k===c.bindings.quieter?-5:5);return
 }
 clearTimeout(volumeTimer)
 if(k==='Escape'){audio.click('back');active()?pause():back();return}
 if(!active()){
  if(k==='Home'||k==='End'){cursor=k==='Home'?0:rows.length-1;audio.click(k==='Home'?'up':'down');select();return}
  if(k==='ArrowDown'||k==='ArrowUp'){cursor+=k==='ArrowDown'?1:-1;audio.click(k==='ArrowDown'?'down':'up');select();return}
  if(k==='PageUp'||k==='PageDown'){
   const el=c.size>=225?document.querySelector('main'):$('list')
   el.scrollBy(0,(k==='PageUp'?-1:1)*el.clientHeight*.78);return
  }
  if(k==='ArrowLeft'||k==='ArrowRight'){if(rows[cursor]?.adjust){audio.click(k==='ArrowLeft'?'left':'right');rows[cursor].adjust(k==='ArrowLeft'?-1:1)}return}
  if(['Enter','Space','NumpadEnter'].includes(k)){if(current!=='cues')audio.click(rows[cursor]?.run===back?'back':'ok');rows[cursor]?.run();return}
 }
 const a=Object.keys(c.bindings).find(id=>c.bindings[id]===k)
 if(a==='mute'||a==='song'||a==='house'){ 
  if(a==='song'||a==='house'){c.song=a==='house'?([1,2,3,4,9,10][([1,2,3,4,9,10].indexOf(c.song)+1)%6]):(c.song+1)%songNames.length;if(!c.music)c.music=c.lastMusic}
  else if(c.music){c.lastMusic=c.music;c.music=0}else c.music=c.lastMusic||35
  save();refresh();toast(c.music?songNames[c.song]:'Glasba izključena.');return
 }
 if(!active())return
 switch(a){
  case 'traffic':toast(race.reportTraffic(),true);break
  case 'speed':speak(race.speed+' kilometrov na uro.');break
  case 'where':speak(race.place);break
  case 'gear':speak(race.gears);break
  case 'read':speak(race.status);break
  case 'note':speak(race.nav);break
  case 'up':case 'down':race.shift(a==='up'?1:-1);save();break
  case 'trans':c.automatic=!c.automatic;toast(c.automatic?'Samodejno prestavljanje.':'Ročno prestavljanje.');save();break
  case 'camera':c.cam=(c.cam+1)%3;toast(camNames[c.cam]);save();break
  case 'reset':race.reset();break
  case 'repair':race.service();break
  case 'rewind':race.rewindCar();break
 }
}
document.addEventListener('keydown',e=>{
 if(input||e.altKey||e.ctrlKey||e.metaKey)return
 let k=e.code
 if(!k)return
 e.preventDefault();audio.wake()
 if(capturing){
  if(e.repeat)return
  if(k==='Escape'){capturing='';refresh();audio.say('Preklicano.');return}
  if(!/^(Key[A-Z]|Digit[0-9]|Space|Arrow(Left|Right|Up|Down)|Numpad[0-9]|Shift(Left|Right)|Comma|Period|Minus|Equal)$/.test(k))return toast('Izberi črko, številko, puščico, preslednico ali dvigalko.')
  let taken=Object.keys(c.bindings).find(n=>c.bindings[n]===k)
  if(taken)c.bindings[taken]=c.bindings[capturing]
  c.bindings[capturing]=k;capturing='';save();refresh();speak(describe(cursor)+(taken?' Tipki sta zamenjani.':''));return
 }
 pressed.add(k)
 if(e.repeat){
  if(k===c.bindings.quieter||k===c.bindings.louder){if(performance.now()-volumeHeld<132)return}
  else if(active()||!k.startsWith('Arrow'))return
 }
 action(k)
})
document.addEventListener('keyup',e=>pressed.delete(e.code))
window.addEventListener('blur',()=>{pressed.clear();if(active())pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active())pause()})
window.addEventListener('resize',()=>renderRequired=true)
function vibrate(power,duration){
 if(c.vibration&&pad?.vibrationActuator?.playEffect)pad.vibrationActuator.playEffect('dual-rumble',{duration,strongMagnitude:power,weakMagnitude:power*.53}).catch(()=>{})
}
function pollPad(){
 let now=navigator.getGamepads?.()
 if(!now)return
 let prev=pad;pad=Array.from(now).find(p=>p?.connected)||null
 if(!pad){oldButtons=[];return}
 if(!prev&&current==='controller')refresh()
 const btns=pad.buttons.map(x=>x.pressed)
 btns.forEach((v,i)=>{
  if(!v||oldButtons[i])return
  const k=active()?({4:c.bindings.down,5:c.bindings.up,9:'Escape',0:c.bindings.camera,1:c.bindings.reset,8:c.bindings.where})[i]:({0:'Enter',1:'Escape',9:'Enter',12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight'})[i]
  if(k){audio.wake();action(k)}
 })
 oldButtons=btns
}
const down=id=>pressed.has(c.bindings[id])
function controls(){
 let p=pad,axis=p?.axes[c.wheel?c.turnAxis:0]||0
 const analog=(i,j)=>c.wheel?p?.axes[j]===undefined?0:clamp((1+p.axes[j]*(c.invert?-1:1))/2):p?.buttons[i]?.value||0
 return {keys:down('right')||down('left')||!p||Math.abs(axis)<.114&&!c.wheel,steer:down('right')?1:down('left')?-1:Math.abs(axis)<.114?0:axis,
  keyGas:down('gas'),gas:down('gas')?1:analog(7,c.gasAxis),brake:down('brake')?1:analog(6,c.brakeAxis),rev:down('reverse')||!!p?.buttons[2]?.pressed,
  hand:down('hand')||p?.buttons[3]?.pressed?1:0}
}
function fallback(e){
 graphics=false;console.error(e);notify('Prikaz 3D ni dosegljiv. Zvočna vožnja in meniji so na voljo.')
}
let last=performance.now(),carry=0,frameCount=0,frameSum=0,menuAt=0
function frame(t){
 const dt=clamp((t-last)/1000,0,.135),tm=t/1000;last=t
 if(!input)pollPad()
 const driving=active()
 if(driving){
  carry+=dt
  const u=controls()
  while(carry>=1/120){race.step(u,1/120);carry-=1/120}
  if(race.done)finish()
  else{
   dashboard(race,c,tm)
   if(graphics)try{renderer.race(c,race,tm,dt)}catch(e){fallback(e)}
   frameSum+=dt;frameCount++
   if(frameCount>=85){
    if(frameSum/frameCount>1/46&&renderer?.res>.76)renderer.res*=.865
    frameSum=0;frameCount=0
   }
  }
 }else{
  if(race?.duel&&race.done&&link.other.time&&duelStatus!==duelResult()&&current==='results')netMsg(duelResult())
  if(garage.on){
   garage.gas=(current==='garage'&&cursor===0&&pressed.has('ArrowRight'))||down('gas')?1:0
   garage.rpm=clamp(garage.rpm+dt*(garage.gas?7330:-4610),c.car===4?920:1200,(vehicles[c.car].redline||8000)-5)
  }else{garage.rpm=c.car===4?920:1200;garage.gas=0}
  if(graphics&&(renderRequired||(!c.still&&t-menuAt>50&&!document.hidden))){
   try{renderer.menu(c,garage,tm);menuAt=t;renderRequired=false}catch(e){fallback(e)}
  }
 }
 audio.update(active(),race,garage,paused,current==='results')
 requestAnimationFrame(frame)
}
function init(){
 document.body.focus();appearance();audio.wake()
 try{renderer=new Renderer($('scene'))}catch(e){fallback(e)}
 go(c.profile<0?'welcome':'home',true)
 requestAnimationFrame(frame)
}
init()

