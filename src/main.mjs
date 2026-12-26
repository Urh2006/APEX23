import {AudioMix,songNames,post} from './audio.mjs'
import {Renderer} from './view.mjs'
import {vehicles,defaultVehicleId,getVehicle,starterVehicleIds,vehicleText} from './vehicles.mjs'
import {lineUp,advances} from './rivals.mjs'
import {STORAGE_KEY,GARAGE10_KEY,PREVIOUS_STORAGE_KEY,LEGACY_STORAGE_KEY,defaultCarColors,loadStoredProfile,selectVehicle,setVehicleColor,buyOrSelectVehicle} from './profile.mjs'
import {corners,L,clamp,courses,circuit,setCircuit} from './track.mjs'
import {Race,dashboard,fmt,tracks,modes,camNames,stageNames,keyLabels} from './race.mjs'
import {Link} from './peer.mjs'
import {t,list,LANGUAGES,setLanguage,getLanguage,detectLanguage} from './i18n.mjs'
import {resultData,resultText,driverText} from './results.mjs'
const $=s=>document.getElementById(s)
const key=STORAGE_KEY
const GAME_VERSION='Demo 0.12.0'
const profileName=i=>i>=0&&i<3?t('profile.'+i):''
const presets=[
 {speak:true,navigator:true,coach:true,traffic:true,exitCue:0,sayGround:true,guide:true,edge:true,size:100,hud:100,theme:0,edges:false,line:false,outline:false,dim:false,still:false,glare:true,shake:true,less:false,solid:false,bold:false,stroke:2},
 {speak:true,navigator:true,coach:true,traffic:true,exitCue:0,sayGround:true,guide:false,edge:true,size:150,hud:150,theme:2,edges:true,line:true,outline:true,dim:true,still:true,glare:false,shake:false,less:true,solid:true,bold:true,stroke:4},
 {speak:false,navigator:false,coach:false,traffic:false,exitCue:0,sayGround:false,guide:false,edge:false,size:100,hud:100,theme:0,edges:false,line:false,outline:false,dim:false,still:false,glare:true,shake:true,less:false,solid:false,bold:false,stroke:2}
]
// [id, action name, default key]. The name is read from the language catalog (bind.<id>).
const binds=[
 ['gas','ArrowUp'],['brake','ArrowDown'],['left','ArrowLeft'],['right','ArrowRight'],
 ['up','KeyA'],['down','KeyZ'],['reverse','KeyV'],['hand','Space'],
 ['traffic','KeyT'],['speed','KeyS'],['gear','KeyD'],['where','KeyF'],['camera','KeyC'],
 ['reset','KeyR'],['repair','KeyP'],['horn','KeyK'],['rewind','KeyB'],['trans','KeyG'],
 ['quieter','Comma'],['louder','Period'],['mute','KeyM'],['song','KeyN'],['house','KeyH'],['note','KeyO'],['read','KeyI']
].map(([id,k])=>[id,'',k])
const actionName=id=>t('bind.'+id)
const basic=Object.fromEntries(binds.map(([id,n,k])=>[id,k]))
const blank={...presets[0],lang:detectLanguage(globalThis.navigator?.languages||[]),voiceNames:{},profile:-1,circuit:0,keyAssist:true,progressive:true,uiVol:65,fansVol:65,hornVol:45,opponents:3,sceneMusic:true,custom:[],color:0,carColors:defaultCarColors(),num:'23',name:'Miha',car:defaultVehicleId,owned:starterVehicleIds(),level:0,wins:0,balance:0,reader:'auto',
 engine:74,turnPan:60,tyre:67,groundVol:70,edgeVol:90,exitVol:78,enemies:46,carHornVol:55,voice:96,copilot:100,amb:64,effects:72,music:45,lastMusic:45,song:0,beacon:74,rate:115,
 interval:0,automatic:true,autoBrake:true,autoSteer:true,difficulty:0,laps:3,weather:0,damage:true,cam:0,fov:57,eco:false,opacity:95,
 edgeColor:'#f6ff19',ink:'#ffffff',paper:'#132236',history:[],bindings:{...basic},lesson:0,vibration:true,wheel:false,turnAxis:0,gasAxis:2,brakeAxis:3,invert:true}
let storage=null
try{storage=localStorage}catch{}
let firstStart=true
try{firstStart=![STORAGE_KEY,GARAGE10_KEY,PREVIOUS_STORAGE_KEY,LEGACY_STORAGE_KEY].some(k=>storage?.getItem(k))}catch{}
let c=loadStoredProfile(storage,blank,binds,basic)
setLanguage(c.lang);c.lang=getLanguage()
// Show the startup screen in the profile's language while init waits for the host, voices and keyboard.
document.documentElement.lang=getLanguage();$('title').textContent=t('ui.loading');staticText()
setCircuit(c.circuit);c.circuit=circuit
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
// Letter keys follow the active keyboard layout when Windows reports it (QWERTZ puts Y on KeyZ).
// Without a reported layout, Slovenian and German assume their usual QWERTZ keyboard.
let layout=null
const readLayout=()=>Promise.resolve(navigator.keyboard?.getLayoutMap?.()).then(m=>{if(m)layout=m}).catch(()=>{})
const layoutReady=readLayout()
// Characters some layouts print on the punctuation keys the game lets players bind.
const charNames={'-':'key.Minus','=':'key.Equal',',':'key.Comma','.':'key.Period','+':'key.plus',"'":'key.apostrophe'}
const keyName=k=>{
 k=String(k)
 const local=layout?.get(k)
 // A letter printed on the key wins (Č on a Slovenian Semicolon key), then a known punctuation name.
 if(local&&/^\p{L}$/u.test(local))return local.toLocaleUpperCase(getLanguage())
 if(local&&charNames[local]&&!/^Arrow|^Numpad|^Shift|^Space/.test(k))return t(charNames[local])
 const named=t('key.'+k);if(named!=='key.'+k)return named
 if(/^Numpad\d$/.test(k))return t('key.numpad',{n:k.slice(6)})
 if(local&&/^Key|^Digit/.test(k))return local.toLocaleUpperCase(getLanguage())
 if(!layout&&(getLanguage()==='sl'||getLanguage()==='de')&&(k==='KeyZ'||k==='KeyY'))return k==='KeyZ'?'Y':'Z'
 return k.replace(/^Key|^Digit/,'')
}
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
 if(first){go('home',true);if(!c.speak)notify(t('profile.sightedFirst'))}
 else {refresh();notify(t('profile.switched.'+n,{state:on(c.speak).toLocaleLowerCase(getLanguage())}))}
}
function on(b){return t(b?'state.on':'state.off')}
function act(label,run,hint='',value='',adjust=null){return {label,run,hint,value:String(value),adjust}}
const note=label=>({...act(label,()=>speak(label),t('ui.noteHint')),info:true})
const sub=(label,k,hint='')=>act(label,()=>go(k),hint)
function option(label,key,list,hint='',values=null,change=null){
 const options=values||list.map((_,n)=>n)
 let i=options.indexOf(c[key]);if(i<0)i=0
 const f=d=>{c[key]=options[(i+d+options.length)%options.length];if(change)change();modify()}
 return act(label,()=>f(1),hint||t('ui.optionHint'),list[i],f)
}
function toggle(label,k,hint='',cb=null){return option(label,k,[t('state.off'),t('state.on')],hint,[false,true],cb)}
// unit is a suffix such as ' %' or a function that words the whole value, for example with plural forms.
function range(label,k,min=0,max=100,step=5,unit=' %',hint='',cb=null){
 const f=d=>{c[k]=clamp(c[k]+d*step,min,max);if(cb)cb();modify()}
 return act(label,()=>f(c[k]<max?1:-1),hint||t('ui.rangeHint'),typeof unit==='function'?unit(c[k]):c[k]+unit,f)
}
let afterChange=''
function modify(){
 save();appearance();refresh()
 const extra=afterChange?' '+afterChange:'';afterChange=''
 const r=rows[cursor];if(r)audio.say(r.label+'. '+r.value+'.'+extra,'menu',current==='access'||current==='speech'||current==='welcome')
}
const describe=i=>{
 const r=rows[i];if(!r)return ''
 return [/[.!?]$/.test(r.label)?r.label:r.label+'.',r.value?r.value+'.':'',r.adjust?t('ui.setting'):r.info?'':t('ui.button'),t('ui.position',{i:i+1,n:rows.length}),r.info?'':r.hint].filter(Boolean).join(' ')
}
function paint(){
 const div=$('list'),old=div.scrollTop
 div.classList.toggle('cue-list',current==='cues');div.replaceChildren()
 $('title').textContent=title;$('section').textContent=current==='welcome'?t('section.welcome'):paused?t('section.pause'):current==='home'?courses[circuit].label+'  /  '+courses[circuit].country:'APEX 23   /   '+(profileName(c.profile)||'Rallycross')
 $('detail').textContent=detail;$('detail').scrollTop=0
 const activeVehicle=getVehicle(c.car)
 $('carlabel').innerHTML='<strong>'+esc(activeVehicle.name)+'</strong><span>#'+esc(c.num)+' &nbsp; / &nbsp; '+activeVehicle.power+' '+t('unit.hpShort')+' &nbsp; / &nbsp; '+esc(activeVehicle.meta.badge)+'</span>'
 $('carlabel').hidden=paused||current==='results'
 rows.forEach((r,i)=>{
  const o=document.createElement('button');o.type='button';o.role='menuitem';o.tabIndex=-1;o.className='row'+(r.info?' info':'')
  o.innerHTML='<small>'+String(i+1).padStart(2,'0')+'</small><span>'+esc(r.label)+'</span>'+(r.value?'<em>'+esc(r.value)+'</em>':'')+'<b class="go">'+(r.adjust?'‹ ›':'›')+'</b>'
  o.setAttribute('aria-label',describe(i));o.onmousedown=e=>e.preventDefault()
  o.onclick=()=>{audio.wake();cursor=i;select(false);activateRow(r)}
  div.append(o)
 })
 div.scrollTop=old;select(false);renderRequired=true
}
function select(read=true){
 if(read)audio.stopPreview()
 cursor=(cursor+rows.length)%rows.length
 Array.from($('list').children).forEach((el,i)=>el.classList.toggle('chosen',cursor===i))
 const el=$('list').children[cursor];if(!el)return
 $('hint').textContent=rows[cursor].hint||t('ui.selectHint')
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
 const intro=current==='welcome'?t('welcome.intro')+' ':title+'. '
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
 return [0,1,2].map(i=>act(profileName(i),()=>choose(i,first),t('profile.hint.'+i),c.profile===i?t('state.selected'):''))
}
// Language is offered first on the welcome screen and in settings. Changing it rebuilds every text at once.
function languageRow(){
 return option(t('language.label'),'lang',LANGUAGES.map(l=>l.name),t('language.hint'),LANGUAGES.map(l=>l.id),()=>{
  setLanguage(c.lang);document.documentElement.lang=getLanguage();staticText();audio.languageChanged();noteMissingVoice()
  // Texts built earlier with key names, the last race call or from the duel keep the old language otherwise.
  keyLabels.gas=bound('gas');keyLabels.rewind=bound('rewind');if(race){race.repairKey=bound('repair');race.say=''}
  if(!race?.duel)duelStatus=''
 })
}
// The Windows voice is chosen per language, so a voice picked for English never reads Slovenian.
function voiceRow(){
 const lang=getLanguage(),voices=audio.voiceChoices(),options=['',...voices.map(v=>v.name)]
 const chosen=audio.chosenVoice()
 let i=options.indexOf(chosen);const gone=i<0&&!!chosen;if(i<0)i=0
 const f=d=>{c.voiceNames={...c.voiceNames,[lang]:options[(i+d+options.length)%options.length]};audio.languageChanged();noteMissingVoice();modify()}
 const v=voices[i-1]
 // A chosen voice that is not installed or failed in this session stays saved for the next start, but the row says it is unavailable.
 return act(t('speech.voice'),()=>f(1),t('speech.voiceHint'),gone?t('speech.unavailable',{voice:chosen}):!v?t('speech.voiceAuto'):v.online?t('speech.online',{voice:v.name}):v.name,f)
}
// After a language or voice change, say once that no voice is installed for the language.
function noteMissingVoice(){const v=audio.voiceStatus();afterChange=v.missing?t('speech.voiceMissing',{voice:v.name}):''}
function staticText(){
 $('list').setAttribute('aria-label',t('ui.menuAria'))
 const f=document.querySelectorAll('footer span')
 ;['select','confirm','back','help','speech'].forEach((k,i)=>{if(f[i])f[i].lastChild.textContent=' '+t('ui.footer.'+k)})
 const p=$('edit').querySelectorAll('p');if(p[1])p[1].textContent=t('ui.confirmCancel')
}
function edit(title,info,initial,cb,read=false,limit=12000){
 const box=$('edit');input=box.querySelector('textarea');input.readOnly=read;input.value=initial;input.maxLength=limit;input.setAttribute('aria-label',title)
 box.querySelector('h2').textContent=title;box.querySelector('p').textContent=info;box.hidden=false
 input.focus();input.select();pressed.clear();audio.say(title+'. '+info+' '+t('ui.confirmCancel'))
 input.onkeydown=e=>{
  if(e.code==='Escape'||e.code==='Enter'||e.code==='NumpadEnter'){
   e.preventDefault();e.stopPropagation();const value=input.value.trim();box.hidden=true;input=null;document.body.focus();refresh()
   if(e.code!=='Escape')cb(value);else audio.say(t('ui.cancelled')+' '+describe(cursor))
  }
 }
}
function setText(label,k,n,ok){
 edit(label,t('edit.maxChars',{n}),c[k],v=>{if(!ok.test(v)){toast(t('edit.invalid'));return}c[k]=v;modify()},false,n)
}
function paintEdit(label,k){
 return act(label,()=>edit(label,t('edit.colorInfo'),c[k].slice(1),v=>{
  if(!/^[a-f0-9]{6}$/i.test(v))return toast(t('edit.invalidColor'))
  c[k]='#'+v;if(k!=='edgeColor'){if(c.ink===c.paper)c.paper=c.ink==='#000000'?'#ffffff':'#000000';c.theme=6}modify()
 },false,6),t('edit.colorHint'),c[k])
}
const quick=(m)=>{mode=m;go('setup')}
let gridSeed=Math.floor(Math.random()*4294967296),gridMode='race'
function createMenu(){
 let v=getVehicle(c.car),prior=c.car,track=courses[circuit];detail=''
 const changeCar=()=>{selectVehicle(c,c.car,prior)}
 const back_=act(t('ui.back'),back)
 const selection=sub(t('menu.selection'),'selection',t('menu.selectionHint',{track:track.name,car:v.name}))
 const countRow=()=>range(t('setup.opponents'),'opponents',1,5,1,n=>t('unit.opponents',{n}),t('setup.opponentsHint'))
 const gridRow=m=>act(t('setup.grid'),()=>{gridMode=m;go('grid')},'',t('unit.opponents',{n:c.opponents}))
 const paintNames=list('paint')
 if(v.model.builder==='green-hell')paintNames[3]=t('paint.amgGreen')
 const driverSub=()=>sub(t('menu.driver'),'driver',driverState())
 switch(current){
 case 'welcome':
  title=t('welcome.title');detail=t('welcome.detail');rows=[...profileRows(true),languageRow()];break
 case 'home':
  title=t('home.title');rows=[
   act(t('home.race'),()=>quick('race'),t('home.raceHint',{n:c.opponents})),
   act(t('home.free'),()=>quick('free'),t('home.freeHint')),
   act(t('home.clock'),()=>quick('clock'),t('home.clockHint')),
   sub(t('home.school'),'school',t('home.schoolHint')),
   sub(t('home.garage'),'garage',t('home.garageHint')),
   sub(t('home.career'),'career',t('home.careerHint')),
   sub(t('home.net'),'net',t('home.netHint')),
   sub(t('home.history'),'history',t('home.historyHint')),
   sub(t('home.settings'),'settings',t('home.settingsHint')),
   sub(t('home.access'),'access',t('home.accessHint')),
   selection,sub(t('home.about'),'about'),sub(t('home.quit'),'quit',t('home.quitHint'))];break
 case 'setup':
  title=modes[mode];detail=track.name+'  ·  '+track.desc+'  ·  '+v.name
  rows=[act(t('setup.start'),()=>launch(mode),t('setup.startHint',{gas:bound('gas'),reverse:bound('reverse')})),
   option(t('setup.weather'),'weather',[...tracks],t('setup.weatherHint')),
   ...(mode==='race'?[range(t('setup.laps'),'laps',1,8,1,''),countRow(),gridRow('race')]:[]),
   driverSub(),selection,sub(t('menu.track'),'track'),sub(t('menu.access'),'access'),back_];break
 case 'grid':
  title=t('setup.grid')
  detail=t('unit.opponents',{n:c.opponents})
  rows=lineUp(c,gridMode==='career'?c.level:c.weather,gridSeed).map(d=>note(t('setup.gridEntry',{name:d.name,car:getVehicle(d.car).name})))
  rows.push(back_);break
 case 'selection':
  title=t('menu.selection');detail=t('selection.detail')
  rows=[option(t('selection.track'),'circuit',courses.map(x=>x.name+' · '+x.desc),t('selection.trackHint'),null,()=>{setCircuit(c.circuit);c.lesson=0}),
    option(t('selection.car'),'car',c.owned.map(id=>getVehicle(id).name),t('selection.carHint'),c.owned,changeCar),
    sub(t('menu.track'),'track'),sub(t('menu.specs'),'specs'),sub(t('menu.garage'),'garage'),
    ...(c.owned.length>1?[act(t('selection.random'),()=>{
     const choices=c.owned.filter(id=>id!==c.car)
     selectVehicle(c,choices[Math.floor(Math.random()*choices.length)])
     save();refresh();toast(t('shop.chosen',{car:getVehicle(c.car).name,balance:c.balance}))
    })]:[]),back_];break
 case 'track':
  title=track.name;rows=[...list('track.'+circuit+'.note').map(note),note(t('track.cueNote')),back_];break
 case 'school':
  title=t('home.school');detail=t('school.detail',{track:track.label})
  rows=corners.map((o,i)=>act(o.name,()=>{c.lesson=i;launch('school')},t('school.cornerHint',{hint:o.hint,key:bound('rewind')})))
  rows.push(selection,driverSub(),sub(t('menu.track'),'track'),back_);break
 case 'garage':
  title=t('menu.garage');detail=t('garage.detail',{car:v.name,paint:paintNames[c.color],num:c.num,name:c.name})
  rows=[act(t(garage.on?'garage.engineOff':'garage.engineOn'),()=>{
   garage.on=!garage.on;if(garage.on)audio.ignition(c.car,'garage');refresh();toast(t(garage.on?'garage.running':'garage.stopped'))
  },t('garage.engineHint')),
  act(t(garage.open?'garage.doorClose':'garage.doorOpen'),()=>{garage.open=!garage.open;audio.play(garage.open?'open':'close','sfx',.86,1,-.28);refresh();toast(t(garage.open?'garage.doorOpened':'garage.doorClosed'))}),
  null,
  option(t('garage.color'),'color',paintNames,'',null,()=>{setVehicleColor(c,c.color)}),act(t('garage.number'),()=>setText(t('garage.number'),'num',2,/^[0-9]{1,2}$/),t('garage.numberHint'),c.num),
  act(t('garage.driver'),()=>setText(t('garage.driver'),'name',14,/^[\p{L}\p{M} .'-]{1,14}$/u),t('garage.driverHint'),c.name),sub(t('menu.specs'),'specs'),sub(t('garage.shop'),'shop'),back_]
  rows[2]=act(t('garage.listen'),()=>listen(1),t('garage.listenHint'),t('garage.view.'+garage.view),listen);break
 case 'specs':
  title=v.name;rows=[...vehicleText(v,'specs',getLanguage()).map(note),back_];break
 case 'career':
  title=t('career.title');detail=t('career.detail',{balance:c.balance,wins:c.wins})
  rows=[act(stageNames[c.level],()=>launch('career'),c.opponents===1?t('career.oneOpponent'):t('career.hint'),(c.level+1)+' / 3'),
   note(t('career.level.'+c.level)),countRow(),gridRow('career'),selection,sub(t('career.shop'),'shop'),driverSub(),back_];break
 case 'shop':
  title=t('shop.title');detail=t('shop.detail',{balance:c.balance})
  rows=vehicles.map(item=>act(item.name,()=>{
   const outcome=buyOrSelectVehicle(c,item.id)
   if(!outcome.ok)return toast(t('shop.short',{n:outcome.needed}))
   save();refresh();toast(t('shop.chosen',{car:item.name,balance:c.balance}))
  },t('shop.hint',{power:item.power,top:item.top})+' '+t(c.owned.includes(item.id)?'shop.hintOwned':'shop.hintBuy'),c.car===item.id?t('shop.active'):c.owned.includes(item.id)?t('shop.owned'):t('unit.points',{n:item.price})))
  rows.push(back_);break
 case 'settings':
  title=t('settings.title');rows=[languageRow(),driverSub(),sub(t('menu.audio'),'audio'),sub(t('settings.video'),'video'),sub(t('settings.keys'),'keys'),sub(t('settings.controller'),'controller'),sub(t('settings.stream'),'stream'),sub(t('menu.access'),'access'),back_];break
 case 'driver':
  title=t('driver.title');detail=driverState()
  rows=[option(t('driver.level'),'difficulty',list('driver.level'),t('driver.levelHint'),null,()=>{
   c.autoBrake=c.difficulty===0;c.autoSteer=c.difficulty===0;c.automatic=c.difficulty<2
  }),countRow(),toggle(t('driver.autoSteer'),'autoSteer',t('driver.autoSteerHint')),
  toggle(t('driver.autoBrake'),'autoBrake',t('driver.autoBrakeHint')),toggle(t('driver.automatic'),'automatic',t('driver.automaticHint',{key:bound('trans')})),
  toggle(t('driver.keyAssist'),'keyAssist',t('driver.keyAssistHint')),
  toggle(t('driver.damage'),'damage',t('driver.damageHint',{key:bound('repair')})),
  toggle(t('driver.progressive'),'progressive',t('driver.progressiveHint')),back_];break
 case 'access':
  title=t('access.title');rows=[sub(t('access.profile'),'profiles',t('access.profileHint')),languageRow(),sub(t('access.speech'),'speech'),sub(t('access.vision'),'vision'),
   toggle(t('access.navigator'),'navigator',t('access.navigatorHint')),
   toggle(t('access.guide'),'guide',t('access.guideHint')),
   toggle(t('access.edge'),'edge',t('access.edgeHint')),
   option(t('access.exit'),'exitCue',list('access.exit'),t('access.exitHint')),
   toggle(t('access.ground'),'sayGround',t('access.groundHint')),
   toggle(t('access.coach'),'coach',t('access.coachHint')),
   toggle(t('access.traffic'),'traffic',t('access.trafficHint',{key:bound('traffic')})),
   sub(t('access.cues'),'cues',t('access.cuesHint')),
   act(t('access.stereo'),stereo,t('access.stereoHint')),
   sub(t('menu.audio'),'audio'),back_];break
 case 'cues':
  title=t('cues.title');detail=t('cues.detail')
  rows=['exit','left','right','gravel','grassL','grassR','guide','grip','traffic','trafficRight','horn'].map(id=>act(t('cues.'+id),()=>{
   if((id==='traffic'||id==='trafficRight')&&!c.enemies||id==='horn'&&!c.carHornVol||id==='grip'&&!c.tyre||['gravel','grassL','grassR'].includes(id)&&!c.groundVol)notify(t('cues.muted'))
   else audio.preview(id)
  },t('cues.'+id+'Hint')))
  rows.push(sub(t('menu.audio'),'audio',t('cues.audioHint')),back_);break
 case 'profiles':
  title=t('access.profile');rows=profileRows(false);rows.push(act(t('profiles.reset'),()=>{Object.assign(c,presets[c.profile]);modify()},t('profiles.resetHint')),back_);break
 case 'speech':{
  title=t('speech.title')
  const voice=audio.voiceStatus()
  detail=t('speech.detected',{list:[audio.info.jaws?'JAWS':'',audio.info.nvda?'NVDA':'',audio.info.voice||t('speech.systemVoice')].filter(Boolean).join(', ')})+' '+(voice.missing?t('speech.voiceMissing',{voice:voice.name}):t('speech.voiceUsing',{voice:voice.name}))
  rows=[languageRow(),toggle(t('speech.screen'),'speak',t('speech.screenHint')),
   option(t('speech.reader'),'reader',list('speech.reader'),t('speech.readerHint'),readers,()=>post('refresh')),
   voiceRow(),
   range(t('speech.rate'),'rate',75,170,5),range(t('speech.volume'),'voice',10,100),
   option(t('speech.interval'),'interval',list('speech.interval'),t('speech.intervalHint'),[0,5,10,20]),
   act(t('speech.test'),()=>speak(t('speech.testText'))),back_];break}
 case 'vision':
  title=t('vision.title')
  rows=[range(t('vision.size'),'size',100,300,25),range(t('vision.hud'),'hud',100,300,25),toggle(t('vision.bold'),'bold'),
   range(t('vision.stroke'),'stroke',1,7,1,n=>t('unit.px',{n})),range(t('vision.opacity'),'opacity',55,100,5),
   option(t('vision.theme'),'theme',list('vision.theme')),
   paintEdit(t('vision.ink'),'ink'),paintEdit(t('vision.paper'),'paper'),toggle(t('vision.solid'),'solid'),
   toggle(t('vision.edges'),'edges'),paintEdit(t('vision.edgeColor'),'edgeColor'),toggle(t('vision.line'),'line',t('vision.lineHint')),
   toggle(t('vision.outline'),'outline'),toggle(t('vision.dim'),'dim'),toggle(t('vision.less'),'less'),toggle(t('vision.still'),'still',t('vision.stillHint')),
   toggle(t('vision.glare'),'glare'),toggle(t('vision.shake'),'shake'),sub(t('settings.video'),'video'),back_];break
 case 'audio':
  title=t('audio.title');rows=[
   option(t('audio.song'),'song',songNames,t('audio.songHint',{house:bound('house'),song:bound('song')}),null,()=>{if(!c.music)c.music=c.lastMusic}),
   range(t('audio.music'),'music',0,100,5,' %',t('audio.musicHint',{quieter:bound('quieter'),louder:bound('louder')}),()=>{if(c.music)c.lastMusic=c.music}),
   range(t('audio.engine'),'engine'),range(t('audio.turnPan'),'turnPan',0,100,5,' %',t('audio.turnPanHint')),range(t('audio.tyre'),'tyre',0,100,5,' %',t('audio.tyreHint')),range(t('audio.ground'),'groundVol',0,100,5,' %',t('audio.groundHint')),
   range(t('audio.enemies'),'enemies'),range(t('audio.carHorns'),'carHornVol',0,100,5,' %',t('audio.carHornsHint',{key:bound('horn')})),
   range(t('audio.amb'),'amb'),range(t('audio.effects'),'effects'),
   range(t('audio.fans'),'fansVol'),range(t('audio.fanHorns'),'hornVol',0,100,5,' %',t('audio.fanHornsHint')),range(t('audio.ui'),'uiVol'),toggle(t('audio.sceneMusic'),'sceneMusic',t('audio.sceneMusicHint')),
   range(t('audio.copilot'),'copilot',5,100),range(t('audio.beacon'),'beacon',5,100),range(t('audio.edge'),'edgeVol',5,100),range(t('audio.exit'),'exitVol',5,100,5,' %',t('audio.exitHint')),sub(t('menu.speech'),'speech'),back_];break
 case 'video':
  title=t('video.title');rows=[option(t('video.cam'),'cam',[...camNames]),range(t('video.fov'),'fov',40,90,5,t('unit.deg')),toggle(t('vision.shake'),'shake'),
   toggle(t('video.glare'),'glare'),toggle(t('video.less'),'less'),toggle(t('video.eco'),'eco',t('video.ecoHint')),
   act(t('video.fullscreen'),()=>post('screen'),t('video.fullscreenHint')),note(t('video.blur')),back_];break
 case 'keys':
  title=t('keys.title');detail=capturing?t('keys.capturing'):t('keys.detail',{key:keyName('KeyZ'),above:keyName('KeyA')})
  rows=binds.map(([id])=>act(actionName(id),()=>{capturing=id;refresh();speak(t('keys.press',{action:actionName(id)}))},t('keys.hint'),bound(id)))
  rows.push(act(t('keys.defaults'),()=>{c.bindings={...basic};save();refresh();toast(t('keys.restored'))}),back_);break
 case 'controller':
  title=t('controller.title');detail=pad?t('controller.connected',{id:pad.id}):t('controller.detect')
  rows=[note(t('controller.note')),
   toggle(t('controller.vibration'),'vibration'),toggle(t('controller.wheel'),'wheel',t('controller.wheelHint')),
   range(t('controller.turnAxis'),'turnAxis',0,11,1,''),range(t('controller.gasAxis'),'gasAxis',0,11,1,''),range(t('controller.brakeAxis'),'brakeAxis',0,11,1,''),toggle(t('controller.invert'),'invert'),
   act(t('controller.readAxes'),()=>toast(pad?Array.from(pad.axes,(x,i)=>t('controller.axis',{i,v:Math.round(x*100)})).join('. '):t('controller.none'))),back_];break
 case 'stream':
  title=t('stream.title');detail=t('stream.detail')
  rows=[note(t('stream.note')),
   act(t('stream.off'),()=>{audio.stream(-1);feed=-1;refresh();toast(t('stream.offDone'))}),...audio.devices.map((d,i)=>act(d,()=>{feed=i;audio.stream(i)},t('stream.deviceHint'),audio.device===d?t('stream.active'):'')),back_];break
 case 'help':
  title=t('help.title');detail=t('help.detail')
  rows=[...[0,1,2,3,4].map(i=>note(t('help.'+i))),
   note(t('help.5',{traffic:bound('traffic'),repair:bound('repair')})),
   note(t('help.rivals')),
   note(t('help.horn',{key:bound('horn')})),
   note(t('help.6',{reverse:bound('reverse')})),
   note(t('help.7')),
   ...binds.map(([k])=>note(t('help.binding',{key:bound(k),action:actionName(k)}))),back_];break
 case 'pause':
  title=t('section.pause');detail=race?t('pause.detail',{mode:modes[race.mode],speed:race.speed,surface:race.surface}):''
  rows=[act(t('pause.resume'),resume),sub(t('pause.help'),'help'),sub(t('settings.title'),'settings'),sub(t('menu.access'),'access'),
   act(t('pause.status'),()=>speak(race.status)),...(!race.duel?[act(t('pause.restart'),()=>launch(race.mode))]:[]),act(t('pause.end'),home)];break
 case 'results':{
  const r=shown(result)
  title=t(race.school?'results.lesson':'results.finish');detail=r.head
  rows=[...r.lines.map(note),...(race.duel?[note(duelStatus)]:[act(t('results.again'),()=>launch(race.mode))]),...(race.school?[act(t('results.nextCorner'),()=>{c.lesson=(c.lesson+1)%corners.length;launch('school')})]:[]),act(t('results.menu'),home)];break}
 case 'history':
  title=t('history.title');detail=c.history.length?t('history.count',{n:c.history.length}):t('history.empty')
  rows=c.history.map(h=>act(shown(h).head,()=>{result=h;go('review')},t('history.hint')));rows.push(back_);break
 case 'review':{
  const r=shown(result)
  title=t('review.title');detail=r.head;rows=[...r.lines.map(note),back_];break}
 case 'net':
  title=t('net.title');detail=duelStatus||t('net.detail')
  rows=networkMenu();break
 case 'about':
  title='APEX 23';detail=t('about.detail',{version:GAME_VERSION})
  rows=[...[0,1,2,3].map(i=>note(t('about.'+i))),back_];break
 case 'quit':
  title=t('quit.title');rows=[act(t('quit.continue'),back),act(t('quit.exit'),()=>{save();audio.stopSpeech();link.stop();post('exit');if(!window.chrome?.webview)window.close()})];break
 }
}
// Results saved from 0.8.0 keep their data and are shown in the current language; older ones keep their text.
function shown(entry){
 if(entry?.data)try{return resultText(entry.data)}catch(e){console.error(e)}
 return entry
}
function driverState(){return driverText(c)}
function listen(d){garage.view=(garage.view+d+3)%3;modify()}
let stereoId=0
function stereo(){
 const id=++stereoId
 audio.stopSpeech()
 ;[-1,1,0,-1].forEach((p,i)=>setTimeout(()=>{if(id===stereoId&&current==='access'){if(i===3)audio.edgePulse(-1,1);else audio.tone(870,.67,.242,p,'assist',651)}},1000*i))
}
audio.onVoices=()=>{if(current==='speech')refresh()}
audio.streamState=ok=>{if(!ok)feed=-1;refresh();toast(t(ok?'stream.on':'stream.unavailable'))}
function netMsg(text){duelStatus=text;if(current==='net'||current==='results'){refresh();audio.say(text)}}
function networkMenu(){
 if(link.active)return [
  act(t(link.me?'net.waiting':'net.ready'),()=>{link.ready(circuit,c.car,c.color);startBoth()},t('net.readyHint')),
  act(t('net.disconnect'),home)]
 const newCode=async data=>{
  if(peerBusy)return;peerBusy=true
  netMsg(t('net.preparing'))
  try{const code=await link.open(link.lan,data);if(code&&current==='net')showCode()}
  catch{link.stop();netMsg(t('net.badCode'))}
  finally{peerBusy=false}
 }
 function showCode(){
  netMsg(t(link.host?'net.sendInvite':'net.sendAnswer'))
  edit(t(link.host?'net.invite':'net.answer'),t('net.codeInfo'),link.code,()=>audio.say(detail),true)
 }
 return [
  note(t('net.privacy')),
  act(t('net.network'),()=>{link.stop();link.lan=!link.lan;modify()},t('net.networkHint'),t(link.lan?'net.lan':'net.internet')),
  act(t('net.create'),()=>newCode(''),t('net.createHint')),
  act(t('net.accept'),()=>edit(t('net.received'),t('net.paste'), '',v=>newCode(v)),t('net.acceptHint')),
  ...(link.host&&link.code?[act(t('net.enterAnswer'),()=>edit(t('net.partnerAnswer'),t('net.pasteAnswer'),'',async v=>{
   try{await link.accept(v);netMsg(t('net.connecting'))}catch{netMsg(t('net.badAnswer'))}
  }))]:[]),...(link.code?[act(t('net.showCode'),showCode)]:[]),act(t('ui.back'),home)]
}
function network(k,data){
 if(k==='impact'&&active())race.receiveImpact(data)
 if(k==='horn'&&active()&&race.duel)race.honk(true)
 if(k==='connected')netMsg(t('net.connected'))
 if(k==='ready')startBoth()
 if(k==='go'&&!link.host&&link.me&&link.active&&!race){setCircuit(link.remoteCircuit);launch('duel')}
 if(k==='pause'&&active()&&race.duel)pause(false)
 if(k==='resume'&&paused&&race?.duel)resume(false)
 if(k==='lost'||k==='leave'){
  if(race?.duel&&!race.done){home();toast(t('net.aborted'))}
  else netMsg(t('net.ended'))
 }
}
function startBoth(){
 if(link.me&&link.them&&link.host&&!race){link.send('go');launch('duel')}
 else netMsg(t(link.me?'net.waitPartner':'net.partnerReady'))
}
function launch(m){
 mode=m;pressed.clear();stack=[];paused=false;garage.on=false;garage.open=false;garage.demo=false
 $('panel').hidden=true;$('hud').hidden=false;$('effects').hidden=false;$('toast').hidden=true
 current='drive'
 audio.sceneMusic('race');save();audio.wake()
 keyLabels.gas=bound('gas');keyLabels.rewind=bound('rewind')
 race=new Race(c,m,audio,link,vibrate,gridSeed)
 if(race.comp)gridSeed=Math.floor(Math.random()*4294967296)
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
 race.repairKey=bound('repair');keyLabels.gas=bound('gas');keyLabels.rewind=bound('rewind');last=performance.now();audio.say(race.p.service?race.status:race.p.puncture?race.flatMessage:t('race.resume'))
}
function finish(){
 const g=race
 let award=0,promoted=null
 if(g.career){
  award=g.rank===1?500:g.rank===2?300:100
  c.balance+=award;if(g.rank===1)c.wins++
  if(advances(g.rank,g.ai.length)){c.level=(c.level+1)%3;promoted=c.level}
 }
 if(g.duel)duelStatus=duelResult()
 const data=resultData(g,c,{circuit,award,promoted,worst:corners.findIndex(x=>x.a===g.worstA)})
 // Keep the rendered text too, so 0.7.0 can still list the drive after a manual rollback.
 result={...resultText(data),vehicleId:data.vehicleId,data}
 c.history.unshift(result);c.history=c.history.slice(0,20);save();go('results',true)
}
function duelResult(){
 return link.other.time?(t('net.partnerTime',{time:fmt(link.other.time)})+' '+t(race.time+race.penalty<link.other.time?'net.win':'net.lose')):t('net.waitTime')
}
function all(){
 if(active())return race.status
 const v=getVehicle(c.car)
 return [t('ui.readAllHead',{track:courses[circuit].name}),title,detail,t('ui.readAllCar',{car:v.name,num:c.num,power:v.power,drivetrain:vehicleText(v,'drivetrainSpeech',getLanguage())}),...rows.map((r,i)=>(i===cursor?t('ui.chosenPrefix')+' ':'')+describe(i)),t('ui.readAllTail')].join(' ')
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
  if(c.speak)notify(t('notify.speechOn')+' '+(active()?race.place:describe(cursor)))
  else notify(t('notify.speechOff'))
 }else if(k==='F3'||k==='F4'){
  const prop=k==='F3'?'guide':'navigator';c[prop]=!c[prop];save();refresh();notify(t(k==='F3'?'notify.guide':'notify.navigator',{state:on(c[prop])}))
 }else if(k==='F5'){
  c.theme=c.theme?0:2;appearance();save();refresh();notify(t('notify.contrast',{state:on(c.theme)}))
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
 const msg=t('notify.music',{n:c.music})
 toast(msg,false,true);clearTimeout(volumeTimer)
 const announce=()=>{
  if(!c.speak||performance.now()-volumeHeld>3800)return
  if(active()&&audio.pilotNow&&audio.off>audio.ctx.currentTime){volumeTimer=setTimeout(announce,140);return}
  audio.say(msg,'level')
 }
 volumeTimer=setTimeout(announce,220)
}
function activateRow(row){
 if(row?.run===back)audio.click('back')
 else if(current!=='cues')audio.click('ok')
 row?.run()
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
  if(['Enter','Space','NumpadEnter'].includes(k)){activateRow(rows[cursor]);return}
 }
 const a=Object.keys(c.bindings).find(id=>c.bindings[id]===k)
 if(a==='mute'||a==='song'||a==='house'){ 
  if(a==='song'||a==='house'){c.song=a==='house'?([1,2,3,4,9,10][([1,2,3,4,9,10].indexOf(c.song)+1)%6]):(c.song+1)%songNames.length;if(!c.music)c.music=c.lastMusic}
  else if(c.music){c.lastMusic=c.music;c.music=0}else c.music=c.lastMusic||35
  save();refresh();toast(c.music?songNames[c.song]:t('notify.musicOff'));return
 }
 if(!active())return
 switch(a){
  case 'traffic':toast(race.reportTraffic(),true);break
  case 'speed':speak(t('notify.speed',{n:race.speed}));break
  case 'where':speak(race.place);break
  case 'gear':speak(race.gears);break
  case 'read':speak(race.status);break
  case 'note':speak(race.nav);break
  case 'up':case 'down':race.shift(a==='up'?1:-1);save();break
  case 'trans':c.automatic=!c.automatic;toast(t(c.automatic?'driver.shiftAuto':'driver.shiftManual'));save();break
  case 'camera':c.cam=(c.cam+1)%3;toast(camNames[c.cam]);save();break
  case 'reset':race.reset();break
  case 'repair':race.service();break
  case 'horn':race.honk();break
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
  if(k==='Escape'){capturing='';refresh();audio.say(t('ui.cancelled'));return}
  if(!/^(Key[A-Z]|Digit[0-9]|Space|Arrow(Left|Right|Up|Down)|Numpad[0-9]|Shift(Left|Right)|Comma|Period|Minus|Equal)$/.test(k))return toast(t('keys.invalid'))
  let taken=Object.keys(c.bindings).find(n=>c.bindings[n]===k)
  if(taken)c.bindings[taken]=c.bindings[capturing]
  c.bindings[capturing]=k;capturing='';save();refresh();speak(describe(cursor)+(taken?' '+t('keys.swapped'):''));return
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
// Back in the window: ask the host which screen readers run now and read the keyboard layout again.
window.addEventListener('focus',()=>{post('refresh');readLayout().then(()=>{if(started)refresh()})})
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
 graphics=false;console.error(e);notify(t('notify.no3d'))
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
  const ph=getVehicle(c.car).physics
  if(garage.on){
   garage.gas=(current==='garage'&&cursor===0&&pressed.has('ArrowRight'))||down('gas')?1:0
   garage.rpm=clamp(garage.rpm+dt*(garage.gas?7330:-4610),ph.garageIdleRpm,ph.redline-5)
  }else{garage.rpm=ph.garageIdleRpm;garage.gas=0}
  if(graphics&&(renderRequired||(!c.still&&t-menuAt>50&&!document.hidden))){
   try{renderer.menu(c,garage,tm);menuAt=t;renderRequired=false}catch(e){fallback(e)}
  }
 }
 audio.update(active(),race,garage,paused,current==='results')
 requestAnimationFrame(frame)
}
let started=false
async function init(){
 // On first start Windows may report another language while a Slovenian keyboard (č on the key right of L) is in use.
 await Promise.race([Promise.all([layoutReady,audio.hostReady,audio.voicesReady]),new Promise(r=>setTimeout(r,700))])
 if(firstStart&&c.lang!=='sl'&&layout?.get('Semicolon')==='\u010d'){c.lang='sl';setLanguage('sl')}
 document.documentElement.lang=getLanguage();staticText()
 document.body.focus();appearance();audio.wake()
 try{renderer=new Renderer($('scene'))}catch(e){fallback(e)}
 go(c.profile<0?'welcome':'home',true);started=true
 requestAnimationFrame(frame)
}
init()

