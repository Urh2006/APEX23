# Preglednica funkcij APEX 23

## Novosti v 0.12.0

| Opravilo | Dostop | Preverjanje |
|---|---|---|
| Prepoznaj stran prehitevanja | F9, vrstici 9 in 10 | Približevanje, prehod po levi in desni, oddaljevanje, napoved predrte gume in servis |
| Potrobi ali poslušaj primer | Med vožnjo K, v F9 vrstica 11 | Blokirano prehitevanje, omejitev ponavljanja, premor in dvoboj |
| Prilagodi troblje | Zvok in glasba, vrstica 8 | Ločeno od motorjev tekmecev in navijaških fanfar |
| Razloči ukaze po zvoku | Zvok in glasba, vrstica 13 | Smeri, hitro ponavljanje, potrditev in vrnitev |

## Novosti v 0.11.0

| Opravilo | Dostop | Preverjanje |
|---|---|---|
| Izberi od enega do pet tekmecev | Hitra dirka, Kariera ali Pomoč pri vožnji | Isti seznam pred startom in med dirko, brez podvojenih avtomobilov |
| Poišči tekmeca in njegove težave | Startna vrsta, med vožnjo tipka T | Položaj, razdalja, trk, predrta guma, servis in varna vrnitev |
| Nastavi navijaške fanfare | Zvok in glasba, vrstica za Navijači | Utišanje pri ničli, med govorom in ob opozorilih |
| Kupi Mercedes-AMG GT R | Garaža, Izbira vozila | 1000 točk, barva, podatki v šestih jezikih, zagon in vožnja |

Sledenje posameznim uporabniškim opravilom iz [vodiča Top Speed](https://github.com/diamondStar35/top_speed/blob/main/docs/en/game-guide.md), [opisa Forza Motorsport](https://forza.net/motorsport) in [vodiča po dostopnosti Forza Motorsport](https://support.forza.net/hc/en-us/articles/46524064744851-Forza-Motorsport-Accessibility-Support). Vsaka funkcija je prilagojena igri APEX 23 z lastno kodo, zvoki, modeli, besedilom in vmesnikom. Preglednico dopolnjujemo pred vsako tematsko enoto.

## Enota 1 in 2: Posodobitve in zvok vozil (0.5.1–0.6.0)

| Vir | Uporabniško opravilo | Stanje v APEX 23 | Lastna izvedba | Razlike | Preizkus |
|---|---|---|---|---|---|
| Top Speed (§5, §17) | Samodejno preverjanje posodobitev ob zagonu, preklic, delovanje brez povezave | Izvedeno (0.5.1) | `Launcher.cs` (C#/.NET 4.8) preverja GitHub Releases, SHA-256, `files.sha256` in ohranja `Previous` | Samo Windows x64; brez Androida | `Checks.cs` (22 preverjanj), prenos z GitHuba |
| Top Speed (§10.2), Forza | Ločeni zvočni profili motorjev, obremenitev, spust plina, perspektive, Doppler | Izvedeno (0.6.0) | `src/engine-sound.mjs`, `src/audio.mjs`, `src/loop.mjs` (Web Audio, HRTF tekmeci, glajenje zank) | Prilagojeno 3D WebView2 kameram in garaži | `mix-test.mjs`, `loop-test.mjs` |

## Enota 3: Podatki vozil (0.7.0)

| Vir | Uporabniško opravilo | Stanje v APEX 23 | Lastna izvedba | Razlike | Preizkus |
|---|---|---|---|---|---|
| Top Speed (§9, §11.6), Forza | Izbira vozila iz lastnega voznega parka pred dirko in v garaži | Izvedeno (0.7.0) | Enoten register v `src/vehicles.mjs` s trajnimi identifikatorji (`peugeot-208-wrx` itd.), izbira v menijih F10, Garaža in Vozila | Brez fiksnih indeksov `0..4`; pripravljeno za širitev na 100 vozil | `vehicles-test.mjs`, `drive-test.mjs` |
| Forza | Nakup in odklepanje vozil s točkami kariere | Izvedeno (0.7.0) | `buyOrSelectVehicle` v `src/profile.mjs`, trajni identifikatorji v `c.owned`, brezplačni začetni avtomobili iz registra | Brez ločenih trgovin po znamkah do Enote 5/8 | `vehicles-test.mjs` (nakup, premalo točk, podvojitve) |
| Top Speed (§5, §22), Forza | Ohranitev profila, lastništva, barv in zgodovine ob nadgradnji | Izvedeno (0.7.0) | `migrateProfile` in `loadStoredProfile` v `src/profile.mjs` preselita `apex23-01` v `apex23-02` (s povratkom na `apex23-01`, če je `apex23-02` poškodovan) in pustita `apex23-01` nedotaknjen za ročni povratek prek `Previous/Apex23.exe` | Shranjevanje v `localStorage` pod shemo 2; napredek po ročnem povratku v 0.6 se ob ponovni nadgradnji ne združi samodejno | `vehicles-test.mjs` (migracija 0.4/0.5/0.6, poškodovan `apex23-02`, povratek) |
| Forza | Ločena izbira barve za vsako vozilo posebej | Izvedeno (0.7.0) | `c.carColors` po trajnem identifikatorju v `src/profile.mjs`, `setVehicleColor` in `selectVehicle` | 7 barvnih palet na avto z možnostjo preglasitve po modelu; brez urejevalnika nalepk | `vehicles-test.mjs` (ločene barve RX/GT/STi) |
| Forza Dostopnost | Govorno branje imena, pogona, moči in tehničnih podatkov vozila | Izvedeno (0.7.0) | `v.meta.badge`, `v.meta.drivetrainSpeech` in `v.specs` v `src/vehicles.mjs`, prebrano v menijih in s F8 | Prilagojeno slovenskemu branju (NVDA, JAWS, Windows glas) | `vehicles-test.mjs` (preverjanje besedil in metapodatkov) |
| Top Speed (§10.2), Forza | Zvočni in vizualni predogled vozila v garaži (kabina, motor, izpuh) | Izvedeno (0.7.0) | `v.camera` in `v.audio` v `src/vehicles.mjs` poganjata `src/view.mjs` in `src/audio.mjs` brez vezave na indekse | Samodejna prilagoditev kota motorja za sredinsko in spredaj nameščene motorje | `mix-test.mjs`, `vehicles-test.mjs` |
| Top Speed (§10.2), Forza | Fizika, prestavna razmerja, mere trkov in zaviranje po posameznem vozilu | Izvedeno (0.7.0) | `v.physics` in `v.dimensions` v `src/vehicles.mjs` poganjata `src/sim.mjs` in `src/race.mjs` | Ohranjena popolna združljivost fizike obstoječih 5 vozil | `drive-test.mjs` (45 krogov), `vehicles-test.mjs` (trki, prestave, povratek iz servisa) |
| Top Speed (§12, §16), Forza | Sinhronizacija izbranega vozila in videza med odjemalcema v dvoboju | Izvedeno (0.7.0) | `encodeReady` in `parsePeerMessage` v `src/peer.mjs` prenašata `ready|proga|id-vozila|barva` med usklajenima odjemalcema 0.7.0+; `src/view.mjs` izriše pravo vozilo in barvo tekmeca | Dvoboj zahteva različico 0.7.0+ na obeh računalnikih (različica 0.6.0 zavrne besedilni ID; razčlenjevalnik 0.7.0 ohranja le vhodno branje `0..4`) | `vehicles-test.mjs` (usklajen dvoboj 0.7.0 in preverjanje nezdružljivosti z 0.6.0) |
| Top Speed (§16), Forza | Preverjanje veljavnosti definicij vozil (priprava na 100 vozil in pakete) | Izvedeno (0.7.0) | `validateVehicle` in `validateVehicles` v `src/vehicles.mjs` ter JSDoc tipi za vozila, dvoboj in zvok | Ročni vnos zunanjih paketov vozil sledi v Enoti 10 | `vehicles-test.mjs` (zavrnitev neveljavnih definicij) |
| Top Speed (§11.6, §23) | Naključna izbira vozila | Izvedeno v 0.10.0 | F10 | Samo vozila v lasti | Tipkovnica v Edgeu |
| Forza | Predelave delov, nastavitve podvozja, gum in menjalnika | Načrtovano (Enota 7–8) | Fizikalni parametri so zdaj ločeni v `v.physics` | Podvozje, gume in nakup delov sledijo v Enoti 7 in 8 | — |
| Top Speed (§16) | Lastni podatkovni paketi vozil in izmenjava med igralci | Načrtovano (Enota 10) | Trajni ID in shema `validateVehicle` sta osnova | Varno nalaganje zunanjih paketov sledi v Enoti 10 | — |

## Enota 4: Jeziki in dostopnost (0.8.0, 0.9.0)

Popis vseh besedil, postopek za nove jezike in kontrolni seznam po jeziku so v [JEZIKI.md](JEZIKI.md).

| Vir | Uporabniško opravilo | Stanje v APEX 23 | Lastna izvedba | Razlike | Preizkus |
|---|---|---|---|---|---|
| Top Speed, Forza Dostopnost | Izbira jezika menijev, pomoči in sovoznika ob prvem zagonu in kadar koli pozneje | Izvedeno za slovenščino in angleščino (0.8.0) ter nemščino, italijanščino, francoščino in španščino (0.9.0) | `src/i18n.mjs`, katalogi `src/lang/*.mjs`, vrstica Jezik / Language v prvem meniju, Nastavitvah, Dostopnosti in Govoru | Prvi zagon sledi jeziku Windows, slovenska tipkovnica izbere slovenščino; stari profili ostanejo slovenski | `i18n-test.mjs`, `vehicles-test.mjs`, preizkus v Edge |
| Top Speed, Forza Dostopnost | Sovoznik, tekmeci, servis, stanje in povzetki v izbranem jeziku s pravilnimi števili in enotami | Izvedeno (0.8.0) | `t()` z `Intl.NumberFormat` in `Intl.PluralRules`, oblika za decimalna števila, `src/results.mjs` shrani rezultat jezikovno nevtralno | Rezultati pred 0.8.0 ostanejo slovenski | `i18n-test.mjs` (vsi ključi, množina, decimalke, povzetek) |
| Forza Dostopnost | Izbira glasu za branje brez bralnika in rezervni glas | Izvedeno (0.8.0) | `voice_()` v `src/audio.mjs`, vrstica Glas Windows v meniju Govor, opozorilo ob manjkajočem glasu | Slovenščina ostane na glasu gostitelja; glas Windows za druge jezike ni prostorsko postavljen | Preizkus v Edge (Hazel, Lado) |
| Forza Dostopnost | Imena tipk po razporeditvi igralčeve tipkovnice | Izvedeno (0.8.0) | `navigator.keyboard.getLayoutMap()` v `src/main.mjs` z rezervo QWERTZ za slovenščino in nemščino | Odvisno od podpore v WebView2; od 0.9.0 opis tipke za prestavo dol pove tipko nad njo po sporočeni razporeditvi (tudi AZERTY) | Preizkus v Edge s simulirano razporeditvijo |
| Top Speed | Večjezični zunanji zaganjalnik in posodobitve | Izvedeno (0.8.0 dvojezično, 0.9.0 šest jezikov) | `Launcher.L` in `LauncherText` v `Launcher.cs` | Nov zaganjalnik samo s celotnim ZIP-om; sporočilo gostitelja ob neuspelem zagonu ostane slovensko | `Checks.cs` (30 preverjanj) |
| Forza Dostopnost | Trinajst dodatnih jezikov | Delno (0.9.0: nemščina, italijanščina, francoščina, španščina; ostalih devet v naslednjih paketih) | Postopek in kontrolni seznam v `JEZIKI.md`, preglednica `i18n-inventory.mjs --tsv` | — | — |
| Forza Dostopnost | Preverjanje z NVDA in JAWS v živo | Odprto | — | V 0.8.0 in 0.9.0 ni preverjeno | — |

## Enota 5 · Garaža (prvi paket, 0.10.0)

| Vir | Uporabniško opravilo | Stanje v APEX 23 | Lastna izvedba | Razlike | Preizkus |
|---|---|---|---|---|---|
| Forza | Ogled vozila, odpiranje vrat in poslušanje motorja | Izvedeno za 10 vozil | Lastne karoserije, kabine, animirana kolesa, luči in poškodbe | Dve stopnji podrobnosti za igralca in tekmeca | Garaža, dirka, vrnitev, poraba pomnilnika |
| Top Speed (§11.6, §23) | Naključna izbira avtomobila | Izvedeno | F10, samo iz lastne garaže | Brez porabe točk | Tipkovnica, barva in besedilo za govor |
| Forza Dostopnost | Primerjava vozil brez slike | Izvedeno | Tehnični podatki v šestih jezikih in tri zvočne perspektive | Ista tipka za plin kot v dirki | Besedilo, mešalnik, vse proge in kamere |

## Prihajajoče enote (dopolnitev pred izvedbo)

- **Enota 4 (nadaljevanje):** hrvaščina, srbščina, portugalščina, poljščina, češčina, slovaščina, madžarščina, nizozemščina in romunščina
- **Enota 5:** Širitev garaže z 10 do 100 vozil (3D-modeli, več stopenj podrobnosti, zvok in dinamika)
- **Enota 6:** Učenje vožnje (Forza Blind Driving Assists & One-Touch Driving; Top Speed §10, §18)
- **Enota 7:** Fizika in strategija (Top Speed §10.6; Forza pnevmatike, gorivo, nastavitve, boksi)
- **Enota 8:** Tekmovanja (Forza kariera, kvalifikacije, pravila, AI, telemetrija)
- **Enota 9:** Spletna igra (Top Speed §12–14, §19; strežnik, sobe, klepet, glas)
- **Enota 10:** Ustvarjanje in skupnost (Top Speed §15–16; radio, lastne proge in vozila)
