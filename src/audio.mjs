import {bands,Lift,opponentSound,perspective,sampleRpm} from './engine-sound.mjs'
import {relative} from './traffic.mjs'
import {smoothLoop} from './loop.mjs'
import {clamp,mix,smooth,wrap,L,guide,surface,edgeWarning,stands,road} from './track.mjs'
import {EFFECT_KEYS,defaultVehicleId,getVehicle,smoothLoopKeys} from './vehicles.mjs'
import {getLanguage,languageInfo,SOURCE_LANGUAGE} from './i18n.mjs'
export const songNames=['Pure Raceway','Hella Bumps','Funky House','Arbitrary','Still','Fever Stadium','Hot Roadway','Cool Highway','Neon Sign Circuit','Liquid Flame','Bouncer']
const songs=['pure-raceway.ogg','hella-bumps-menu-music.mp3','funky-house.mp3','arbitrary.mp3','still.mp3','fever-stadium.ogg','hot-roadway.ogg','cool-highway-remake.ogg','neon-sign-circuit.ogg','liquid.mp3','bouncer.mp3']
const effects=EFFECT_KEYS
const menuCues={
 up:['uiUp',1,0],down:['uiDown',1,0],
 left:['uiAdjust',.88,-.54],right:['uiAdjust',1.14,.54],
 ok:['uiAccept',1,0],back:['uiBack',1,0]
}
const hornRate=car=>clamp(1.02+(1.85-getVehicle(car).dimensions.width)*.68,.87,1.14)
const distanceGain=dist=>clamp(1-dist/120)/(1+(dist/19)**1.35)
const host=window.chrome?.webview
export const post=s=>host?.postMessage(s)
// Lado reads a numeral before a unit as an ordinal in some short phrases.
const smallNumbers='nič en dva tri štiri pet šest sedem osem devet deset enajst dvanajst trinajst štirinajst petnajst šestnajst sedemnajst osemnajst devetnajst dvajset'.split(' ')
const spokenUnits=text=>getLanguage()!=='sl'?text:text.replace(/(?<![\d.,])(\d{1,2}) (?=metr|sekund|tekmec)/g,(m,n)=>smallNumbers[n]?smallNumbers[n]+' ':m)
const synth=()=>globalThis.speechSynthesis
const tag=s=>String(s||'').toLowerCase().replace(/_/g,'-')
const baseTag=v=>tag(v.lang).split('-')[0]
/**
 * Pick the Windows voice for a language. A voice the player chose for this language wins.
 * Slovenian keeps the host voice. Automatic choice uses only voices installed on the computer,
 * so speech works offline and nothing is sent to an online service; online voices can only be
 * chosen by hand. Among local voices the player's Windows region wins, then the language's default region.
 * Voices that failed in this session (avoid) are skipped.
 * @param {readonly {name: string, lang: string, localService?: boolean, default?: boolean}[]} list
 * @param {{lang: string, bcp: string, wanted?: string, region?: string, host: boolean, hostName?: string, source: string, avoid?: ReadonlySet<string>}} o
 */
export function pickVoice(list,o){
 const avoid=o.avoid||new Set()
 const named=o.wanted&&!avoid.has(o.wanted)&&list.find(v=>v.name===o.wanted)
 if(named)return {page:named,name:named.name,missing:false}
 if(o.lang===o.source&&o.host)return {page:null,name:o.hostName||'Windows',missing:false}
 const region=tag(o.region),bcp=tag(o.bcp),score=v=>(tag(v.lang)===region?2:0)+(tag(v.lang)===bcp?1:0)
 const matches=list.filter(v=>baseTag(v)===o.lang&&v.localService!==false&&!avoid.has(v.name)).sort((a,b)=>score(b)-score(a))
 if(matches.length)return {page:matches[0],name:matches[0].name,missing:false}
 if(o.host)return {page:null,name:o.hostName||'Windows',missing:true}
 const local=list.filter(v=>v.localService!==false&&!avoid.has(v.name)),d=local.find(v=>v.default)||local[0]||null
 return {page:d,name:d?.name||'',missing:true}
}
/**
 * What a speech error means. Cancelled speech is ignored. Errors that belong to the voice skip it for the
 * session. Anything else (a busy audio device, a passing synthesis fault) is retried without blaming the voice.
 * @param {unknown} error SpeechSynthesisErrorEvent.error
 * @returns {'ignore' | 'voice' | 'transient'}
 */
export function speechFailure(error){
 const e=String(error||'')
 if(/^(canceled|cancelled|interrupted)$/.test(e))return 'ignore'
 if(/^(voice-unavailable|language-unavailable|network|synthesis-unavailable)$/.test(e))return 'voice'
 return 'transient'
}
/**
 * How a text reaches the player: 'page' for the game's own Windows voice, else the host mode.
 * Before the host reports which readers run, menus stay with the host so a screen reader is not skipped.
 * @param {{pilot: boolean, reader: string, host: boolean, ready: boolean, jaws?: boolean, nvda?: boolean, pageVoice: boolean}} o
 */
export function speechRoute(o){
 let mode=o.pilot?'system':o.reader
 // Without a running screen reader the host falls back to its own Windows voice. When that voice
 // does not speak the chosen language, use the matching Windows voice here instead. Slovenian keeps the host path.
 if(mode==='auto'&&o.host&&o.ready&&!o.jaws&&!o.nvda&&o.pageVoice)mode='system'
 // Screen readers speak in their own voice. The game's Windows voice must match the chosen language.
 if(mode==='system'&&o.pageVoice)return 'page'
 return o.host?mode:'page'
}
export class AudioMix{
 constructor(c){
  this.c=c;this.ctx=new AudioContext({latencyHint:'interactive',sampleRate:48000})
  let a=this.ctx
  this.buffers={};this.loops={};this.speechId=0;this.last='';this.off=0;this.note=0;this.musicId=-1;this.sources=[];this.devices=[];this.lastGuide=0;this.gritAt=[0,0];this.attention=0
  const comp=a.createDynamicsCompressor();comp.threshold.value=-12;comp.ratio.value=5;comp.attack.value=.005;comp.release.value=.24
  this.program=a.createGain();this.program.connect(comp)
  this.private=a.createGain();this.private.connect(comp)
  // Smooth only the loudest transients after combining navigation, voice and race.
  this.main=a.createWaveShaper()
  this.main.curve=Float32Array.from({length:8193},(_,i)=>{
   const x=i/4096-1
   return Math.abs(x)<.68?x:Math.sign(x)*(.68+.25*Math.tanh((Math.abs(x)-.68)/.25))
  })
  comp.connect(this.main).connect(a.destination)
  for(const name of ['music','motor','other','surface','ground','crowd','spectator','horns','carHorns','ui','sfx','assist','edgeBus','exitBus','speech','pilot']){
   this[name]=a.createGain();this[name].connect(['ui','assist','edgeBus','exitBus','speech','pilot'].includes(name)?this.private:this.program)
  }
  this.lift=new Lift()
  this.motor.disconnect()
  this.bass=a.createBiquadFilter();this.bass.type='lowshelf';this.bass.frequency.value=185
  this.body=a.createBiquadFilter();this.body.type='peaking';this.body.frequency.value=1150;this.body.Q.value=.7
  this.filter=a.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=16500;this.filter.Q.value=-3
  this.motorPan=a.createStereoPanner()
  this.motor.connect(this.bass).connect(this.body).connect(this.filter).connect(this.motorPan).connect(this.program)
  const wall=a.createDelay();wall.delayTime.value=.089;this.echo=a.createGain();this.echo.gain.value=.028;this.motorPan.connect(wall).connect(this.echo).connect(this.program)
  this.ready=Promise.all(effects.map(async k=>{
   try{
    const sound=await a.decodeAudioData(await (await fetch('data/'+k+'.ogg')).arrayBuffer())
    this.buffers[k]=sound
    if(sound.numberOfChannels===1&&smoothLoopKeys.has(k)){
     const samples=sound.getChannelData(0),smooth=smoothLoop(samples,sound.sampleRate)
     if(smooth!==samples){
      const buffer=a.createBuffer(1,smooth.length,sound.sampleRate)
      buffer.copyToChannel(smooth,0)
      this.buffers[k]=buffer
     }
    }
   }catch(e){console.error(k,e)}
  }))
  this.ready.then(()=>this.apply())
  this.device='';this.info={};this.announce=''
  this.pageVoice=undefined;this.badVoices=new Set();this.hostRetry=-1
  // Startup waits briefly for the host's reader report and the voice list, so the first words use the right voice.
  this.hostReady=host?new Promise(r=>this.hostReadyDone=r):Promise.resolve()
  this.voicesReady=synth()?.getVoices?.().length?Promise.resolve():new Promise(r=>this.voicesReadyDone=r)
  synth()?.addEventListener?.('voiceschanged',()=>{this.pageVoice=undefined;this.voicesReadyDone?.();this.onVoices?.()})
  host?.addEventListener('message',async e=>{
   let q=e.data
   if(q.kind==='ready'){this.info=q;this.devices=q.devices||[];this.pageVoice=undefined;this.hostReadyDone?.();this.onVoices?.()}
   if(q.kind==='stream'){this.device=q.ok?q.name:'';this.streamState?.(q.ok);return}
   if(q.kind!=='read'||q.id!==this.speechId)return
   if(q.ok)return
   // The host could not read the retry either: any local Windows voice is the last resort.
   if(q.id===this.hostRetry&&!q.wav){this.fallback(this.last,1,true);return}
   // The reader was not available. The host's own voice only speaks Slovenian, so other languages use the page voice.
   if(!q.wav||(this.voice_().page&&q.id!==this.hostRetry)){this.fallback(this.last);return}
   try{
    let b=Uint8Array.from(atob(q.wav),c=>c.charCodeAt(0))
    let snd=await a.decodeAudioData(b.buffer)
    if(q.id!==this.speechId)return
    this.voice=a.createBufferSource();this.voice.buffer=snd;this.voice.playbackRate.value=this.speed
    this.voice.connect(this.pilotNow?this.pilot:this.speech);this.voice.start()
    this.off=a.currentTime+snd.duration/this.speed+.16
   }catch{if(q.id===this.speechId)this.fallback(this.last,q.id===this.hostRetry?1:0,q.id===this.hostRetry)}
  })
  post('ready')
  this.apply()
 }
 wake(){if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{})}
 set(param,v,t=.042){if(!Number.isFinite(v))return;if(param.last===v)return;param.last=v;param.setTargetAtTime(v,this.ctx.currentTime,t)}
 apply(){
  for(const [name,key] of Object.entries({sfx:'effects',surface:'tyre',motor:'engine',other:'enemies',crowd:'amb',spectator:'fansVol',horns:'hornVol',ui:'uiVol',assist:'beacon',ground:'groundVol',edgeBus:'edgeVol',exitBus:'exitVol',speech:'voice',pilot:'copilot'}))this.set(this[name].gain,(this.c[key]??(key==='hornVol'?45:0))/100)
  this.set(this.carHorns.gain,(this.c.carHornVol??55)/100)
 }
 stream(index){
  if(this.sender){this.program.disconnect(this.sender);this.sender.disconnect();this.sender.onaudioprocess=null;this.sender=null}
  this.device=''
  if(index<0){post('unstream');return}
  if(!host||!this.devices[index])return
  const s=this.ctx.createScriptProcessor(2048,2,2)
  this.program.connect(s);s.connect(this.ctx.destination)
  s.onaudioprocess=e=>{
   if(!this.device)return
   const l=e.inputBuffer.getChannelData(0),r=e.inputBuffer.getChannelData(1),d=new Int16Array(4096)
   for(let i=0;i<2048;i++){d[i*2]=Math.tanh(l[i])*31600;d[i*2+1]=Math.tanh(r[i])*31600}
   post('pcm|'+btoa(String.fromCharCode(...new Uint8Array(d.buffer))))
  };this.sender=s;post('stream|'+index)
 }
 stopSpeech(){
  ++this.speechId
  if(this.voice){try{this.voice.stop()}catch{}this.voice=null}
  if(synth()?.speaking||synth()?.pending)synth().cancel()
  this.utterance=null
  if(host&&this.readerOn)post('read|'+this.speechId+'|'+this.c.reader+'|')
  this.off=0;this.readerOn=false
 }
 say(text,kind='menu',force=false){
  if(!text)return
  let co=kind==='pilot'
  if(!(force||(co?this.c.navigator:this.c.speak)))return
  if(kind==='auto'&&this.ctx.currentTime<this.off)return
  this.stopSpeech()
  this.last=text;this.pilotNow=co;this.isLevel=kind==='level';this.speed=co?1.27:this.c.rate/100
  this.off=this.ctx.currentTime+clamp(text.length/16/this.speed,.48,18)
  if(!this.isLevel)this.set(this.music.gain,.22*this.c.music/100,.025)
  const mode=speechRoute({pilot:co,reader:this.c.reader,host:!!host,ready:this.info.kind==='ready',jaws:this.info.jaws,nvda:this.info.nvda,pageVoice:!!this.voice_().page})
  if(mode==='page'){this.fallback(text);return}
  this.readerOn=mode!=='system';post('read|'+this.speechId+'|'+mode+'|'+spokenUnits(text).slice(0,3200))
 }
 /**
  * Choose the Windows voice for the active language. The host voice (Microsoft Lado in the
  * release notes) stays in use for Slovenian unless the player picked another voice for Slovenian.
  * @returns {{page: SpeechSynthesisVoice | null, name: string, missing: boolean}}
  */
 voice_(){
  const lang=getLanguage(),wanted=this.chosenVoice()
  if(this.pageVoice!==undefined&&this.pageVoiceLang===lang&&this.pageVoiceName===wanted)return this.pageVoice
  const list=synth()?.getVoices?.()||[]
  const choice=pickVoice(list,{lang,bcp:languageInfo(lang).bcp,wanted,region:globalThis.navigator?.language,host:!!host,hostName:this.info.voice,source:SOURCE_LANGUAGE,avoid:this.badVoices})
  // Chromium fills the voice list later; do not remember a choice made from an empty list.
  if(list.length||!synth()){this.pageVoice=choice;this.pageVoiceLang=lang;this.pageVoiceName=wanted}
  return choice
 }
 /** The voice the player picked for the active language, or '' for automatic. */
 chosenVoice(){const v=this.c.voiceNames?.[getLanguage()];return typeof v==='string'?v:''}
 voiceStatus(){const v=this.voice_();return {name:v.name||'Windows',missing:v.missing}}
 /** Installed Windows voices for the active language first, then all others, marked when they need the internet. */
 voiceChoices(){
  const lang=getLanguage(),list=synth()?.getVoices?.()||[],seen=new Set()
  return [...list.filter(v=>baseTag(v)===lang),...list.filter(v=>baseTag(v)!==lang)]
   .filter(v=>!this.badVoices.has(v.name)&&!seen.has(v.name)&&seen.add(v.name)).map(v=>({name:v.name,online:v.localService===false}))
 }
 languageChanged(){this.pageVoice=undefined;this.stopSpeech()}
 /**
  * A local Windows voice for the active language (never an online voice).
  * With any=true a local voice of another language is accepted when the language has none. skip leaves out one more voice.
  */
 localVoice(any=false,skip=''){
  const lang=getLanguage(),avoid=skip?new Set([...this.badVoices,skip]):this.badVoices
  const choice=pickVoice(synth()?.getVoices?.()||[],{lang,bcp:languageInfo(lang).bcp,region:globalThis.navigator?.language,host:false,source:'',avoid})
  return choice.missing&&!any?null:choice.page
 }
 /**
  * Speak with a page voice: the chosen or automatic voice, else a local voice of the language.
  * Without one the host's Windows voice reads the text; a local voice of another language is the last resort
  * (last=true when the host already failed). Never picks an online voice by itself.
  */
 fallback(text,attempt=0,last=false){
  const s=synth();if(!s||typeof SpeechSynthesisUtterance==='undefined')return
  // The last resort does not reuse the voice that already failed twice on this text. Only this text skips it,
  // so a passing fault keeps the player's voice for the next one.
  const tries=last&&this.failedVoices?.id===this.speechId?this.failedVoices.count:{}
  const skip=Object.keys(tries).find(name=>tries[name]>=2)||''
  let page=this.voice_().page
  if(page&&page.name===skip)page=null
  page=page||this.localVoice(false,skip)
  if(!page&&host&&!last){this.hostSay(text,this.speechId);return}
  page=page||this.localVoice(true,skip)
  // Only online voices are known: do not let the browser pick one of them.
  if(!page&&s.getVoices?.().length)return
  let u=new SpeechSynthesisUtterance(text);u.lang=page?.lang||languageInfo().bcp;if(page)u.voice=page
  u.rate=this.speed;u.volume=(this.pilotNow?this.c.copilot:this.c.voice)/100
  const id=this.speechId
  // A voice that is gone (removed, an online voice without a connection) is skipped for the rest of the
  // session and the text is said with the next voice. A passing fault is retried with the same voice.
  // If the second attempt fails too, the host reads the text.
  const failed=e=>{
   if(this.utterance===u)this.utterance=null
   const kind=speechFailure(e?.error)
   if(id!==this.speechId||kind==='ignore')return
   if(kind==='voice'&&page){this.badVoices.add(page.name);this.pageVoice=undefined;this.onVoices?.()}
   if(page){
    if(this.failedVoices?.id!==id)this.failedVoices={id,count:{}}
    this.failedVoices.count[page.name]=(this.failedVoices.count[page.name]||0)+1
   }
   if(attempt===0)this.retry(text,id,kind)
   else if(host&&!last)this.hostSay(text,id)
  }
  // Keep a reference: Chromium may collect an utterance before its end event otherwise.
  u.onend=()=>{if(id===this.speechId)this.off=this.ctx.currentTime;if(this.utterance===u)this.utterance=null}
  u.onerror=failed
  this.utterance=u
  try{s.speak(u)}catch(e){failed(e)}
 }
 retry(text,id,kind){
  if(kind==='transient'){setTimeout(()=>{if(id===this.speechId)this.fallback(text,1)},250);return}
  // The next voice of the same language, else the host; without a host fallback() finds any local voice.
  if(this.voice_().page||this.localVoice()||!host)this.fallback(text,1)
  else this.hostSay(text,id)
 }
 hostSay(text,id){this.hostRetry=id;this.readerOn=false;post('read|'+id+'|system|'+text.slice(0,3200))}
 play(key,channel='sfx',vol=1,rate=1,pan=0,loop=false){
  let b=this.buffers[key];if(!b)return
  const a=this.ctx,s=a.createBufferSource(),g=a.createGain(),p=a.createStereoPanner()
  s.buffer=b;s.loop=loop;g.gain.value=vol;p.pan.value=clamp(pan,-1,1);s.playbackRate.value=rate
  s.connect(g).connect(p).connect(this[channel]);s.start(0,loop?Math.random()*b.duration:0)
  if(this.demo&&!loop&&(channel==='ground'||channel==='carHorns'))this.demoSounds.push(s)
  return {s,g,p}
 }
 loop(id,key,channel,vol,rate=1,pan=0){
  let o=this.loops[id]
  if(o&&o.key!==key){
   try{o.s.stop()}catch{}
   o.p.disconnect();o.space?.disconnect()
   delete this.loops[id];o=null
  }
  if(!o&&vol>.0004&&this.buffers[key]){o=this.loops[id]=this.play(key,channel,0,rate,pan,true);if(o)o.key=key}
  if(o){
   o.active=true
   const fast=channel==='other'
   this.set(o.g.gain,clamp(vol,0,2),fast?.024:.052)
   this.set(o.s.playbackRate,clamp(rate,.25,3),fast?.019:.038)
   this.set(o.p.pan,clamp(pan,-1,1),fast?.018:.042)
  }
 }
 tone(freq,duration,vol,pan=0,ch='assist',end=freq,delay=0,sustain=0){
  const a=this.ctx,o=a.createOscillator(),g=a.createGain(),p=a.createStereoPanner(),t=a.currentTime+delay
  o.type='sine';p.pan.value=clamp(pan,-1,1);o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+duration)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.009);if(sustain)g.gain.linearRampToValueAtTime(vol*.68,t+sustain);g.gain.exponentialRampToValueAtTime(.0001,t+duration)
  o.connect(g).connect(p).connect(this[ch]);o.start(t);o.stop(t+duration+.01)
  if(this.demo)this.demoSounds.push(o)
 }
 exitChime(){
  // Two centred consonant notes, above the directional single sweep. No panning.
  for(const [f,d] of [[1174.66,0],[1567.98,.126]]){
   this.tone(f,.36,.33,0,'exitBus',f,d,.055)
   this.tone(f*2,.24,.059,0,'exitBus',f*2,d)
  }
  const now=this.ctx.currentTime
  this.lastGuide=now+.37;this.attention=now+.44
 }
 edgePulse(side,urgency){
  // A low, short, textured pulse remains audible on headphones without sub-bass.
  const pan=side*.948,vol=.68+.32*urgency
  this.tone(169,.236,.396*vol,pan,'edgeBus',113,0,.041)
  this.tone(338,.213,.288*vol,pan,'edgeBus',226,0,.035)
  this.tone(507,.179,.172*vol,pan,'edgeBus',339,0,.022)
 }
 proximity(edge,t){
  if(!edge){this.edgeSide=0;return}
  if(this.edgeSide!==edge.side||t>=this.edgeTime||this.edgeTime>t+edge.period){
   this.edgePulse(edge.side,edge.urgency)
   this.edgeSide=edge.side;this.edgeTime=t+edge.period
  }
 }
 groundSound(g,rain,t,cabin){
  const v=Math.abs(g.v),wind=clamp(v/48),roll=clamp(v/9)*(.60+.54*wind)
  const fresh=!this.previous||Math.abs(this.previous.s-g.s)>10
  const sideGrip=clamp(g.lat/14,-1,1)*.15
  const volume=roll*(cabin?.85:1)
  g.tyres.forEach((s,i)=>{
   const dir=i?1:-1,pan=dir*.83
   const rear=g.rear?g.rear[i]:surface(g.s-1.5,g.d+dir*.84-Math.sin(g.yaw)*1.25)
   const level=volume*(1-dir*sideGrip)
   const weight=k=>Number(s===k)*.64+Number(rear===k)*.36
   const asphalt=weight(0),dirt=weight(1),grass=weight(2),spray=1+g.skid*.39
   const speed=.67+wind*.68+dir*.009
   this.loop('road'+i,'road','ground',level*asphalt*.34,speed,pan)
   this.loop('wet'+i,'wet','ground',level*rain*asphalt*.39,speed*.94,pan)
   this.loop('gravel'+i,'gravel','ground',level*dirt*.55,speed,pan)
   this.loop('stone'+i,'stones','ground',level*dirt*.244*spray,.89+wind*.59,pan*.89)
   this.loop('pebbles'+i,'pebbles','ground',level*dirt*spray*.394*(1-rain*.22),.82+wind*.88+dir*.06,pan*.93)
   this.loop('grass'+i,'grass','ground',level*grass*.81,.60+wind*.71,pan)
   if(!fresh&&s===1&&this.previous.tyres[i]!==1&&v>2&&t>=this.gritAt[i]){
    this.play('grit','ground',level*.36,.94+wind*.37+dir*.08,pan)
    this.gritAt[i]=t+.33
   }
  })
  this.previous={s:g.s,tyres:g.tyres}
 }
 stopPreview(){
  if(!this.demo)return
  this.demo=null;this.previous=null;this.edgeSide=0
  for(const source of this.demoSounds){try{source.stop()}catch{}}
  this.demoSounds=[]
 }
 preview(id){
  this.stopPreview();this.stopSpeech()
  this.demo={id,start:this.ctx.currentTime+.16}
  this.demoSounds=[];this.previous=null;this.edgeSide=0;this.gritAt=[0,0]
 }
 previewFrame(t){
  const d=this.demo,x=t-d.start
  if(x<0)return
  if(d.id==='exit'){
   if(!d.played){this.exitChime();d.played=true}
   if(x>.83)this.stopPreview()
  }else if(d.id==='left'||d.id==='right'){
   const urgency=clamp(x/1.94)
   if(x<2.1)this.proximity({side:d.id==='left'?-1:1,urgency,period:.39-.24*urgency},t)
   if(x>2.31)this.stopPreview()
  }else if(d.id==='grip'){
   this.tyreLoad(clamp(1-Math.abs(x-1.6)/1.4),.6,1,1)
   if(x>3.1)this.stopPreview()
  }else if(d.id==='traffic'||d.id==='trafficRight'){
   const along=(x-2)*16,across=d.id==='traffic'?-3.5:3.5
   this.opponent('previewCar',{rpm:4750,car:defaultVehicleId,v:35},0,{along,across,range:Math.hypot(along,across),closing:-16*Math.sign(along)},1,16)
   if(x>4)this.stopPreview()
  }else if(d.id==='horn'){
   if(!d.played){this.play('carHorn','carHorns',.92,hornRate(this.c.car));d.played=true}
   if(x>.6)this.stopPreview()
  }else if(d.id==='guide'){
   if(x>=(d.at||0)){
    this.guidePulse(x<.84?-.81:x<1.53?0:.81);d.at=x+.32
   }
   if(x>2.34)this.stopPreview()
  }else{
   const material=a=>a<1.25||a>=3.65?[0,0]:d.id==='gravel'?[1,1]:d.id==='grassL'?[2,0]:[0,2]
   this.groundSound({s:24*x,v:24,lat:0,skid:0,tyres:material(x),rear:material(x-.104)},0,t,false)
   if(x>4.7)this.stopPreview()
  }
 }
 guidePulse(pos){
  const m=Math.abs(pos)
  this.tone(716+m*332,.165,.074+m*.119,clamp(pos*1.35,-1,1),'assist',657+m*194)
 }
 click(kind='ok'){
  const [key,rate,pan]=menuCues[kind]
  if(this.menuClick){
   // Fade the previous tail at key repeat speed, without delaying the next click.
   this.set(this.menuClick.g.gain,0,.003)
   this.menuClick.s.stop(this.ctx.currentTime+.016)
   this.menuClick=null
  }
  if(!this.c.uiVol)return
  const o=this.play(key,'ui',.76,rate,pan)
  if(o){
   this.menuClick=o
   o.s.onended=()=>{o.p.disconnect();if(this.menuClick===o)this.menuClick=null}
   return
  }
  // Keep the first menu accessible while the compressed assets decode.
  if(kind==='back'){
   this.tone(429,.21,.128,0,'ui',272,0,.026)
   this.tone(216,.15,.087,-.12,'ui',145,.016,.03)
  }else if(kind==='ok'){
   this.tone(367,.23,.139,0,'ui',371,0,.022)
   this.tone(554,.25,.102,.11,'ui',555,.013,.028)
   this.tone(737,.17,.057,-.14,'ui',741,.015)
  }else{
   const f=kind==='up'?615:kind==='down'?435:523
   const dest=kind==='down'||kind==='left'?f*.824:f*1.092
   this.tone(f,.128,.145,pan,'ui',dest,0,.019)
   this.tone(f*1.994,.081,.055,pan,'ui',dest*1.96,.002)
   this.tone(177,.083,.086,pan,'ui',96)
  }
 }
 sceneMusic(kind){
  const c=this.c,from=this.stage
  this.stage=kind
  if(!c.sceneMusic||!c.music||!from||(kind==='menu'&&from==='menu'))return
  const order=kind==='race'?[10,6,2,5,4,0,8,7,9,1,3]:[9,3,7,8,1,4,6,2,0,10,5]
  const k=kind==='race'?'raceIndex':'menuIndex'
  let i=c[k]||0
  if(order[i]===c.song)i=(i+1)%order.length
  c.song=order[i];c[k]=(i+1)%order.length
  this.changeSong(c.song)
 }
 changeSong(id){
  if(id===this.musicId)return
  this.musicId=id
  const a=this.ctx,t=a.currentTime
  if(this.player){
   const old=this.player,bus=this.fade,source=this.musicSrc
   old.onended=null
   bus.gain.cancelScheduledValues(t);bus.gain.setTargetAtTime(0,t,id<0?.012:.1)
   setTimeout(()=>{old.pause();old.removeAttribute('src');old.load();source.disconnect();bus.disconnect()},id<0?90:550)
   this.player=null
  }
  if(id<0)return
  const m=this.player=new Audio('data/'+songs[id])
  const s=this.musicSrc=a.createMediaElementSource(m),gain=this.fade=a.createGain()
  gain.gain.value=0;s.connect(gain).connect(this.music)
  gain.gain.setTargetAtTime(1,t,.132)
  m.onended=()=>{if(m===this.player){this.c.song=(id+1)%songs.length;this.changeSong(this.c.song)}}
  m.play().catch(()=>{})
 }
 stopHorn(){
  if(!this.horn)return
  const {s,p,space}=this.horn
  this.horn=null
  s.stop();p.disconnect();space?.disconnect()
 }
 signalCar(game,b,twice=false){
  if(this.signal||!this.c.carHornVol||!game.go||game.done||b.done||b.time||b.service)return
  if(b!==game.p&&relative(game.p,b).range>=52)return
  const o=this.play(twice?'carDouble':'carHorn','carHorns',0,hornRate(b.car))
  if(!o)return
  this.signal=Object.assign(o,{game,b})
  o.s.onended=()=>{if(this.signal===o)this.signal=null;o.p.disconnect();o.space?.disconnect()}
 }
 updateSignal(game,warning){
  const o=this.signal
  if(!o)return
  const b=o.b
  if(o.game!==game||b.service||b.done||b.time||!this.c.carHornVol){
   this.signal=null;o.s.stop();o.p.disconnect();o.space?.disconnect();return
  }
  if(b===game.p){this.set(o.g.gain,warning?.32:.92,.009);return}
  // Follow the car throughout a double tap. Never replay a missed signal after a warning.
  const r=relative(game.p,b)
  if(warning||game.p.service||this.horn)o.silent=true
  this.spatial(o,r,'carHorns')
  this.set(o.p.pan,clamp(r.across*.84/Math.max(3,r.range),-.66,.66),.018)
  this.set(o.g.gain,o.silent?0:1.28*clamp(1-r.range/52)/(1+r.range/28),.008)
 }
 spectators(g,game,t,duck,cabin,warning){
  if(this.venue!==game||game.time<this.fanTime){
   this.stopHorn()
   this.venue=game;this.nextHorn=0;this.lastHorn='';this.passBy=new Map()
  }
  this.fanTime=game.time
  const excited=game.time<game.cheerUntil
  const clear=game.go&&!warning&&game.time>=game.sayUntil&&game.time>=game.exitUntil&&
   !g.service&&!g.rev&&g.v>3&&!this.signal&&(this.c.hornVol??45)>0
  if(this.horn)this.set(this.horn.g.gain,0,.025)
  const me=road(g.s,g.d),dir=me.h+g.yaw+(g.rev?Math.PI:0),sin=Math.sin(dir),cos=Math.cos(dir)
  for(const [i,p] of stands.entries()){
   const x=p.x-me.x,z=p.z-me.z,dist=Math.hypot(x,z),along=x*sin-z*cos,side=x*cos+z*sin
   if(dist>148)continue
   const fade=clamp(1-dist/148),closeness=1/(1+(dist/47)**2)
   const level=fade*(.135+.98*closeness)*(excited?1+.53*closeness:1)*(p.big?1:.93)*(cabin?.77:1)*duck
   const pan=clamp(.97*side/Math.max(14,dist),-.94,.94)
   const shout=.82+.17*Math.sin(t*2.35+i*6.75)+.09*Math.sin(t*4.76+i*2.2)
   const rate=(.961+.019*(i%5))*clamp(1+g.v*along/(Math.max(20,dist)*620),.90,1.10)
   this.loop('stand'+i+'_'+p.key,p.key==='roar'?'roarFans':p.key,'spectator',level*shout*(along<0?.89:1),rate,pan)
   // One draw per stand and lap. Wait for a gap in speech while the car
   // is in front of this section. The cooldown freezes during a pause.
   const lap=Math.round((g.s-p.s)/L),to=p.s+lap*L-g.s
   if(clear&&to<Math.min(25,7+g.v*.42)&&to> -5&&this.passBy.get(i)!==lap){
    this.passBy.set(i,lap)
    if(!this.horn&&game.time>=this.nextHorn&&game.fanRandom()<(p.big?.20:.17)){
     const choices=['hornOne','hornTwo','hornTrio','hornCrowd','fanWhistle'].filter(k=>k!==this.lastHorn)
     const key=choices[Math.floor(game.fanRandom()*choices.length)]
     const node=this.play(key,'horns',0,rate,pan)
     if(node){
      this.nextHorn=game.time+20;this.lastHorn=key
      this.horn=Object.assign(node,{stand:p})
      node.s.onended=()=>{if(this.horn===node)this.horn=null;node.p.disconnect();node.space?.disconnect()}
     }
    }
   }
   if(this.horn?.stand===p){
    const o=this.horn
    this.spatial(o,{along,across:side},'horns')
    this.set(o.s.playbackRate,rate,.028)
    this.set(o.p.pan,pan*.48,.026)
    this.set(o.g.gain,clear?level*.84:0,.018)
   }
   if(p.big)this.loop('far'+i,'crowd','spectator',level*.43,.97+i*.004,pan*.57)
  }
 }
 ignition(car,mode='race'){
  const ig=getVehicle(car).audio.ignition
  this.play(ig.key,'motor',mode==='garage'?.77:.76,mode==='garage'?ig.garageRate:ig.raceRate)
 }
 silenceHarmonics(){
  if(this.harmonics)for(const v of this.harmonics)this.set(v.gain.gain,0)
 }
 engine(vehicle,rpm,power,amount,cabin,back,shifting,v,du){
  const au=vehicle.audio
  const [low,mid,high]=bands(rpm,...au.bands)
  for(const layer of au.layers){
   const weight=layer.band==='low'?low:layer.band==='mid'?mid:layer.band==='high'?high:mid*(layer.midWeight||0)+high*(layer.highWeight||0)
   const viewGain=back&&layer.backGain!=null?layer.backGain:cabin&&layer.cabinGain!=null?layer.cabinGain:layer.gain
   const loadGain=layer.powerBase!=null?layer.powerBase+power*layer.powerScale:1
   this.loop(layer.id,layer.key,'motor',amount*weight*viewGain*loadGain,rpm/sampleRpm[layer.key],layer.pan)
  }
  if(au.harmonics){
   const {orders,gains,powerBase,powerScale,shiftScale}=au.harmonics
   if(!this.harmonics||this.harmonics.length<orders.length){
    const prev=this.harmonics||[]
    this.harmonics=orders.map((_,i)=>{
     if(prev[i])return prev[i]
     const osc=this.ctx.createOscillator(),gain=this.ctx.createGain()
     gain.gain.value=0;osc.connect(gain).connect(this.motor);osc.start()
     return {osc,gain}
    })
   }
   const pitch=rpm/60
   for(let i=0;i<this.harmonics.length;i++){
    const h=this.harmonics[i]
    if(i<orders.length){
     this.set(h.osc.frequency,orders[i]*pitch,.023)
     this.set(h.gain.gain,amount*gains[i]*(powerBase+power*powerScale)*(shifting?shiftScale:1),.027)
    }else this.set(h.gain.gain,0)
   }
  }else this.silenceHarmonics()
  if(au.whine){
   if(!this.whine){
    const o=this.whine=this.ctx.createOscillator();this.wg=this.ctx.createGain();o.connect(this.wg).connect(this.motor);this.wg.gain.value=0;o.start()
   }
   const f=rpm/vehicle.physics.redline
   this.set(this.whine.frequency,au.whine.baseFreq+f*au.whine.rpmSpan+v*au.whine.speedFactor)
   this.set(this.wg.gain,au.whine.gain*f*power*du)
  }else if(this.wg)this.set(this.wg.gain,0)
 }
 liftSound(car,back,duck){
  const lift=getVehicle(car).audio.lift
  if(lift.style==='v8'){
   this.tone(139,.128,.15*duck,.12,'motor',62)
   this.play('shift','motor',.21*duck,1.55,-.15)
  }else if(lift.style==='pop'){
   this.play(lift.key||'stiPop','motor',(back?(lift.backGain??.46):(lift.gain??.31))*duck,lift.rate??1,lift.pan??.1)
  }else{
   this.play(lift.key||'turbo','motor',(lift.gain??.32)*duck,lift.rate??1.14,lift.pan??.31)
  }
 }
 tyreLoad(load,steer,roll,squeal){
  // Rising scrub before saturation, still audible on loose surfaces.
  const level=clamp((load-.57)/.43)*roll
  this.loop('scrub','skid','surface',level*(.27+.16*squeal),.78+.48*level,-.18*steer)
 }
 trafficMix(p,ai,go,duck){
  if(!this.c.enemies)return 0
  // Count energy, not cars. A distant field should never drown out a pass at the door.
  const cars=[]
  let energy=0,peak=0
  ai.forEach((b,i)=>{
   if(b.done||b.time||b.service)return
   const r=relative(p,b)
   if(r.range>=120)return
   const speed=Math.abs(b.v-p.v)
   const near=1-smooth(r.range,5,28)
   const pass=near*smooth(speed,2,11)
   const weight=distanceGain(r.range)
   energy+=weight*weight
   peak=Math.max(peak,pass)
   cars.push({i,b,r,speed,weight,pass})
  })
  for(const {i,b,r,speed,weight,pass} of cars){
   const others=energy-weight*weight
   const headroom=1/Math.sqrt(1+others*(.82-.55*pass))
   // A puncture announcement can span an entire overtake. Keep the moving source
   // while making space in the player's engine, music, wind and crowd instead.
   const speech=duck+(1-duck)*pass*.33
   const level=go?speech*(p.service?.76:1):duck*.48
   this.opponent('bot'+i,b,i,r,headroom*level,speed,weight)
  }
  return go?peak*clamp(this.c.enemies/46):0
 }
 opponent(id,b,i,r,duck,speed,weight=distanceGain(r.range)){
  const {key,rate}=opponentSound(b.car,i,b.rpm,r)
  const dist=r.range,near=1-smooth(dist,5,28)
  const rush=near*smooth(speed,2,16)
  const gain=(1.73+.27*rush)*duck*weight
  const tag=id+key
  const pan=clamp(r.across*.97/Math.max(2.4,dist*.72),-.72,.72)
  this.loop(tag,key,'other',gain,rate,pan)
  this.spatial(this.loops[tag],r)
  // Air displaced by a fast pass peaks at the side. No rush at matched speeds.
  if(rush>.01){
   const air=id+'air'
   this.loop(air,'wind','other',gain*.36*rush,.93+clamp(speed/43)*.74+clamp(r.closing/180,-.22,.22),pan)
   this.spatial(this.loops[air],r)
  }
  if(b.skid>.15&&b.v>4){
   this.loop(id+'slide','skid','other',gain*.42*b.skid,.76+clamp(b.v/50)*.42,pan)
   this.spatial(this.loops[id+'slide'],r)
  }
  if(b.puncture&&b.v>2){
   this.loop(id+'flat','flatBeat','other',gain*.63,clamp(b.v/11,.37,2.4),pan)
   this.spatial(this.loops[id+'flat'],r)
  }
 }
 incident(p,b,kind){
  const r=relative(p,b)
  if(p.service||r.range>80)return
  const wall=kind==='wall',flat=kind==='flat'
  const gain=(this.ctx.currentTime<this.off?.32:.88)*clamp(1-r.range/80)/(1+r.range/18)
  const o=this.play(wall?'metalSlide':flat?'shift':'bang','other',gain,wall?.86:flat?1.84:.93,clamp(r.across*.09,-.45,.45))
  this.spatial(o,r)
  if(o)o.s.onended=()=>{o.space.disconnect();o.p.disconnect()}
 }
 spatial(o,r,bus='other'){
  if(!o)return
  const behind=clamp(-r.along/5)
  if(!o.space){
   o.space=this.ctx.createPanner();o.space.panningModel='HRTF';o.space.rolloffFactor=0
   o.low=this.ctx.createBiquadFilter();o.low.type='lowpass';o.low.Q.value=.4
   o.g.disconnect();o.p.disconnect();o.g.connect(o.low).connect(o.space).connect(o.p).connect(this[bus])
  }
  const follow=bus==='horns'?.035:.017
  this.set(o.space.positionX,r.across*1.65,follow)
  this.set(o.space.positionZ,-r.along,follow)
  this.set(o.low.frequency,13500-10900*behind,follow)
 }
 effect(k,n){
  if(k==='mechanic'){
   this.play('gear','sfx',.72,1.18,n*.55)
   this.play('shift','sfx',.45,1.45,n*.62)
   for(let j=0;j<9;j++)this.tone(358,.072,.14,n*.48,'sfx',158,j*.038)
  }
  if(k==='shift'||k==='reverse'||k==='forward'){
   if(getVehicle(this.c.car).audio.shift.style==='dct'){this.play('shift','sfx',.47,1.85,this.motorPan.pan.value*.6);this.tone(169,.096,.112,0,'motor',66)}
   else{this.play('shift','sfx',.76,n?.97+n*.038:.86,this.motorPan.pan.value*.72);this.play('turbo','motor',.25,1.64,.18)}
  }
  if(k==='over')this.tone(196,.23,.17,0,'assist',131)
  if(k==='hit'||k==='bump'){this.play('bang','sfx',k==='hit'?1:.61,k==='hit'?.58:.81,n*.75);this.play('close','sfx',.84,.77,n*.55)}
 }
 update(racing,game,garage,paused,results){
  const c=this.c,t=this.ctx.currentTime,run=racing&&!paused,g=game?.p,eng=run&&!g.service||garage.on
  const edge=run&&c.edge&&game.go?edgeWarning(g):null
  const focus=t<this.attention||!!edge
  const isLow=t<this.off&&!this.isLevel
  const pilot=isLow&&this.pilotNow
  const duck=pilot?.39:isLow?.47:focus?.77:1
  const pass=run?this.trafficMix(g,game.ai,game.go,duck):0
  this.updateSignal(run?game:null,isLow||focus)
  this.set(this.music.gain,c.music/100*(1-.48*pass)*(this.demo?0:isLow?.26:focus?.46:paused?.24:run?1.08:.48)*[1,1.07,.53,.62,.65,.9,.72,.91,1.26,.49,.465][Math.max(this.musicId,0)],isLow||focus||this.demo||pass>.1?.025:.19)
  if(c.music>0&&this.musicId!==c.song)this.changeSong(c.song)
  if(c.music===0&&this.player)this.changeSong(-1)
  if(this.player?.paused&&this.ctx.state==='running')this.player.play().catch(()=>{})
  const cabin=run?c.cam===1:garage.view===0,back=run?c.cam===0:garage.view===2
  const rotation=run?clamp(g.spin*1.93,-1,1)*clamp(Math.abs(g.v)/3):0
  this.set(this.motorPan.pan,rotation*c.turnPan*.0068,.105)
  this.set(this.echo.gain,run?.028+.14*clamp((Math.abs(g.d)-1.5)/7):.11)
  const vehicle=getVehicle(c.car)
  const du=duck*(1-.31*pass)
  if(!eng||!vehicle.audio.harmonics)this.silenceHarmonics()
  if(!eng||this.lastEngine!==vehicle.id||this.wasRacing!==run)this.lift.reset()
  this.lastEngine=vehicle.id;this.wasRacing=run
  if(!eng){
   this.set(this.filter.frequency,16500)
   this.set(this.bass.gain,0)
   this.set(this.body.gain,0)
  }
  if(eng){
   const rpm=run?g.rpm:garage.rpm,v=run?Math.abs(g.v):0,power=run?g.gas:garage.gas
   const shifting=run&&g.shift>0
   const tone=perspective(cabin,back,power,shifting)
   this.set(this.filter.frequency,tone.cutoff,.048)
   this.set(this.bass.gain,tone.bass,.075)
   this.set(this.body.gain,tone.body,.06)
   const f=rpm/vehicle.physics.redline,amount=(.54+power*.33)*(shifting?.55:1)*du*(f>=.997?.78+.21*Math.sin(t*95):1)
   if(this.lift.update(power,rpm,vehicle.audio.lift.threshold,shifting,t))this.liftSound(vehicle.id,back,du)
   this.engine(vehicle,rpm,power,amount,cabin,back,shifting,v,du)
  }else if(this.wg)this.set(this.wg.gain,0)
  if(!run){this.stopHorn();if(!paused)this.venue=null}
  if(run){
   const v=Math.abs(g.v),wind=clamp(v/48),roll=clamp(v/12),r=game.rain,here=wrap(g.s)
   // Make room for the co-driver, but keep road and guidance signals intact.
   const ambience=(pilot?.42:isLow?.55:1)*(1-.35*pass)
   this.loop('wind','wind','crowd',wind*ambience*(cabin?.16:.36),.77+wind*.68)
   this.loop('rain','rain','crowd',r*ambience*(cabin?.38:.31),1)
   this.loop('wiper','wiper','crowd',r*ambience*(cabin?.42:.134),1.1)
   this.spectators(g,game,t,du*(focus?.79:1)*(g.service?.18:1),cabin,isLow||focus)
   this.groundSound(g,r,t,cabin)
   const squeal=(g.tyres[0]===0||g.tyres[1]===0)?1:.21
   this.tyreLoad(g.load,g.wheel,roll,squeal)
   this.loop('tyre','tyre','surface',g.skid*roll*.49*squeal*(focus?.73:1),.85+wind*.18,g.wheel*-.32)
   this.loop('brakes','skid','surface',g.brake*roll*.28*squeal,.53+.26*wind)
   if(g.puncture&&v>2&&t>(this.flat||0)){this.play('shift','surface',.39,.66,g.puncture*.83);this.flat=t+2.42/v}
   const pos=guide(g),m=Math.abs(pos)
   if(c.guide&&!g.service&&!g.rev&&t>=this.lastGuide&&game.go&&v>.66){
    this.guidePulse(pos)
    this.lastGuide=t+.32-.19*m
   }
   this.proximity(edge,t)
   if(g.rev&&t>=(this.reverseAt||0)){this.tone(494,.19,.085,0,'sfx');this.reverseAt=t+.674}
  }else if(this.demo)this.previewFrame(t)
  else{
   this.previous=null;this.edgeSide=0
   if(!paused&&!results&&!garage.on)this.loop('air','wind','crowd',.077,.79)
  }
  for(const k in this.loops){
   const l=this.loops[k]
   if(l.active)l.last=t
   else if(t-l.last>4){l.s.stop();l.p.disconnect();l.space?.disconnect();delete this.loops[k];continue}
   else this.set(l.g.gain,0,.068)
   l.active=false
  }
 }
}
