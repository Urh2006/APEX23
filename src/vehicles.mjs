// Single source of truth for APEX 23 vehicle definitions, stable IDs and validation.
// Pure ES module (no DOM or Three.js dependencies) so simulation, audio, peer protocol
// and Node.js verification suites share identical vehicle data.

/**
 * @typedef {string} VehicleId
 *
 * @typedef {Object} VehicleProgressiveThrottle
 * @property {number} cornerInitial
 * @property {number} cornerRise
 * @property {number} straightInitial
 * @property {number} straightRise
 *
 * @typedef {Object} VehicleAutoBrake
 * @property {number} gravelSpeedScale
 * @property {number} highSpeedThreshold
 * @property {number} highSpeedLookahead
 * @property {number} highSpeedScale
 *
 * @typedef {Object} VehiclePowertrain
 * @property {'rallycross' | 'gt-na' | 'turbo-boxer' | 'biturbo-v8' | 'sport'} kind
 * @property {number} maxAccelGrip
 * @property {number} [peakTorqueNm]
 * @property {number} [efficiency]
 *
 * @typedef {Object} VehiclePhysics
 * @property {number} power
 * @property {number} top
 * @property {number} grip
 * @property {number} redline
 * @property {number} idleRpm
 * @property {number} garageIdleRpm
 * @property {number} gears
 * @property {readonly number[]} ratios
 * @property {number} [mass]
 * @property {number} [wheelbase]
 * @property {number} [wheelRadius]
 * @property {boolean} [rwd]
 * @property {boolean} [boxer]
 * @property {number} shiftTime
 * @property {number} gravelPenalty
 * @property {number} upshiftRatio
 * @property {number} downshiftRatio
 * @property {number} clutchSlipSpeed
 * @property {number} clutchSlipRpm
 * @property {number} rollingDrag
 * @property {number} aeroDrag
 * @property {number} brakeAccel
 * @property {number} brakeHighSpeedDrop
 * @property {number} brakeHighSpeedStart
 * @property {number} brakeHighSpeedSpan
 * @property {number} corneringGrip
 * @property {number} coachDecel
 * @property {VehicleProgressiveThrottle} progressive
 * @property {VehicleAutoBrake} autoBrake
 * @property {VehiclePowertrain} powertrain
 *
 * @typedef {Object} VehicleDimensions
 * @property {number} length
 * @property {number} width
 * @property {number} height
 *
 * @typedef {Object} VehicleCamera
 * @property {number} cockpitHeight
 * @property {number} garageSpan
 * @property {number} garageEngineAngle
 * @property {number} garageEngineHeightOffset
 *
 * @typedef {Object} VehicleModel
 * @property {'rx-hatch' | 'italia-coupe' | 'impreza-sedan' | 'roadster' | 'pickup' | 'estate' | 'fastback' | 'prototype' | 'green-hell'} builder
 * @property {'rally' | 'sprint'} [aero]
 * @property {number} [roofHeight]
 * @property {number} [rimColor]
 * @property {Record<number, number>} [paletteOverrides]
 *
 * @typedef {Object} VehicleVisual
 * @property {number} defaultColor
 * @property {'rxColor' | 'gtColor' | 'stiColor'} legacyColorGroup
 *
 * @typedef {Object} VehicleAudioLayer
 * @property {string} id
 * @property {string} key
 * @property {'low' | 'mid' | 'high' | 'midHigh'} band
 * @property {number} gain
 * @property {number} [backGain]
 * @property {number} [cabinGain]
 * @property {number} [powerBase]
 * @property {number} [powerScale]
 * @property {number} [midWeight]
 * @property {number} [highWeight]
 * @property {number} pan
 *
 * @typedef {Object} VehicleAudioHarmonics
 * @property {readonly number[]} orders
 * @property {readonly number[]} gains
 * @property {number} powerBase
 * @property {number} powerScale
 * @property {number} shiftScale
 *
 * @typedef {Object} VehicleAudioWhine
 * @property {number} baseFreq
 * @property {number} rpmSpan
 * @property {number} speedFactor
 * @property {number} gain
 *
 * @typedef {Object} VehicleAudioLift
 * @property {number} threshold
 * @property {'turbo' | 'pop' | 'v8'} style
 * @property {string} [key]
 * @property {number} [gain]
 * @property {number} [backGain]
 * @property {number} [rate]
 * @property {number} [pan]
 *
 * @typedef {Object} VehicleAudio
 * @property {{key: string, raceRate: number, garageRate: number}} ignition
 * @property {{style: 'rally' | 'dct'}} shift
 * @property {VehicleAudioLift} lift
 * @property {readonly [number, number, number, number]} bands
 * @property {readonly VehicleAudioLayer[]} layers
 * @property {string} opponentKey
 * @property {string} [opponentAltKey]
 * @property {VehicleAudioHarmonics} [harmonics]
 * @property {VehicleAudioWhine} [whine]
 * @property {readonly string[]} [smoothLoops]
 *
 * @typedef {Object} VehicleMeta
 * @property {string} badge
 * @property {string} drivetrainSpeech
 * @property {'rallycross' | 'gt' | 'rally-street'} category
 * @property {boolean} fictional
 * @property {number} [year]
 *
 * @typedef {Object} VehicleDefinition
 * @property {VehicleId} id
 * @property {number} [legacyIndex]
 * @property {string} name
 * @property {number} price
 * @property {number} power
 * @property {number} top
 * @property {number} grip
 * @property {number} redline
 * @property {number} gears
 * @property {VehicleMeta} meta
 * @property {VehicleDimensions} dimensions
 * @property {VehiclePhysics} physics
 * @property {VehicleCamera} camera
 * @property {VehicleModel} model
 * @property {VehicleVisual} visual
 * @property {VehicleAudio} audio
 * @property {readonly string[]} specs
 * @property {Readonly<Record<string, {specs?: readonly string[], drivetrainSpeech?: string}>>} [text] Translations keyed by language id; specs and meta.drivetrainSpeech are Slovenian.
 */

export const palettes = [
 ['#101826', '#0085ff', '#e1ff12'],
 ['#e3eff7', '#174699', '#ff4146'],
 ['#bb1826', '#222635', '#ffcd38'],
 ['#006255', '#141b25', '#caff60'],
 ['#f67709', '#141728', '#fff4ee'],
 ['#471677', '#17bafd', '#ff7bde'],
 ['#064cc6', '#132656', '#ffd350']
]

export const paints = ['grafitna', 'bela', 'rdeča', 'smaragdna', 'oranžna', 'vijolična', 'ralijevsko modra']

export const VEHICLE_ID_PATTERN = /^(?=.*[a-z])[a-z0-9][a-z0-9-]{0,47}$/

const sportBuilders = new Set(['roadster', 'pickup', 'estate', 'fastback', 'prototype', 'green-hell'])
export const KNOWN_BUILDERS = new Set(['rx-hatch', 'italia-coupe', 'impreza-sedan', ...sportBuilders])
export const KNOWN_POWERTRAINS = new Set(['rallycross', 'gt-na', 'turbo-boxer', 'biturbo-v8', 'sport'])
export const KNOWN_CATEGORIES = new Set(['rallycross', 'gt', 'rally-street'])
export const KNOWN_LEGACY_GROUPS = new Set(['rxColor', 'gtColor', 'stiColor'])
export const EFFECT_KEYS = 'uiUp uiDown uiAdjust uiAccept uiBack carHorn carDouble hornOne hornTwo hornTrio hornCrowd fanWhistle flatBeat metalSlide amgStart amgPop amgIdle amgMid amgHigh sportLow sportMid sportHigh eightLow eightTruck eightGT stiIdle stiMid stiHigh stiPop idle idle2 mid roar high start gravel stones grass road wet pebbles grit tyre skid shift gear turbo rain wiper crowd fans open close bang wind gtIdle gtMid gtHigh gtIgnition clap cheer roarFans stadium'.split(' ')
export const KNOWN_EFFECT_KEYS = new Set(EFFECT_KEYS)
export const KNOWN_ENGINE_LOOPS = new Set(
 'amgIdle amgMid amgHigh sportLow sportMid sportHigh eightLow eightTruck eightGT idle idle2 mid roar high stiIdle stiMid stiHigh gtIdle gtMid gtHigh'.split(' ')
)

// Canadian STi 6MT, 225/45 R17, final drive 3.9. Speed at the simulated rev limiter.
const stiSpeeds = [0, ...[3.636, 2.375, 1.761, 1.346, .971, .756].map(r => Math.PI * .6343 * 7000 * .06 / (3.9 * r))]

const rxAudio = () => ({
 ignition: {key: 'start', raceRate: 1.22, garageRate: 1.15},
 shift: {style: 'rally'},
 lift: {threshold: 3200, style: 'turbo', key: 'turbo', gain: .32, rate: 1.14, pan: .31},
 bands: [1500, 3000, 3800, 5900],
 layers: [
  {id: 'idle', key: 'idle', band: 'low', gain: .65, backGain: .32, pan: -.12},
  {id: 'idle2', key: 'idle2', band: 'low', gain: .55, backGain: .82, pan: .12},
  {id: 'mid', key: 'mid', band: 'mid', gain: .66, cabinGain: .73, pan: -.12},
  {id: 'roar', key: 'roar', band: 'midHigh', midWeight: .47, highWeight: .31, gain: 1, backGain: 1.26, pan: .12},
  {id: 'high', key: 'high', band: 'high', gain: .76, cabinGain: .67, pan: -.06}
 ],
 whine: {baseFreq: 552, rpmSpan: 1650, speedFactor: 5, gain: .013},
 opponentKey: 'roar',
 opponentAltKey: 'high'
})

const rxPhysicsBase = {
 redline: 8000,
 idleRpm: 1180,
 garageIdleRpm: 1200,
 gears: 6,
 shiftTime: .095,
 gravelPenalty: .27,
 upshiftRatio: .937,
 downshiftRatio: .76,
 clutchSlipSpeed: 28,
 clutchSlipRpm: 3500,
 rollingDrag: .37,
 aeroDrag: .00122,
 brakeAccel: 15.3,
 brakeHighSpeedDrop: 0,
 brakeHighSpeedStart: 0,
 brakeHighSpeedSpan: 1,
 corneringGrip: 15.3,
 coachDecel: 12.4,
 progressive: {cornerInitial: .19, cornerRise: 2.9, straightInitial: .46, straightRise: .85},
 autoBrake: {gravelSpeedScale: 1, highSpeedThreshold: 0, highSpeedLookahead: 0, highSpeedScale: 1},
 powertrain: {kind: 'rallycross', maxAccelGrip: 18.08}
}

const rxCamera = {
 cockpitHeight: 1.16,
 garageSpan: 7.37,
 garageEngineAngle: .06,
 garageEngineHeightOffset: 0
}

const rxDimensions = {length: 3.965, width: 1.85, height: 1.38}

function defineVehicle(def) {
 return {
  ...def,
  // Top-level convenience mirrors used across UI and scripts.
  power: def.physics.power,
  top: def.physics.top,
  grip: def.physics.grip,
  redline: def.physics.redline,
  gears: def.physics.gears
 }
}

// Original sport models. Gear entries are road speeds in km/h at the limiter.
// Keep the script and the spoken specifications on the same numeric data.
function sportCar({id,name,price,builder,color,dimensions,wheelbase,wheelRadius,mass,power,torque,redline,
 ratios,grip,traction,brake,shift,gravel,awd=false,v8=false,midEngine=false,description,
 bands,gains,exhaust,ignitionRate}) {
 const [length,width,height]=dimensions, top=ratios.at(-1), gears=ratios.length-1
 const drive=awd
  ? ['štirikolesni pogon','all-wheel drive','Allradantrieb','trazione integrale','transmission intégrale','tracción total']
  : ['zadnji pogon','rear-wheel drive','Hinterradantrieb','trazione posteriore','propulsion','tracción trasera']
 const km=top%100===1?'kilometer':top%100===2?'kilometra':[3,4].includes(top%100)?'kilometre':'kilometrov'
 const specs=[
  `${power} konjskih moči, ${torque} njutonmetrov. Število prestav ${gears}. Največ ${top} ${km} na uro.`,
  `${power} horsepower, ${torque} newton metres. ${gears} gears. Top speed ${top} kilometres per hour.`,
  `${power} PS, ${torque} Newtonmeter. ${gears} Gänge. Höchstgeschwindigkeit ${top} Kilometer pro Stunde.`,
  `${power} cavalli, ${torque} newton metri. ${gears} marce. Velocità massima ${top} chilometri orari.`,
  `${power} chevaux, ${torque} newtons-mètres. ${gears} rapports. Vitesse maximale de ${top} kilomètres par heure.`,
  `${power} caballos, ${torque} newton metro. ${gears} marchas. Velocidad máxima de ${top} kilómetros por hora.`
 ]
 const localized=i=>({drivetrainSpeech:drive[i]+'.',specs:[name+'. '+description[i]+', '+drive[i]+'.',specs[i]]})
 const text=Object.fromEntries(['en','de','it','fr','es'].map((lang,i)=>[lang,localized(i+1)]))
 const [low,mid,high]=v8
  ? ['eightLow','gtMid',midEngine?'gtHigh':awd?'eightTruck':'eightGT']
  : ['sportLow','sportMid',awd?'high':'sportHigh']
 const idleRpm=v8?940:1080
 return defineVehicle({
  id,name,price,specs:localized(0).specs,text,
  meta:{badge:(v8?'V8':'I4')+(awd?' · 4 × 4':' · RWD'),drivetrainSpeech:localized(0).drivetrainSpeech,
   category:awd?'rally-street':'gt',fictional:true},
  dimensions:{length,width,height},model:{builder},
  visual:{defaultColor:color,legacyColorGroup:awd?'rxColor':'gtColor'},
  camera:{cockpitHeight:height*.81,garageSpan:Math.max(7.4,length*1.83),
   garageEngineAngle:midEngine?2.45:.24,garageEngineHeightOffset:midEngine?.86:.22},
  physics:{...rxPhysicsBase,power,top,grip,redline,ratios,gears,idleRpm,garageIdleRpm:idleRpm,
   mass,wheelbase,wheelRadius,rwd:!awd,shiftTime:shift,gravelPenalty:gravel,brakeAccel:brake,
   coachDecel:brake*.81,corneringGrip:14.8,rollingDrag:.21,aeroDrag:height*width*.000115,
   powertrain:{kind:'sport',peakTorqueNm:torque,efficiency:awd?.83:.9,maxAccelGrip:traction}},
  audio:{
   ignition:{key:v8?'gtIgnition':'start',raceRate:ignitionRate,garageRate:ignitionRate},
   shift:{style:shift<.09?'dct':'rally'},
   lift:v8?{threshold:redline*.58,style:'v8'}:{threshold:redline*.52,style:'pop',gain:.19,rate:ignitionRate},
   bands,opponentKey:high,
   layers:[
    {id:'sportIdle',key:low,band:'low',gain:.76,backGain:exhaust,pan:-.06},
    {id:'sportCruise',key:mid,band:'mid',gain:.74,cabinGain:.61,backGain:exhaust,pan:.06},
    {id:'sportPower',key:high,band:'high',gain:.88,backGain:exhaust,powerBase:.61,powerScale:.39,pan:-.035}
   ],
   harmonics:{orders:v8?[1,2,4,8,12]:[1,2,4,6,8],gains,powerBase:.42,powerScale:.58,shiftScale:.5}
  }
 })
}

/** @type {readonly VehicleDefinition[]} */
export const vehicles = [
 defineVehicle({
  id: 'peugeot-208-wrx',
  legacyIndex: 0,
  name: 'Peugeot 208 WRX',
  price: 0,
  meta: {
   badge: '4 × 4',
   drivetrainSpeech: 'štirikolesni pogon.',
   category: 'rallycross',
   fictional: false,
   year: 2018
  },
  dimensions: {...rxDimensions},
  physics: {
   ...rxPhysicsBase,
   power: 560,
   top: 210,
   grip: 1,
   ratios: [0, 68, 108, 136, 161, 188, 210]
  },
  camera: {...rxCamera},
  model: {builder: 'rx-hatch', roofHeight: 1.381, rimColor: 0x364052},
  visual: {defaultColor: 0, legacyColorGroup: 'rxColor'},
  audio: rxAudio(),
  specs: [
   'Različica iz leta 2018. Štirivaljni bencinski turbo motor, 1.998 kubičnih centimetrov.',
   '560 konjskih moči. Pogon na vsa štiri kolesa. Šeststopenjski sekvenčni menjalnik. Najvišja hitrost 210 kilometrov na uro.',
   '850 njutonmetrov pri 4.500 vrtljajih. Največja moč pri 6.000. Omejitev 8.000 vrtljajev na minuto. Tovarniški pospešek do sto v dveh sekundah.',
   'Dolžina 3.965, širina 1.850, višina 1.380 milimetrov. Platišča 17 palcev. Hod vzmetenja 300 milimetrov. Štiribatne zavore.',
   'Vozni model, poslikava, zvoki in grafika so prilagojeni tej igri.'
  ],
  text: {
   en: {
    drivetrainSpeech: 'all-wheel drive.',
    specs: [
     '2018 version. Four-cylinder turbocharged petrol engine, 1,998 cubic centimetres.',
     '560 horsepower. All-wheel drive. Six-speed sequential gearbox. Top speed 210 kilometres per hour.',
     '850 newton metres at 4,500 rpm. Peak power at 6,000. Rev limit 8,000 rpm. Factory 0 to 100 in two seconds.',
     'Length 3,965, width 1,850, height 1,380 millimetres. 17-inch wheels. 300 millimetres of suspension travel. Four-piston brakes.',
     'Handling model, livery, sounds and graphics are adapted for this game.'
    ]
   },
   de: {
    drivetrainSpeech: 'Allradantrieb.',
    specs: [
     'Version 2018. Turbo-Vierzylinder-Benzinmotor mit 1998 Kubikzentimetern.',
     '560 PS. Allradantrieb. Sequenzielles Sechsganggetriebe. Höchstgeschwindigkeit 210 Kilometer pro Stunde.',
     '850 Newtonmeter bei 4500 Umdrehungen. Höchstleistung bei 6000. Drehzahlgrenze 8000 Umdrehungen. Werksangabe 0 auf 100 in zwei Sekunden.',
     'Länge 3965, Breite 1850, Höhe 1380 Millimeter. 17-Zoll-Räder. 300 Millimeter Federweg. Vierkolbenbremsen.',
     'Fahrmodell, Beklebung, Klänge und Grafik sind für dieses Spiel angepasst.'
    ]
   },
   it: {
    drivetrainSpeech: 'trazione integrale.',
    specs: [
     'Versione 2018. Motore a benzina quattro cilindri turbo da 1998 centimetri cubi.',
     '560 cavalli. Trazione integrale. Cambio sequenziale a sei marce. Velocità massima 210 chilometri orari.',
     '850 newton metro a 4500 giri. Potenza massima a 6000. Limitatore a 8000 giri. Da 0 a 100 in due secondi secondo la casa.',
     'Lunghezza 3965, larghezza 1850, altezza 1380 millimetri. Cerchi da 17 pollici. 300 millimetri di escursione delle sospensioni. Freni a quattro pistoncini.',
     'Modello di guida, livrea, suoni e grafica sono adattati a questo gioco.'
    ]
   },
   fr: {
    drivetrainSpeech: 'transmission intégrale.',
    specs: [
     'Version 2018. Moteur essence quatre cylindres turbo de 1998 centimètres cubes.',
     '560 chevaux. Transmission intégrale. Boîte séquentielle à six rapports. Vitesse maximale 210 kilomètres heure.',
     '850 newtons-mètres à 4500 tours. Puissance maximale à 6000. Régime maximal 8000 tours. De 0 à 100 en deux secondes selon le constructeur.',
     'Longueur 3965, largeur 1850, hauteur 1380 millimètres. Jantes de 17 pouces. 300 millimètres de débattement. Freins à quatre pistons.',
     'Le modèle de conduite, la livrée, les sons et les graphismes sont adaptés à ce jeu.'
    ]
   },
   es: {
    drivetrainSpeech: 'tracción total.',
    specs: [
     'Versión de 2018. Motor de gasolina de cuatro cilindros turbo con 1998 centímetros cúbicos.',
     '560 caballos. Tracción total. Cambio secuencial de seis marchas. Velocidad máxima 210 kilómetros por hora.',
     '850 newton metro a 4500 revoluciones. Potencia máxima a 6000. Corte a 8000 revoluciones. De 0 a 100 en dos segundos según el fabricante.',
     'Longitud 3965, anchura 1850, altura 1380 milímetros. Llantas de 17 pulgadas. 300 milímetros de recorrido de suspensión. Frenos de cuatro pistones.',
     'El modelo de conducción, la decoración, los sonidos y los gráficos están adaptados a este juego.'
    ]
   }
  }
 }),
 defineVehicle({
  id: 'boreal-rx-4',
  legacyIndex: 1,
  name: 'Boreal RX 4',
  price: 650,
  meta: {
   badge: '4 × 4',
   drivetrainSpeech: 'štirikolesni pogon.',
   category: 'rallycross',
   fictional: true
  },
  dimensions: {...rxDimensions, height: 1.445},
  physics: {
   ...rxPhysicsBase,
   power: 515,
   top: 199,
   grip: 1.09,
   ratios: [0, 64, 102, 129, 153, 178, 199]
  },
  camera: {...rxCamera},
  model: {builder: 'rx-hatch', aero: 'rally', roofHeight: 1.445, rimColor: 0x364052},
  visual: {defaultColor: 0, legacyColorGroup: 'rxColor'},
  audio: {...rxAudio(), bands:[1350,2700,3500,5600], whine:{baseFreq:450,rpmSpan:1400,speedFactor:4,gain:.008}},
  specs: [
   'Izmišljen tekmovalni model na skupni osnovi.',
   '515 konjskih moči. Pogon na vsa štiri kolesa. Šeststopenjski sekvenčni menjalnik. Najvišja hitrost 199 kilometrov na uro.',
   'Vozni model, poslikava, zvoki in grafika so prilagojeni tej igri.'
  ],
  text: {
   en: {
    drivetrainSpeech: 'all-wheel drive.',
    specs: [
     'Fictional competition model on a shared platform.',
     '515 horsepower. All-wheel drive. Six-speed sequential gearbox. Top speed 199 kilometres per hour.',
     'Handling model, livery, sounds and graphics are adapted for this game.'
    ]
   },
   de: {
    drivetrainSpeech: 'Allradantrieb.',
    specs: [
     'Erfundenes Wettbewerbsmodell auf einer gemeinsamen Plattform.',
     '515 PS. Allradantrieb. Sequenzielles Sechsganggetriebe. Höchstgeschwindigkeit 199 Kilometer pro Stunde.',
     'Fahrmodell, Beklebung, Klänge und Grafik sind für dieses Spiel angepasst.'
    ]
   },
   it: {
    drivetrainSpeech: 'trazione integrale.',
    specs: [
     'Modello da competizione immaginario su una piattaforma comune.',
     '515 cavalli. Trazione integrale. Cambio sequenziale a sei marce. Velocità massima 199 chilometri orari.',
     'Modello di guida, livrea, suoni e grafica sono adattati a questo gioco.'
    ]
   },
   fr: {
    drivetrainSpeech: 'transmission intégrale.',
    specs: [
     'Modèle de compétition fictif sur une plateforme commune.',
     '515 chevaux. Transmission intégrale. Boîte séquentielle à six rapports. Vitesse maximale 199 kilomètres heure.',
     'Le modèle de conduite, la livrée, les sons et les graphismes sont adaptés à ce jeu.'
    ]
   },
   es: {
    drivetrainSpeech: 'tracción total.',
    specs: [
     'Modelo de competición ficticio sobre una plataforma común.',
     '515 caballos. Tracción total. Cambio secuencial de seis marchas. Velocidad máxima 199 kilómetros por hora.',
     'El modelo de conducción, la decoración, los sonidos y los gráficos están adaptados a este juego.'
    ]
   }
  }
 }),
 defineVehicle({
  id: 'vihar-rs',
  legacyIndex: 2,
  name: 'Vihar RS',
  price: 1200,
  meta: {
   badge: '4 × 4',
   drivetrainSpeech: 'štirikolesni pogon.',
   category: 'rallycross',
   fictional: true
  },
  dimensions: {...rxDimensions, height: 1.303},
  physics: {
   ...rxPhysicsBase,
   power: 610,
   top: 219,
   grip: .99,
   ratios: [0, 71, 113, 142, 168, 196, 219]
  },
  camera: {...rxCamera},
  model: {builder: 'rx-hatch', aero: 'sprint', roofHeight: 1.303, rimColor: 0xa38c64},
  visual: {defaultColor: 0, legacyColorGroup: 'rxColor'},
  audio: {...rxAudio(), bands:[1650,3200,4100,6200], whine:{baseFreq:620,rpmSpan:1890,speedFactor:6,gain:.016}},
  specs: [
   'Izmišljen tekmovalni model na skupni osnovi.',
   '610 konjskih moči. Pogon na vsa štiri kolesa. Šeststopenjski sekvenčni menjalnik. Najvišja hitrost 219 kilometrov na uro.',
   'Vozni model, poslikava, zvoki in grafika so prilagojeni tej igri.'
  ],
  text: {
   en: {
    drivetrainSpeech: 'all-wheel drive.',
    specs: [
     'Fictional competition model on a shared platform.',
     '610 horsepower. All-wheel drive. Six-speed sequential gearbox. Top speed 219 kilometres per hour.',
     'Handling model, livery, sounds and graphics are adapted for this game.'
    ]
   },
   de: {
    drivetrainSpeech: 'Allradantrieb.',
    specs: [
     'Erfundenes Wettbewerbsmodell auf einer gemeinsamen Plattform.',
     '610 PS. Allradantrieb. Sequenzielles Sechsganggetriebe. Höchstgeschwindigkeit 219 Kilometer pro Stunde.',
     'Fahrmodell, Beklebung, Klänge und Grafik sind für dieses Spiel angepasst.'
    ]
   },
   it: {
    drivetrainSpeech: 'trazione integrale.',
    specs: [
     'Modello da competizione immaginario su una piattaforma comune.',
     '610 cavalli. Trazione integrale. Cambio sequenziale a sei marce. Velocità massima 219 chilometri orari.',
     'Modello di guida, livrea, suoni e grafica sono adattati a questo gioco.'
    ]
   },
   fr: {
    drivetrainSpeech: 'transmission intégrale.',
    specs: [
     'Modèle de compétition fictif sur une plateforme commune.',
     '610 chevaux. Transmission intégrale. Boîte séquentielle à six rapports. Vitesse maximale 219 kilomètres heure.',
     'Le modèle de conduite, la livrée, les sons et les graphismes sont adaptés à ce jeu.'
    ]
   },
   es: {
    drivetrainSpeech: 'tracción total.',
    specs: [
     'Modelo de competición ficticio sobre una plataforma común.',
     '610 caballos. Tracción total. Cambio secuencial de seis marchas. Velocidad máxima 219 kilómetros por hora.',
     'El modelo de conducción, la decoración, los sonidos y los gráficos están adaptados a este juego.'
    ]
   }
  }
 }),
 defineVehicle({
  id: 'ferrari-458-italia',
  legacyIndex: 3,
  name: 'Ferrari 458 Italia',
  price: 0,
  meta: {
   badge: 'V8 · RWD',
   drivetrainSpeech: 'zadnji pogon.',
   category: 'gt',
   fictional: false,
   year: 2010
  },
  dimensions: {length: 4.527, width: 1.937, height: 1.213},
  physics: {
   power: 570,
   top: 326,
   grip: 1.027,
   redline: 9000,
   idleRpm: 930,
   garageIdleRpm: 1200,
   gears: 7,
   ratios: [0, 79, 113, 153, 194, 242, 293, 326],
   mass: 1485,
   wheelbase: 2.65,
   rwd: true,
   shiftTime: .055,
   gravelPenalty: .37,
   upshiftRatio: .977,
   downshiftRatio: .76,
   clutchSlipSpeed: 45,
   clutchSlipRpm: 3800,
   rollingDrag: .155,
   aeroDrag: .000259,
   brakeAccel: 10.12,
   brakeHighSpeedDrop: .78,
   brakeHighSpeedStart: 25,
   brakeHighSpeedSpan: 15,
   corneringGrip: 14.8,
   coachDecel: 8.6,
   progressive: {cornerInitial: .32, cornerRise: 2.45, straightInitial: .46, straightRise: .85},
   autoBrake: {gravelSpeedScale: .907, highSpeedThreshold: 34, highSpeedLookahead: .54, highSpeedScale: .932},
   powertrain: {kind: 'gt-na', peakTorqueNm: 540, efficiency: .91, maxAccelGrip: 8.84}
  },
  camera: {
   cockpitHeight: 1.01,
   garageSpan: 7.92,
   garageEngineAngle: 2.32,
   garageEngineHeightOffset: .83
  },
  model: {builder: 'italia-coupe', paletteOverrides: {2: 0xd81012}},
  visual: {defaultColor: 2, legacyColorGroup: 'gtColor'},
  audio: {
   ignition: {key: 'gtIgnition', raceRate: 1, garageRate: 1},
   shift: {style: 'dct'},
   lift: {threshold: 4900, style: 'v8'},
   bands: [1350, 2650, 3950, 6500],
   layers: [
    {id: 'italiaIdle', key: 'gtIdle', band: 'low', gain: .92, pan: .04},
    {id: 'italiaM', key: 'gtMid', band: 'mid', gain: .87, backGain: .95, pan: -.074},
    {id: 'italiaH', key: 'gtHigh', band: 'high', gain: 1, powerBase: .76, powerScale: .22, pan: .072}
   ],
   harmonics: {orders: [2, 4, 6, 8, 12, 16], gains: [.062, .083, .039, .037, .021, .014], powerBase: .46, powerScale: .54, shiftScale: .54},
   opponentKey: 'gtHigh'
  },
  specs: [
   'Ferrari 458 Italia. Dvosedežni kupe. Sredinsko nameščen atmosferski bencinski motor V8 s kotom 90 stopinj. Prostornina 4.499 kubičnih centimetrov.',
   '570 konjskih moči pri 9.000 vrtljajih. Navor 540 njutonmetrov pri 6.000. Vrtina 94 in gib bata 81 milimetrov. Kompresijsko razmerje 12,5 proti ena.',
   'Pogon zadaj, sedemstopenjski menjalnik F1 z dvema sklopkama. Pravi avto ima elektronski diferencial E-Diff 3, nadzor oprijema F1-Trac in sistem ABS.',
   'Tovarniški podatki. Več kot 325 kilometrov na uro. Do 100 v manj kot 3,4 sekunde, do 200 v 10,4 sekunde. Z mesta 400 metrov v 11,3 sekunde in kilometer v 20,3 sekunde.',
   'Dolžina 4.527, širina 1.937, višina 1.213 milimetrov. Medosje 2.650, kolotek spredaj 1.672 in zadaj 1.606 milimetrov.',
   'Suha masa 1.380 kilogramov, masa za vožnjo 1.485 z lahkimi platišči in športnimi sedeži. 42 odstotkov teže na prednji osi in 58 na zadnji. Rezervoar 86, prtljažnik 230 litrov.',
   'Pnevmatike spredaj 235 skozi 35, zadaj 295 skozi 35. Platišča 20 palcev, širina spredaj 8,5 in zadaj 10,5 palca. Karbonsko keramični koluti premera 398 in 360 milimetrov.',
   '127 konjskih moči na liter prostornine. Suha masa na konjsko moč je 2,42 kilograma. Tovarniški čas kroga v Fioranu je minuta in 25 sekund.',
   'Po takratnem evropskem merilnem ciklu je poraba znašala 13,3 litra na 100 kilometrov in izpust 307 gramov ogljikovega dioksida na kilometer.',
   'Zavorna pot od 100 do mirovanja 32,5 metra, od 200 pa 128 metrov. V igri so fizika, prestavna razmerja, zvok in zunanja podoba približki.'
  ],
  text: {
   en: {
    drivetrainSpeech: 'rear-wheel drive.',
    specs: [
     'Ferrari 458 Italia. Two-seat coupé. Mid-mounted, naturally aspirated 90-degree V8 petrol engine. Displacement 4,499 cubic centimetres.',
     '570 horsepower at 9,000 rpm. Torque 540 newton metres at 6,000. Bore 94 and stroke 81 millimetres. Compression ratio 12.5 to one.',
     'Rear-wheel drive, seven-speed F1 dual-clutch gearbox. The real car has the E-Diff 3 electronic differential, F1-Trac traction control and ABS.',
     'Factory figures. Over 325 kilometres per hour. 0 to 100 in under 3.4 seconds, 0 to 200 in 10.4 seconds. Standing 400 metres in 11.3 seconds and a kilometre in 20.3 seconds.',
     'Length 4,527, width 1,937, height 1,213 millimetres. Wheelbase 2,650, track 1,672 at the front and 1,606 at the rear, in millimetres.',
     'Dry weight 1,380 kilograms, 1,485 ready to drive with lightweight wheels and sports seats. 42 percent of the weight on the front axle and 58 on the rear. Fuel tank 86, boot 230 litres.',
     'Tyres 235/35 at the front and 295/35 at the rear. 20-inch wheels, 8.5 inches wide at the front and 10.5 at the rear. Carbon-ceramic discs of 398 and 360 millimetres.',
     '127 horsepower per litre. Dry weight per horsepower is 2.42 kilograms. The factory lap time at Fiorano is one minute 25 seconds.',
     'Under the European test cycle of the time, consumption was 13.3 litres per 100 kilometres and emissions 307 grams of carbon dioxide per kilometre.',
     'Braking from 100 to a standstill takes 32.5 metres, from 200 it takes 128 metres. Physics, gear ratios, sound and exterior in the game are approximations.'
    ]
   },
   de: {
    drivetrainSpeech: 'Hinterradantrieb.',
    specs: [
     'Ferrari 458 Italia. Zweisitziges Coupé. Mittig eingebauter V8-Saugmotor mit 90 Grad Zylinderwinkel, Benziner. Hubraum 4499 Kubikzentimeter.',
     '570 PS bei 9000 Umdrehungen. Drehmoment 540 Newtonmeter bei 6000. Bohrung 94 und Hub 81 Millimeter. Verdichtung 12,5 zu eins.',
     'Hinterradantrieb, Siebengang-Doppelkupplungsgetriebe F1. Das echte Auto hat das elektronische Differenzial E-Diff 3, die Traktionskontrolle F1-Trac und ABS.',
     'Werksangaben. Über 325 Kilometer pro Stunde. 0 auf 100 in unter 3,4 Sekunden, 0 auf 200 in 10,4 Sekunden. 400 Meter aus dem Stand in 11,3 Sekunden und ein Kilometer in 20,3 Sekunden.',
     'Länge 4527, Breite 1937, Höhe 1213 Millimeter. Radstand 2650, Spurweite 1672 vorne und 1606 hinten, in Millimetern.',
     'Trockengewicht 1380 Kilogramm, fahrbereit 1485 mit leichten Rädern und Sportsitzen. 42 Prozent des Gewichts auf der Vorderachse und 58 auf der Hinterachse. Tank 86, Kofferraum 230 Liter.',
     'Reifen 235/35 vorne und 295/35 hinten. 20-Zoll-Räder, vorne 8,5 und hinten 10,5 Zoll breit. Karbon-Keramik-Scheiben mit 398 und 360 Millimetern.',
     '127 PS pro Liter. Das Trockengewicht pro PS beträgt 2,42 Kilogramm. Die Werksrundenzeit in Fiorano ist eine Minute 25 Sekunden.',
     'Nach dem damaligen europäischen Testzyklus lag der Verbrauch bei 13,3 Litern auf 100 Kilometer und der Ausstoß bei 307 Gramm Kohlendioxid pro Kilometer.',
     'Der Bremsweg von 100 bis zum Stillstand beträgt 32,5 Meter, von 200 sind es 128 Meter. Physik, Übersetzungen, Klang und Karosserie im Spiel sind Annäherungen.'
    ]
   },
   it: {
    drivetrainSpeech: 'trazione posteriore.',
    specs: [
     'Ferrari 458 Italia. Coupé a due posti. Motore centrale V8 aspirato a benzina, con bancate a 90 gradi. Cilindrata 4499 centimetri cubi.',
     '570 cavalli a 9000 giri. Coppia 540 newton metro a 6000. Alesaggio 94 e corsa 81 millimetri. Rapporto di compressione 12,5 a uno.',
     'Trazione posteriore, cambio F1 a doppia frizione a sette marce. L’auto vera ha il differenziale elettronico E-Diff 3, il controllo di trazione F1-Trac e l’ABS.',
     'Dati della casa. Oltre 325 chilometri orari. Da 0 a 100 in meno di 3,4 secondi, da 0 a 200 in 10,4 secondi. 400 metri da fermo in 11,3 secondi e un chilometro in 20,3 secondi.',
     'Lunghezza 4527, larghezza 1937, altezza 1213 millimetri. Passo 2650, carreggiata 1672 davanti e 1606 dietro, in millimetri.',
     'Peso a secco 1380 chilogrammi, 1485 in ordine di marcia con cerchi leggeri e sedili sportivi. 42 per cento del peso sull’asse anteriore e 58 sul posteriore. Serbatoio 86, bagagliaio 230 litri.',
     'Pneumatici 235/35 davanti e 295/35 dietro. Cerchi da 20 pollici, larghi 8,5 pollici davanti e 10,5 dietro. Dischi carboceramici da 398 e 360 millimetri.',
     '127 cavalli per litro. Il peso a secco per cavallo è di 2,42 chilogrammi. Il tempo sul giro della casa a Fiorano è di un minuto e 25 secondi.',
     'Secondo il ciclo di prova europeo dell’epoca, il consumo era di 13,3 litri per 100 chilometri e le emissioni di 307 grammi di anidride carbonica per chilometro.',
     'La frenata da 100 a fermo richiede 32,5 metri, da 200 ne richiede 128. Fisica, rapporti, suono ed esterni nel gioco sono approssimazioni.'
    ]
   },
   fr: {
    drivetrainSpeech: 'propulsion.',
    specs: [
     'Ferrari 458 Italia. Coupé deux places. Moteur central V8 atmosphérique à essence, ouvert à 90 degrés. Cylindrée 4499 centimètres cubes.',
     '570 chevaux à 9000 tours. Couple de 540 newtons-mètres à 6000. Alésage 94 et course 81 millimètres. Taux de compression 12,5 à un.',
     'Propulsion, boîte F1 à double embrayage et sept rapports. La vraie voiture dispose du différentiel électronique E-Diff 3, de l’antipatinage F1-Trac et de l’ABS.',
     'Chiffres du constructeur. Plus de 325 kilomètres heure. De 0 à 100 en moins de 3,4 secondes, de 0 à 200 en 10,4 secondes. 400 mètres départ arrêté en 11,3 secondes et un kilomètre en 20,3 secondes.',
     'Longueur 4527, largeur 1937, hauteur 1213 millimètres. Empattement 2650, voies de 1672 à l’avant et 1606 à l’arrière, en millimètres.',
     'Poids à sec 1380 kilogrammes, 1485 en ordre de marche avec jantes légères et sièges sport. 42 pour cent du poids sur l’essieu avant et 58 sur l’arrière. Réservoir 86, coffre 230 litres.',
     'Pneus 235/35 à l’avant et 295/35 à l’arrière. Jantes de 20 pouces, larges de 8,5 pouces à l’avant et 10,5 à l’arrière. Disques carbone-céramique de 398 et 360 millimètres.',
     '127 chevaux par litre. Le poids à sec par cheval est de 2,42 kilogrammes. Le temps au tour du constructeur à Fiorano est d’une minute 25 secondes.',
     'Selon le cycle d’essai européen de l’époque, la consommation était de 13,3 litres aux 100 kilomètres et les émissions de 307 grammes de dioxyde de carbone par kilomètre.',
     'Le freinage de 100 à l’arrêt demande 32,5 mètres, de 200 il en demande 128. La physique, les rapports, le son et la carrosserie du jeu sont des approximations.'
    ]
   },
   es: {
    drivetrainSpeech: 'tracción trasera.',
    specs: [
     'Ferrari 458 Italia. Cupé de dos plazas. Motor central V8 atmosférico de gasolina, con bancadas a 90 grados. Cilindrada 4499 centímetros cúbicos.',
     '570 caballos a 9000 revoluciones. Par de 540 newton metro a 6000. Diámetro 94 y carrera 81 milímetros. Relación de compresión 12,5 a uno.',
     'Tracción trasera, cambio F1 de doble embrague y siete marchas. El coche real tiene el diferencial electrónico E-Diff 3, el control de tracción F1-Trac y ABS.',
     'Datos del fabricante. Más de 325 kilómetros por hora. De 0 a 100 en menos de 3,4 segundos, de 0 a 200 en 10,4 segundos. 400 metros con salida parada en 11,3 segundos y un kilómetro en 20,3 segundos.',
     'Longitud 4527, anchura 1937, altura 1213 milímetros. Batalla 2650, vía de 1672 delante y 1606 detrás, en milímetros.',
     'Peso en seco 1380 kilos, 1485 en orden de marcha con llantas ligeras y asientos deportivos. 42 por ciento del peso en el eje delantero y 58 en el trasero. Depósito 86, maletero 230 litros.',
     'Neumáticos 235/35 delante y 295/35 detrás. Llantas de 20 pulgadas, de 8,5 pulgadas de ancho delante y 10,5 detrás. Discos carbocerámicos de 398 y 360 milímetros.',
     '127 caballos por litro. El peso en seco por caballo es de 2,42 kilos. El tiempo por vuelta del fabricante en Fiorano es de un minuto y 25 segundos.',
     'Según el ciclo de homologación europeo de la época, el consumo era de 13,3 litros cada 100 kilómetros y las emisiones de 307 gramos de dióxido de carbono por kilómetro.',
     'Frenar de 100 a parado requiere 32,5 metros, desde 200 requiere 128 metros. La física, los desarrollos, el sonido y el exterior del juego son aproximaciones.'
    ]
   }
  }
 }),
 defineVehicle({
  id: 'subaru-impreza-wrx-sti-2005',
  legacyIndex: 4,
  name: 'Subaru Impreza WRX STi',
  price: 0,
  meta: {
   badge: 'BOXER · AWD',
   drivetrainSpeech: 'štirikolesni pogon.',
   category: 'rally-street',
   fictional: false,
   year: 2005
  },
  dimensions: {length: 4.415, width: 1.74, height: 1.43},
  physics: {
   power: 304,
   top: 250,
   grip: .97,
   redline: 7000,
   idleRpm: 870,
   garageIdleRpm: 920,
   gears: 6,
   ratios: stiSpeeds,
   mass: 1504,
   wheelbase: 2.54,
   boxer: true,
   shiftTime: .22,
   gravelPenalty: .27,
   upshiftRatio: .937,
   downshiftRatio: .76,
   clutchSlipSpeed: 28,
   clutchSlipRpm: 3500,
   rollingDrag: .16,
   aeroDrag: .00032,
   brakeAccel: 10.4,
   brakeHighSpeedDrop: 0,
   brakeHighSpeedStart: 0,
   brakeHighSpeedSpan: 1,
   corneringGrip: 15.3,
   coachDecel: 8.6,
   progressive: {cornerInitial: .43, cornerRise: 1.8, straightInitial: .46, straightRise: .85},
   autoBrake: {gravelSpeedScale: 1, highSpeedThreshold: 0, highSpeedLookahead: 0, highSpeedScale: 1},
   powertrain: {kind: 'turbo-boxer', peakTorqueNm: 407, efficiency: .84, maxAccelGrip: 9.5}
  },
  camera: {
   cockpitHeight: 1.16,
   garageSpan: 7.92,
   garageEngineAngle: .06,
   garageEngineHeightOffset: 0
  },
  model: {builder: 'impreza-sedan'},
  visual: {defaultColor: 6, legacyColorGroup: 'stiColor'},
  audio: {
   ignition: {key: 'start', raceRate: .95, garageRate: .95},
   shift: {style: 'rally'},
   lift: {threshold: 3800, style: 'pop', key: 'stiPop', gain: .31, backGain: .46, rate: 1, pan: .1},
   bands: [1350, 2700, 3250, 5050],
   layers: [
    {id: 'stiLow', key: 'stiIdle', band: 'low', gain: 1.1, pan: -.05},
    {id: 'stiMiddle', key: 'stiMid', band: 'mid', gain: 1, backGain: .91, pan: .06},
    {id: 'stiTop', key: 'stiHigh', band: 'high', gain: 1, powerBase: .81, powerScale: .23, pan: -.045}
   ],
   smoothLoops: ['stiIdle', 'stiMid', 'stiHigh'],
   opponentKey: 'stiHigh'
  },
  specs: [
   'Subaru Impreza WRX STi. Štirivratna športna limuzina, kanadska izvedba za leto 2005. Modra karoserija, zlate napere, odprtina na pokrovu motorja in visoko zadnje krilo.',
   'Spredaj je 2,5-litrski bokserski štirivaljnik s 16 ventili, turbopolnilnikom in hladilnikom polnilnega zraka. Moč 300 ameriških konjskih moči, približno 304 metrične, pri 6.000 vrtljajih. Navor približno 407 njutonmetrov pri 4.000.',
   'Stalni štirikolesni pogon, nastavljiv sredinski diferencial in šeststopenjski ročni menjalnik. Končno prestavno razmerje 3,9. V igri lahko vključiš samodejno prestavljanje.',
   'Dolžina 4.415, širina brez ogledal 1.740, višina 1.430 in medosje 2.540 milimetrov. Masa 1.504 kilograme. Rezervoar 60 litrov.',
   'Pnevmatike 225 skozi 45 na 17-palčnih kovanih platiščih. Zavore Brembo, spredaj 323 in zadaj 313 milimetrov. Obračalni krog 11,4 metra.',
   'Fizika in videz sta približka. Igra omeji hitrost na 250 kilometrov na uro. Posnetek motorja WRX STI je prirejen, letnik posnetega vozila ni potrjen.'
  ],
  text: {
   en: {
    drivetrainSpeech: 'all-wheel drive.',
    specs: [
     'Subaru Impreza WRX STi. Four-door sports saloon, Canadian version for 2005. Blue body, gold spokes, a bonnet scoop and a tall rear wing.',
     'At the front is a 2.5-litre boxer four with 16 valves, a turbocharger and an intercooler. 300 US horsepower, about 304 metric, at 6,000 rpm. Torque about 407 newton metres at 4,000.',
     'Permanent all-wheel drive, adjustable centre differential and a six-speed manual gearbox. Final drive ratio 3.9. In the game you can switch on automatic shifting.',
     'Length 4,415, width without mirrors 1,740, height 1,430 and wheelbase 2,540 millimetres. Weight 1,504 kilograms. Fuel tank 60 litres.',
     'Tyres 225/45 on 17-inch forged wheels. Brembo brakes, 323 at the front and 313 at the rear, in millimetres. Turning circle 11.4 metres.',
     'Physics and looks are approximations. The game limits speed to 250 kilometres per hour. The WRX STI engine recording is adapted; the model year of the recorded car is not confirmed.'
    ]
   },
   de: {
    drivetrainSpeech: 'Allradantrieb.',
    specs: [
     'Subaru Impreza WRX STi. Viertürige Sportlimousine, kanadische Version für 2005. Blaue Karosserie, goldene Speichen, eine Hutze auf der Motorhaube und ein hoher Heckflügel.',
     'Vorne sitzt ein 2,5-Liter-Vierzylinder-Boxer mit 16 Ventilen, Turbolader und Ladeluftkühler. 300 US-PS, etwa 304 metrische PS, bei 6000 Umdrehungen. Drehmoment etwa 407 Newtonmeter bei 4000.',
     'Permanenter Allradantrieb, einstellbares Mitteldifferenzial und ein manuelles Sechsganggetriebe. Achsübersetzung 3,9. Im Spiel kannst du das automatische Schalten einschalten.',
     'Länge 4415, Breite ohne Spiegel 1740, Höhe 1430 und Radstand 2540 Millimeter. Gewicht 1504 Kilogramm. Tank 60 Liter.',
     'Reifen 225/45 auf geschmiedeten 17-Zoll-Rädern. Brembo-Bremsen, 323 vorne und 313 hinten, in Millimetern. Wendekreis 11,4 Meter.',
     'Physik und Aussehen sind Annäherungen. Das Spiel begrenzt die Geschwindigkeit auf 250 Kilometer pro Stunde. Die Aufnahme des WRX-STI-Motors ist bearbeitet; das Modelljahr des aufgenommenen Autos ist nicht bestätigt.'
    ]
   },
   it: {
    drivetrainSpeech: 'trazione integrale.',
    specs: [
     'Subaru Impreza WRX STi. Berlina sportiva a quattro porte, versione canadese del 2005. Carrozzeria blu, raggi dorati, una presa d’aria sul cofano e un alettone posteriore alto.',
     'Davanti c’è un quattro cilindri boxer da 2,5 litri con 16 valvole, turbocompressore e intercooler. 300 cavalli americani, circa 304 metrici, a 6000 giri. Coppia di circa 407 newton metro a 4000.',
     'Trazione integrale permanente, differenziale centrale regolabile e cambio manuale a sei marce. Rapporto finale 3,9. Nel gioco puoi attivare il cambio automatico.',
     'Lunghezza 4415, larghezza senza specchietti 1740, altezza 1430 e passo 2540 millimetri. Peso 1504 chilogrammi. Serbatoio 60 litri.',
     'Pneumatici 225/45 su cerchi forgiati da 17 pollici. Freni Brembo, 323 davanti e 313 dietro, in millimetri. Diametro di sterzata 11,4 metri.',
     'Fisica e aspetto sono approssimazioni. Il gioco limita la velocità a 250 chilometri orari. La registrazione del motore WRX STI è adattata; l’anno del modello dell’auto registrata non è confermato.'
    ]
   },
   fr: {
    drivetrainSpeech: 'transmission intégrale.',
    specs: [
     'Subaru Impreza WRX STi. Berline sportive quatre portes, version canadienne de 2005. Carrosserie bleue, jantes dorées, une écope sur le capot et un grand aileron arrière.',
     'À l’avant, un quatre cylindres boxer de 2,5 litres à 16 soupapes, avec turbocompresseur et échangeur. 300 chevaux américains, environ 304 chevaux métriques, à 6000 tours. Couple d’environ 407 newtons-mètres à 4000.',
     'Transmission intégrale permanente, différentiel central réglable et boîte manuelle à six rapports. Rapport de pont 3,9. Dans le jeu, vous pouvez activer le passage automatique des rapports.',
     'Longueur 4415, largeur sans rétroviseurs 1740, hauteur 1430 et empattement 2540 millimètres. Poids 1504 kilogrammes. Réservoir 60 litres.',
     'Pneus 225/45 sur jantes forgées de 17 pouces. Freins Brembo, 323 à l’avant et 313 à l’arrière, en millimètres. Diamètre de braquage 11,4 mètres.',
     'La physique et l’apparence sont des approximations. Le jeu limite la vitesse à 250 kilomètres heure. L’enregistrement du moteur WRX STI est adapté ; l’année du modèle enregistré n’est pas confirmée.'
    ]
   },
   es: {
    drivetrainSpeech: 'tracción total.',
    specs: [
     'Subaru Impreza WRX STi. Berlina deportiva de cuatro puertas, versión canadiense de 2005. Carrocería azul, radios dorados, una toma de aire en el capó y un alerón trasero alto.',
     'Delante lleva un bóxer de cuatro cilindros y 2,5 litros con 16 válvulas, turbocompresor e intercooler. 300 caballos estadounidenses, unos 304 métricos, a 6000 revoluciones. Par de unos 407 newton metro a 4000.',
     'Tracción total permanente, diferencial central ajustable y cambio manual de seis marchas. Relación final 3,9. En el juego puedes activar el cambio automático.',
     'Longitud 4415, anchura sin retrovisores 1740, altura 1430 y batalla 2540 milímetros. Peso 1504 kilos. Depósito de 60 litros.',
     'Neumáticos 225/45 en llantas forjadas de 17 pulgadas. Frenos Brembo, 323 delante y 313 detrás, en milímetros. Diámetro de giro 11,4 metros.',
     'La física y el aspecto son aproximaciones. El juego limita la velocidad a 250 kilómetros por hora. La grabación del motor WRX STI está adaptada; no está confirmado el año del modelo del coche grabado.'
    ]
   }
  }
 }),
 sportCar({
  id:'brin-s',name:'Brin S',price:0,builder:'roadster',color:3,
  dimensions:[3.82,1.74,1.21],wheelbase:2.33,wheelRadius:.301,mass:940,power:218,torque:235,redline:7600,
  ratios:[0,59,96,134,170,198,226],grip:1.04,traction:8.1,brake:12.8,shift:.14,gravel:.32,
  bands:[1480,2600,3300,4780],gains:[.012,.067,.039,.025,.02],exhaust:.81,ignitionRate:1.23,
  description:['Odprt dvosed s štirivaljnikom','Open two-seater with a four-cylinder engine',
   'Offener Zweisitzer mit Vierzylinder','Spider a due posti con motore a quattro cilindri',
   'Roadster deux places à quatre cylindres','Descapotable biplaza de cuatro cilindros']
 }),
 sportCar({
  id:'kras-t4',name:'Kras T4',price:300,builder:'pickup',color:4,awd:true,v8:true,
  dimensions:[4.84,1.96,1.76],wheelbase:2.96,wheelRadius:.397,mass:1840,power:415,torque:585,redline:6400,
  ratios:[0,54,91,130,165,191,211],grip:.96,traction:10.4,brake:12.1,shift:.17,gravel:.16,
  bands:[1150,2360,3350,5080],gains:[.048,.079,.049,.015,.007],exhaust:1.04,ignitionRate:.84,
  description:['Poltovornjak z odprtim kesonom in motorjem V8','Open-bed pickup with a V8',
   'Pick-up mit offener Ladefläche und V8','Pick-up con cassone aperto e motore V8',
   'Pick-up à benne ouverte et moteur V8','Camioneta con caja abierta y motor V8']
 }),
 sportCar({
  id:'sava-touring',name:'Sava Touring',price:500,builder:'estate',color:6,awd:true,
  dimensions:[4.59,1.84,1.49],wheelbase:2.72,wheelRadius:.341,mass:1470,power:365,torque:455,redline:7100,
  ratios:[0,65,101,142,182,218,248],grip:1.07,traction:10.8,brake:13.6,shift:.11,gravel:.22,
  bands:[1550,2850,3790,4990],gains:[.038,.052,.061,.013,.008],exhaust:.72,ignitionRate:1.05,
  description:['Športni karavan s štirivaljnikom','Sport estate with a four-cylinder engine',
   'Sportkombi mit Vierzylinder','Station wagon sportiva a quattro cilindri',
   'Break sportif à quatre cylindres','Familiar deportivo de cuatro cilindros']
 }),
 sportCar({
  id:'orion-gt',name:'Orion GT',price:800,builder:'fastback',color:5,v8:true,
  dimensions:[4.71,1.94,1.32],wheelbase:2.78,wheelRadius:.354,mass:1575,power:535,torque:640,redline:7200,
  ratios:[0,77,118,166,208,248,283,304],grip:1,traction:8.95,brake:13,shift:.078,gravel:.36,
  bands:[1280,2700,3820,5700],gains:[.018,.052,.085,.044,.017],exhaust:.96,ignitionRate:.93,
  description:['Kupe z dolgim pokrovom in motorjem V8','Long-bonnet V8 fastback',
   'V8-Coupé mit langer Motorhaube','Coupé V8 con cofano lungo',
   'Coupé V8 à long capot','Cupé V8 de capó largo']
 }),
 sportCar({
  id:'iskra-r',name:'Iskra R',price:1500,builder:'prototype',color:1,v8:true,midEngine:true,
  dimensions:[4.38,1.99,1.11],wheelbase:2.69,wheelRadius:.326,mass:1085,power:645,torque:565,redline:9400,
  ratios:[0,83,125,170,213,260,305,342],grip:1.11,traction:11.4,brake:16.5,shift:.049,gravel:.41,
  bands:[1500,2850,4110,6830],gains:[.008,.025,.064,.053,.036],exhaust:.87,ignitionRate:1.13,
  description:['Dirkalni prototip s sredinskim motorjem V8','Racing prototype with a mid-mounted V8',
   'Rennprototyp mit V8-Mittelmotor','Prototipo da corsa con motore V8 centrale',
   'Prototype de course à moteur V8 central','Prototipo de competición con motor V8 central']
 }),
 defineVehicle({
  id:'mercedes-amg-gt-r-2017', name:'Mercedes-AMG GT R', price:1000,
  meta:{badge:'V8 BITURBO · RWD',drivetrainSpeech:'zadnji pogon.',category:'gt',fictional:false,year:2017},
  dimensions:{length:4.551,width:2.007,height:1.284},
  model:{builder:'green-hell',paletteOverrides:{3:0x72bc35}},
  visual:{defaultColor:3,legacyColorGroup:'gtColor'},
  camera:{cockpitHeight:1.018,garageSpan:8.38,garageEngineAngle:.14,garageEngineHeightOffset:.23},
  physics:{
   ...rxPhysicsBase,power:585,top:318,grip:1.045,gears:7,redline:7000,
   idleRpm:850,garageIdleRpm:900,shiftTime:.074,gravelPenalty:.36,
   mass:1555,wheelbase:2.63,wheelRadius:.3515,rwd:true,
   // C190, 325/30 ZR20. Nominal circumference, 3.88 final drive.
   ratios:[0,...[3.08,2.19,1.63,1.29,1.03,.84,.69].map(r=>Math.PI*.703*7000*.06/(3.88*r))],
   upshiftRatio:.965,downshiftRatio:.74,clutchSlipSpeed:36,clutchSlipRpm:2750,
   brakeAccel:13.12,corneringGrip:14.9,coachDecel:10.45,rollingDrag:.186,aeroDrag:.000309,
   autoBrake:{gravelSpeedScale:.925,highSpeedThreshold:35,highSpeedLookahead:.53,highSpeedScale:.94},
   powertrain:{kind:'biturbo-v8',peakTorqueNm:700,efficiency:.902,maxAccelGrip:8.01}
  },
  audio:{
   ignition:{key:'amgStart',raceRate:1,garageRate:1},shift:{style:'dct'},
   lift:{threshold:3850,style:'pop',key:'amgPop',gain:.29,backGain:.43,rate:1,pan:.08},
   bands:[1360,2340,3670,4990],opponentKey:'amgHigh',
   layers:[
    {id:'amgIdle',key:'amgIdle',band:'low',gain:.86,backGain:.98,pan:-.06},
    {id:'amgCruise',key:'amgMid',band:'mid',gain:.84,cabinGain:.71,backGain:1,pan:.06},
    {id:'amgPower',key:'amgHigh',band:'high',gain:.97,backGain:1.08,powerBase:.52,powerScale:.48,pan:-.04}
   ],
   harmonics:{orders:[1.5,2,4,8,12],gains:[.029,.054,.072,.034,.013],powerBase:.4,powerScale:.6,shiftScale:.42},
   whine:{baseFreq:810,rpmSpan:2290,speedFactor:2,gain:.008}
  },
  specs:[
   "Mercedes-AMG GT R. Dvosedežni kupe iz leta 2017 z zadnjim pogonom.",
   "Osemvaljnik V8 z dvema turbopolnilnikoma in prostornino 3.982 kubičnih centimetrov.",
   "585 konjskih moči pri 6.250 vrtljajih na minuto. Navor 700 njutonmetrov od 1.900 do 5.500 vrtljajev na minuto.",
   "Sedemstopenjski menjalnik z dvojno sklopko je pri zadnji osi. Avto ima tudi krmiljenje zadnjih koles.",
   "Po tovarniških podatkih od 0 do 100 kilometrov na uro v 3,6 sekunde. Največja hitrost je 318 kilometrov na uro.",
   "Dolžina 4.551, širina 2.007, višina 1.284 in medosna razdalja 2.630 milimetrov. Masa brez voznika po standardu DIN je 1.555 kilogramov.",
   "V igri so vozne lastnosti, zvok in videz približki."
  ],
  text:{
   en:{drivetrainSpeech:"rear-wheel drive.",specs:[
    "Mercedes-AMG GT R. Two-seat coupé from 2017 with rear-wheel drive.",
    "Twin-turbo V8 with a displacement of 3,982 cubic centimetres.",
    "585 metric horsepower at 6,250 revolutions per minute. Torque of 700 newton metres from 1,900 to 5,500 revolutions per minute.",
    "The seven-speed dual-clutch gearbox sits at the rear axle. The car also has rear-wheel steering.",
    "Factory figures. Zero to 100 kilometres per hour in 3.6 seconds. Top speed of 318 kilometres per hour.",
    "Length 4,551, width 2,007, height 1,284 and wheelbase 2,630 millimetres. DIN weight without the driver is 1,555 kilograms.",
    "Handling, sound and appearance are approximations in the game."
   ]},
   de:{drivetrainSpeech:"Hinterradantrieb.",specs:[
    "Mercedes-AMG GT R. Zweisitziges Coupé von 2017 mit Hinterradantrieb.",
    "V8-Biturbomotor mit 3.982 Kubikzentimetern Hubraum.",
    "585 PS bei 6.250 Umdrehungen pro Minute. 700 Newtonmeter von 1.900 bis 5.500 Umdrehungen pro Minute.",
    "Das Siebengang-Doppelkupplungsgetriebe sitzt an der Hinterachse. Auch die Hinterräder lenken mit.",
    "Werksangaben. Von 0 auf 100 Kilometer pro Stunde in 3,6 Sekunden. Höchstgeschwindigkeit 318 Kilometer pro Stunde.",
    "Länge 4.551, Breite 2.007, Höhe 1.284 und Radstand 2.630 Millimeter. Leergewicht nach DIN ohne Fahrer 1.555 Kilogramm.",
    "Fahrverhalten, Klang und Aussehen sind im Spiel angenähert."
   ]},
   it:{drivetrainSpeech:"trazione posteriore.",specs:[
    "Mercedes-AMG GT R. Coupé a due posti del 2017 a trazione posteriore.",
    "Motore V8 biturbo da 3.982 centimetri cubi.",
    "585 cavalli a 6.250 giri al minuto. Coppia di 700 newton metri da 1.900 a 5.500 giri al minuto.",
    "Il cambio a doppia frizione a sette rapporti è sull’asse posteriore. Anche le ruote posteriori sono sterzanti.",
    "Dati di fabbrica. Da 0 a 100 chilometri orari in 3,6 secondi. Velocità massima di 318 chilometri orari.",
    "Lunghezza 4.551, larghezza 2.007, altezza 1.284 e passo 2.630 millimetri. Massa a vuoto secondo la norma DIN, senza conducente, 1.555 chilogrammi.",
    "Nel gioco il comportamento su strada, il suono e l’aspetto sono approssimativi."
   ]},
   fr:{drivetrainSpeech:"propulsion arrière.",specs:[
    "Mercedes-AMG GT R. Coupé deux places de 2017 à propulsion arrière.",
    "Moteur V8 biturbo de 3 982 centimètres cubes.",
    "585 chevaux à 6 250 tours par minute. Couple de 700 newtons-mètres de 1 900 à 5 500 tours par minute.",
    "La boîte à double embrayage à sept rapports est montée sur l’essieu arrière. Les roues arrière sont directrices.",
    "Données constructeur. De 0 à 100 kilomètres par heure en 3,6 secondes. Vitesse maximale de 318 kilomètres par heure.",
    "Longueur 4 551, largeur 2 007, hauteur 1 284 et empattement 2 630 millimètres. Masse à vide selon la norme DIN, sans conducteur, 1 555 kilogrammes.",
    "La conduite, le son et l’apparence sont reproduits de façon approximative dans le jeu."
   ]},
   es:{drivetrainSpeech:"tracción trasera.",specs:[
    "Mercedes-AMG GT R. Cupé biplaza de 2017 con tracción trasera.",
    "Motor V8 biturbo de 3.982 centímetros cúbicos.",
    "585 caballos a 6.250 revoluciones por minuto. Par de 700 newton metro entre 1.900 y 5.500 revoluciones por minuto.",
    "La caja de siete marchas y doble embrague va en el eje trasero. Las ruedas traseras también son direccionales.",
    "Datos de fábrica. De 0 a 100 kilómetros por hora en 3,6 segundos. Velocidad máxima de 318 kilómetros por hora.",
    "Longitud 4.551, anchura 2.007, altura 1.284 y distancia entre ejes 2.630 milímetros. Peso sin conductor según la norma DIN, 1.555 kilogramos.",
    "El comportamiento, el sonido y el aspecto del coche en el juego son aproximados."
   ]}
  }
 })
]

export const defaultVehicleId = vehicles[0].id

/** @type {ReadonlyMap<VehicleId, VehicleDefinition>} */
export const vehicleMap = new Map(vehicles.map(v => [v.id, v]))

/** @type {ReadonlyMap<number, VehicleId>} */
export const legacyVehicleIds = new Map(
 vehicles.filter(v => Number.isInteger(v.legacyIndex)).map(v => [v.legacyIndex, v.id])
)

/** @type {ReadonlySet<string>} */
export const smoothLoopKeys = new Set(vehicles.flatMap(v => v.audio.smoothLoops || []))

/** @returns {VehicleId[]} */
export function starterVehicleIds() {
 return vehicles.filter(v => v.price === 0).map(v => v.id)
}

/** @param {unknown} ref @returns {VehicleId | null} */
export function parseVehicleRef(ref) {
 if (typeof ref === 'string') {
  if (vehicleMap.has(ref)) return ref
  if (/^\d+$/.test(ref)) {
   const n = Number(ref)
   if (legacyVehicleIds.has(n)) return legacyVehicleIds.get(n)
  }
  return null
 }
 if (typeof ref === 'number' && Number.isInteger(ref) && legacyVehicleIds.has(ref)) {
  return legacyVehicleIds.get(ref)
 }
 return null
}

/** @param {unknown} ref @returns {boolean} */
export function hasVehicle(ref) {
 return parseVehicleRef(ref) !== null
}

/** @param {unknown} ref @returns {VehicleId} */
export function resolveVehicleId(ref) {
 return parseVehicleRef(ref) ?? defaultVehicleId
}

/** @param {unknown} ref @returns {VehicleDefinition} */
export function getVehicle(ref) {
 return vehicleMap.get(resolveVehicleId(ref))
}

/**
 * Vehicle text in a language, falling back to the Slovenian source fields.
 * @param {VehicleDefinition} v
 * @param {'specs' | 'drivetrainSpeech'} field
 * @param {string} lang
 */
export function vehicleText(v, field, lang) {
 const own = v.text?.[lang]?.[field]
 if (own !== undefined) return own
 return field === 'specs' ? v.specs : v.meta.drivetrainSpeech
}

/** @param {unknown} color @param {number} fallback @returns {number} */
export function normalizeColor(color, fallback = 0) {
 if (typeof color === 'number' && Number.isInteger(color) && color >= 0 && color < palettes.length) {
  return color
 }
 return Number.isInteger(fallback) && fallback >= 0 && fallback < palettes.length ? fallback : 0
}

/**
 * Validate one vehicle definition and return a list of human-readable errors.
 * @param {any} v
 * @returns {string[]}
 */
export function validateVehicle(v) {
 const errors = []
 const fail = msg => errors.push(`${v?.id || '(unnamed)'}: ${msg}`)
 const finitePos = x => typeof x === 'number' && Number.isFinite(x) && x > 0
 const finiteNonNeg = x => typeof x === 'number' && Number.isFinite(x) && x >= 0

 if (!v || typeof v !== 'object') return ['Vehicle entry must be an object']
 if (typeof v.id !== 'string' || !VEHICLE_ID_PATTERN.test(v.id)) fail('invalid stable id')
 if (v.legacyIndex !== undefined && (!Number.isInteger(v.legacyIndex) || v.legacyIndex < 0)) fail('invalid legacyIndex')
 if (typeof v.name !== 'string' || !v.name.trim()) fail('missing name')
 if (!Number.isInteger(v.price) || v.price < 0) fail('invalid price')

 if (!v.meta || typeof v.meta.badge !== 'string' || !v.meta.badge.trim()) fail('missing meta.badge')
 if (!v.meta || typeof v.meta.drivetrainSpeech !== 'string' || !v.meta.drivetrainSpeech.trim()) fail('missing meta.drivetrainSpeech')
 if (!v.meta || !KNOWN_CATEGORIES.has(v.meta.category)) fail('invalid meta.category')

 if (!v.dimensions || !finitePos(v.dimensions.length) || v.dimensions.length < 2 || v.dimensions.length > 8) fail('invalid dimensions.length')
 if (!v.dimensions || !finitePos(v.dimensions.width) || v.dimensions.width < 1 || v.dimensions.width > 3) fail('invalid dimensions.width')
 if (!v.dimensions || !finitePos(v.dimensions.height) || v.dimensions.height < .8 || v.dimensions.height > 3.5) fail('invalid dimensions.height')

 const ph = v.physics
 if (!ph || typeof ph !== 'object') {
  fail('missing physics')
 } else {
  const sport = sportBuilders.has(v.model?.builder)
  if ((sport || ph.wheelbase !== undefined) && (!finitePos(ph.wheelbase) || ph.wheelbase >= v.dimensions?.length)) fail('invalid physics.wheelbase')
  if (sport || ph.wheelRadius !== undefined) {
   if (!finitePos(ph.wheelRadius) || ph.wheelRadius >= v.dimensions?.height/2) fail('invalid physics.wheelRadius')
  }
  if (!finitePos(ph.power)) fail('invalid physics.power')
  if (!finitePos(ph.top)) fail('invalid physics.top')
  if (!finitePos(ph.grip)) fail('invalid physics.grip')
  if (!finitePos(ph.idleRpm) || !finitePos(ph.redline) || ph.idleRpm >= ph.redline) fail('invalid rpm bounds')
  if (!finitePos(ph.garageIdleRpm) || ph.garageIdleRpm < ph.idleRpm || ph.garageIdleRpm >= ph.redline) fail('invalid physics.garageIdleRpm')
  if (!Number.isInteger(ph.gears) || ph.gears < 1 || ph.gears > 10) fail('invalid physics.gears')
  if (!Array.isArray(ph.ratios) || ph.ratios.length !== ph.gears + 1 || ph.ratios[0] !== 0) {
   fail('physics.ratios length must equal gears + 1 starting with 0')
  } else {
   for (let i = 1; i < ph.ratios.length; i++) {
    if (!finitePos(ph.ratios[i]) || ph.ratios[i] <= ph.ratios[i - 1]) fail(`non-increasing gear ratio at ${i}`)
   }
   if (ph.ratios[ph.gears] < ph.top * .95) fail('top gear ratio cannot reach vehicle top speed')
  }
  if (!finiteNonNeg(ph.shiftTime) || ph.shiftTime > 1) fail('invalid physics.shiftTime')
  if (!finiteNonNeg(ph.gravelPenalty) || ph.gravelPenalty >= 1) fail('invalid physics.gravelPenalty')
  if (!finitePos(ph.downshiftRatio) || !finitePos(ph.upshiftRatio) || ph.downshiftRatio >= ph.upshiftRatio || ph.upshiftRatio > 1) fail('invalid shift ratios')
  if (!finitePos(ph.clutchSlipSpeed) || !finiteNonNeg(ph.clutchSlipRpm)) fail('invalid clutch slip parameters')
  if (!finiteNonNeg(ph.rollingDrag) || !finiteNonNeg(ph.aeroDrag)) fail('invalid drag coefficients')
  if (!finitePos(ph.brakeAccel) || !finitePos(ph.corneringGrip) || !finitePos(ph.coachDecel)) fail('invalid braking or cornering parameters')
  if (!finiteNonNeg(ph.brakeHighSpeedDrop)) fail('invalid physics.brakeHighSpeedDrop')
  if (ph.brakeHighSpeedDrop > 0 && (!finiteNonNeg(ph.brakeHighSpeedStart) || !finitePos(ph.brakeHighSpeedSpan))) fail('invalid high-speed brake fade parameters')
  const pr = ph.progressive
  if (!pr || !finitePos(pr.cornerInitial) || pr.cornerInitial > 1 || !finitePos(pr.cornerRise) || !finitePos(pr.straightInitial) || pr.straightInitial > 1 || !finitePos(pr.straightRise)) {
   fail('invalid physics.progressive')
  }
  const ab = ph.autoBrake
  if (!ab || !finitePos(ab.gravelSpeedScale) || ab.gravelSpeedScale > 1 || !finiteNonNeg(ab.highSpeedThreshold) || !finiteNonNeg(ab.highSpeedLookahead) || !finitePos(ab.highSpeedScale) || ab.highSpeedScale > 1) {
   fail('invalid physics.autoBrake')
  }
  if (!ph.powertrain || !KNOWN_POWERTRAINS.has(ph.powertrain.kind)) {
   fail('unknown powertrain.kind')
  } else {
   if (!finitePos(ph.powertrain.maxAccelGrip)) fail('invalid powertrain.maxAccelGrip')
   if (ph.powertrain.kind !== 'rallycross') {
    if (!finitePos(ph.mass)) fail('non-rallycross powertrain requires physics.mass')
    if (!finitePos(ph.powertrain.peakTorqueNm)) fail('non-rallycross powertrain requires peakTorqueNm')
    if (!finitePos(ph.powertrain.efficiency) || ph.powertrain.efficiency > 1) fail('invalid powertrain.efficiency')
   }
  }
 }

 const cam = v.camera
 if (!cam || !finitePos(cam.cockpitHeight) || !finitePos(cam.garageSpan) || !Number.isFinite(cam.garageEngineAngle) || !Number.isFinite(cam.garageEngineHeightOffset)) {
  fail('invalid camera parameters')
 }

 if (!v.model || !KNOWN_BUILDERS.has(v.model.builder)) fail('unknown model.builder')
 if (v.model?.aero !== undefined && !['rally','sprint'].includes(v.model.aero)) fail('invalid model.aero')
 if (v.model?.roofHeight !== undefined && !finitePos(v.model.roofHeight)) fail('invalid model.roofHeight')
 if (v.model?.rimColor !== undefined && (!Number.isInteger(v.model.rimColor) || v.model.rimColor < 0 || v.model.rimColor > 0xffffff)) fail('invalid model.rimColor')
 if (v.model?.paletteOverrides !== undefined) {
  if (!v.model.paletteOverrides || typeof v.model.paletteOverrides !== 'object' || Array.isArray(v.model.paletteOverrides)) {
   fail('invalid model.paletteOverrides')
  } else {
   for (const [k, val] of Object.entries(v.model.paletteOverrides)) {
    const idx = Number(k)
    const validHex = typeof val === 'string' && /^#[0-9a-f]{6}$/i.test(val)
    const validInt = Number.isInteger(val) && val >= 0 && val <= 0xffffff
    if (!Number.isInteger(idx) || idx < 0 || idx >= palettes.length || (!validHex && !validInt)) {
     fail(`invalid model.paletteOverrides entry ${k}`)
    }
   }
  }
 }

 if (!v.visual || !Number.isInteger(v.visual.defaultColor) || v.visual.defaultColor < 0 || v.visual.defaultColor >= palettes.length) {
  fail('invalid visual.defaultColor')
 }
 if (!v.visual || !KNOWN_LEGACY_GROUPS.has(v.visual.legacyColorGroup)) {
  fail('invalid visual.legacyColorGroup')
 }

 const au = v.audio
 if (!au || typeof au !== 'object') {
  fail('missing audio')
 } else {
  if (!au.ignition || !KNOWN_EFFECT_KEYS.has(au.ignition.key) || !finitePos(au.ignition.raceRate) || !finitePos(au.ignition.garageRate)) fail('invalid audio.ignition')
  if (!au.shift || !['rally', 'dct'].includes(au.shift.style)) fail('invalid audio.shift')
  if (!au.lift || !['turbo', 'pop', 'v8'].includes(au.lift.style) || !finitePos(au.lift.threshold) || (ph && au.lift.threshold >= ph.redline)) fail('invalid audio.lift')
  if (au.lift?.key && !KNOWN_EFFECT_KEYS.has(au.lift.key)) fail(`unknown audio.lift.key ${au.lift.key}`)
  if (au.lift?.gain !== undefined && !finiteNonNeg(au.lift.gain)) fail('invalid audio.lift.gain')
  if (au.lift?.backGain !== undefined && !finiteNonNeg(au.lift.backGain)) fail('invalid audio.lift.backGain')
  if (au.lift?.rate !== undefined && !finitePos(au.lift.rate)) fail('invalid audio.lift.rate')
  if (au.lift?.pan !== undefined && (!Number.isFinite(au.lift.pan) || au.lift.pan < -1 || au.lift.pan > 1)) fail('invalid audio.lift.pan')
  if (!Array.isArray(au.bands) || au.bands.length !== 4 || !au.bands.every(finitePos)) {
   fail('audio.bands must contain 4 positive numbers')
  } else {
   const [ls, le, hs, he] = au.bands
   if (!(ls < le && le <= hs && hs < he)) fail('audio.bands transitions must be ordered and non-overlapping')
  }
  if (!Array.isArray(au.layers) || au.layers.length === 0) {
   fail('audio.layers must be non-empty')
  } else {
   const seenLayerIds = new Set()
   for (const layer of au.layers) {
    if (!layer || typeof layer !== 'object') { fail('audio layer must be an object'); continue }
    if (!layer.id || seenLayerIds.has(layer.id)) fail(`duplicate or missing audio layer id ${layer.id}`)
    seenLayerIds.add(layer.id)
    if (!KNOWN_ENGINE_LOOPS.has(layer.key)) fail(`unknown engine loop sample ${layer.key}`)
    if (!['low', 'mid', 'high', 'midHigh'].includes(layer.band)) fail(`invalid audio layer band ${layer.band}`)
    if (!finiteNonNeg(layer.gain) || !Number.isFinite(layer.pan) || layer.pan < -1 || layer.pan > 1) fail(`invalid audio layer gain/pan for ${layer.id}`)
    if (layer.backGain !== undefined && !finiteNonNeg(layer.backGain)) fail(`invalid audio layer backGain for ${layer.id}`)
    if (layer.cabinGain !== undefined && !finiteNonNeg(layer.cabinGain)) fail(`invalid audio layer cabinGain for ${layer.id}`)
    const hasBase = layer.powerBase !== undefined, hasScale = layer.powerScale !== undefined
    if (hasBase !== hasScale || (hasBase && (!finiteNonNeg(layer.powerBase) || !Number.isFinite(layer.powerScale)))) {
     fail(`invalid audio layer powerBase/powerScale for ${layer.id}`)
    }
    if (layer.band === 'midHigh' && (!finiteNonNeg(layer.midWeight) || !finiteNonNeg(layer.highWeight) || layer.midWeight + layer.highWeight <= 0)) {
     fail(`invalid midHigh weights for ${layer.id}`)
    }
   }
  }
  if (!KNOWN_ENGINE_LOOPS.has(au.opponentKey)) fail(`unknown audio.opponentKey ${au.opponentKey}`)
  if (au.opponentAltKey && !KNOWN_ENGINE_LOOPS.has(au.opponentAltKey)) fail(`unknown audio.opponentAltKey ${au.opponentAltKey}`)
  if (au.harmonics) {
   const {orders, gains, powerBase, powerScale, shiftScale} = au.harmonics
   if (!Array.isArray(orders) || !Array.isArray(gains) || !orders.length || orders.length !== gains.length || !orders.every(finitePos) || !gains.every(finiteNonNeg) || !finiteNonNeg(powerBase) || !Number.isFinite(powerScale) || !finiteNonNeg(shiftScale)) {
    fail('invalid audio.harmonics')
   }
  }
  if (au.whine !== undefined) {
   const w = au.whine
   if (!w || !finitePos(w.baseFreq) || !finiteNonNeg(w.rpmSpan) || !finiteNonNeg(w.speedFactor) || !finiteNonNeg(w.gain)) {
    fail('invalid audio.whine')
   }
  }
  if (au.smoothLoops !== undefined) {
   if (!Array.isArray(au.smoothLoops)) {
    fail('audio.smoothLoops must be an array')
   } else {
    for (const key of au.smoothLoops) {
     if (!KNOWN_ENGINE_LOOPS.has(key)) fail(`unknown smoothLoop key ${key}`)
    }
   }
  }
 }

 if (!Array.isArray(v.specs) || !v.specs.length || !v.specs.every(s => typeof s === 'string' && s.trim().length > 0)) {
  fail('specs must be a non-empty array of strings')
 }
 if (v.text !== undefined) {
  if (!v.text || typeof v.text !== 'object' || Array.isArray(v.text)) fail('text must be an object keyed by language id')
  else for (const [lang, entry] of Object.entries(v.text)) {
   if (!/^[a-z]{2,3}$/.test(lang)) fail(`text language ${lang} is not a language id`)
   if (!entry || typeof entry !== 'object' || Array.isArray(entry)) { fail(`text.${lang} must be an object`); continue }
   if (entry.specs !== undefined && (!Array.isArray(entry.specs) || entry.specs.length !== v.specs?.length || !entry.specs.every(x => typeof x === 'string' && x.trim()))) fail(`text.${lang}.specs must match specs in length`)
   if (entry.drivetrainSpeech !== undefined && (typeof entry.drivetrainSpeech !== 'string' || !entry.drivetrainSpeech.trim())) fail(`text.${lang}.drivetrainSpeech must be a non-empty string`)
  }
 }
 return errors
}

/**
 * Validate a complete vehicle registry (uniqueness + schema).
 * @param {readonly VehicleDefinition[]} list
 * @returns {string[]}
 */
export function validateVehicles(list = vehicles) {
 const errors = []
 if (!Array.isArray(list) || !list.length) return ['Vehicle registry must be non-empty']
 const ids = new Set()
 const legacy = new Set()
 let freeCount = 0
 for (const v of list) {
  errors.push(...validateVehicle(v))
  if (v?.id) {
   if (ids.has(v.id)) errors.push(`Duplicate vehicle id: ${v.id}`)
   ids.add(v.id)
  }
  if (Number.isInteger(v?.legacyIndex)) {
   if (legacy.has(v.legacyIndex)) errors.push(`Duplicate legacyIndex: ${v.legacyIndex}`)
   legacy.add(v.legacyIndex)
  }
  if (v?.price === 0) freeCount++
 }
 if (!freeCount) errors.push('Vehicle registry must include at least one free starter vehicle')
 return errors
}

const bootErrors = validateVehicles(vehicles)
if (bootErrors.length) {
 throw new Error('Invalid vehicle registry:\n' + bootErrors.join('\n'))
}
