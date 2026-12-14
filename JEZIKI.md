# Jeziki in dostopnost

Enota 4 razvojnega načrta. Različica 0.8.0 uvede jezikovno ogrodje ter popolno slovenščino in angleščino. Preostalih trinajst jezikov sledi v ločenih paketih po postopku spodaj.

## Zgradba

- `src/lang/sl.mjs` in `src/lang/en.mjs` sta kataloga z enakimi ključi. Slovenščina je izvorni jezik in rezerva za manjkajoči ključ.
- `src/i18n.mjs` izbere jezik (`detectLanguage`, `setLanguage`), oblikuje števila z `Intl.NumberFormat` in izbere množinsko obliko z `Intl.PluralRules`.
- Besedilo uporablja `{ime}` za vrednosti in `{n|unit.metres}` za število z enoto. Množinski vnos ima ključe `one`, `two`, `few`, `other` in podobno, kot jih vrne `Intl.PluralRules` za jezik. Neobvezna oblika `decimal` velja za decimalna števila (»1,5 metra«).
- Tehnični podatki vozil so v `src/vehicles.mjs`: slovenski izvor v `specs` in `meta.drivetrainSpeech`, prevodi v `text.<jezik>`. `validateVehicle` preveri, da se število vrstic ujema z izvorom.
- Rezultati se shranijo kot jezikovno nevtralni podatki (`data`, `v: 1`) in se ob branju izpišejo v trenutnem jeziku. Zapis hrani tudi izpisano besedilo, da različica 0.7.0 po ročnem povratku še prikaže zgodovino.
- Zunanji zaganjalnik (`Launcher.cs`) je slovenski, kadar je jezik vmesnika Windows slovenski ali je nameščena slovenska tipkovnica. Sicer je angleški. Igra pa ob prvem zagonu pogleda samo trenutno izbrano tipkovnico, zato sta lahko zaganjalnik in igra v različnih jezikih.

## Popis izgovorjenih in prikazanih dogodkov

`node i18n-inventory.mjs` izpiše povzetek po področjih. `node i18n-inventory.mjs --tsv de > de.tsv` pripravi preglednico vseh ključev s slovenskim in angleškim besedilom ter prazen stolpec za nov jezik. Stanje 0.8.0:

| Področje | Kje | Kanal | Ključi |
|---|---|---|---:|
| `call.` | Sovoznik med vožnjo | govor (sovoznik) | 22 |
| `race.` | Stanje vožnje, servis, trki, krogi | govor in prikaz | 42 |
| `traffic.` | Položaj tekmecev | govor (sovoznik, tipka T) | 16 |
| `hud.` | Merilniki med vožnjo | prikaz | 16 |
| `result.` | Povzetek vožnje in analiza | govor in prikaz | 12 |
| `track.` | Proge, ovinki in opisi | govor in prikaz | 79 |
| `surface.` | Podlaga | govor in prikaz | 4 |
| `cues.` | Zvočni znaki F9 | govor in prikaz | 22 |
| `help.` | Pomoč F1 | govor in prikaz | 11 |
| `net.` | Dvoboj in povezava | govor in prikaz | 39 |
| `speech.` | Govor, bralnik in glas | govor in prikaz | 28 |
| `unit.` | Enote in množina | govor in prikaz | 10 |
| `key.` | Imena tipk | govor in prikaz | 15 |
| `bind.` | Dejanja tipk | govor in prikaz | 24 |
| `notify.` | Kratka obvestila | govor in prikaz | 9 |
| ostalo | Meniji, nastavitve, garaža, kariera, trgovina, premor | govor in prikaz | 329 |
| Skupaj | | | 678 |

Zunaj katalogov so še:

- tehnični podatki petih vozil v `src/vehicles.mjs` (`text.en`),
- 24 sporočil zunanjega zaganjalnika v `Launcher.cs`, vključno s ponudbo in potekom posodobitve,
- navodila `Navodila.txt` (slovensko) in `Instructions.txt` (angleško),
- napisi in plakati ob progi v `src/view.mjs`, ki ostanejo del prizorišča in se ne prevajajo,
- sporočilo prevedenega gostitelja WebView2 ob neuspelem zagonu, ki je samo slovensko, ker izvorne kode gostitelja nimamo.

`i18n-test.mjs` preveri, da imata kataloga enake ključe, vrednosti in množinske oblike, da vsak ključ kdo uporablja, da v modulih igre ni ostalo slovensko besedilo, da se vsak ključ izpiše brez ostankov, ter števila, množino, decimalke, proge, tekmece in povzetke v obeh jezikih.

## Govor

- Slovenščina deluje kot v 0.7.0: meniji gredo bralniku zaslona prek gostitelja, sovoznik pa slovenskemu glasu Windows gostitelja.
- Drugi jeziki uporabijo glas Windows iz `speechSynthesis` z oznako jezika. Samodejno izbere samo glasove, nameščene v računalniku, zato govor deluje brez povezave in nič ne gre na spletno storitev. Med njimi ima prednost regija sistema Windows, nato privzeta regija jezika (`en-GB`). Spletni glas lahko igralec izbere samo ročno in je v seznamu označen z »potrebuje internet«.
- Če glas med branjem odpove, ker ga ni več ali spletni glas nima povezave, ga igra do konca seje preskoči in isto besedilo ponovi z naslednjim nameščenim glasom za isti jezik. Če takega glasu ni, prebere gostitelj. Nameščen glas drugega jezika je zadnja rezerva, ko tudi gostitelj ne more brati, spletnega glasu pa igra sama nikoli ne izbere. Zadnja rezerva ne uporabi glasu, ki je pri istem besedilu že dvakrat odpovedal. Če seznam glasov v trenutku napake še ni naložen, govor izbere brskalnik, ker igra glasov takrat še ne pozna. Pri prehodni napaki, na primer zasedeni zvočni napravi, isto besedilo čez četrt sekunde ponovi z istim glasom. Če odpove tudi drugi poskus, prebere gostitelj. Izbrani glas, ki ni na voljo, ostane shranjen za naslednji zagon, vrstica pa pove, da ga ni. Izbiro in pot govora preverjata `pickVoice` in `speechRoute` v `i18n-test.mjs`.
- Dokler gostitelj ne sporoči, ali teče bralnik zaslona, gredo meniji gostitelju. Če bralnik ni dosegljiv in bi gostitelj bral z glasom Lado, drug jezik prebere glas Windows za ta jezik. Ob zagonu igra počaka največ 0,7 sekunde na poročilo gostitelja, seznam glasov in razporeditev tipkovnice.
- V meniju Govor lahko igralec izbere poljuben nameščen glas. Izbira se shrani v profil posebej za vsak jezik (`voiceNames`), zato glas, izbran za angleščino, ne bere slovenščine.
- Brez glasu za jezik igra to pove v meniju Govor in enkrat ob menjavi jezika ali glasu ter uporabi glas gostitelja kot rezervo.
- Ob vrnitvi v okno igra gostitelja vpraša, kateri bralnik zaslona teče, in znova prebere razporeditev tipkovnice. Ali gostitelj na to vedno odgovori, v živo še ni preverjeno.
- NVDA in JAWS bereta z glasom in jezikom, nastavljenim v bralniku. Igra jima pošlje besedilo v izbranem jeziku.
- Glas iz `speechSynthesis` ne gre skozi zvočni graf igre, zato ni prostorsko postavljen. Utišanje motorjev med govorom je ocenjeno po dolžini besedila.

## Postopek za nov jezik

1. Pripravi `node i18n-inventory.mjs --tsv <jezik>` in prevedi vse vrstice. Pri množini uporabi kategorije, ki jih za jezik vrne `new Intl.PluralRules('<jezik>').resolvedOptions().pluralCategories`.
2. Dodaj `src/lang/<jezik>.mjs` in vnos v `LANGUAGES` v `src/i18n.mjs` z oznako BCP 47 za izbiro glasu.
3. Dodaj `text.<jezik>` za vsako vozilo in prevode v `Launcher.cs`.
4. V `i18n-test.mjs` dodaj natančne primere za števila, decimalke, enote, množino in en celoten povzetek vožnje.
5. Poslušaj vse kategorije iz popisa z glasom Windows in z bralnikom ter zapiši rezultat v preglednico spodaj.

## Kontrolni seznam po jeziku

Za vsak jezik preveri:

- števila, decimalni znak in ločilo tisočic,
- sklone in množino po številu, tudi pri decimalnih številih,
- enote (metri, sekunde, km/h, odstotki, vrtljaji),
- hitrost govora pri privzeti nastavitvi 115 in razumljivost klicev sovoznika med vožnjo,
- samodejno izbiro glasu, ročno izbiro in rezervni glas, kadar glas ni nameščen,
- izgovarjavo imen prog, ovinkov, vozil in kratic (RX, WRX, STi, km/h),
- enak pomen prostorskih signalov: levo, desno, spredaj, zadaj, ob tebi, zdaj, še, poravnaj,
- popolnost menijev, navodil, sovoznika, tekmecev, servisa, napak, posodobitev in povzetkov,
- imena tipk na tipkovnici za ta jezik,
- branje z NVDA, JAWS in glasom Windows.

| Jezik | Oznaka | Katalog | Vozila | Zaganjalnik | Samodejni preizkusi | Glas Windows | NVDA | JAWS |
|---|---|---|---|---|---|---|---|---|
| slovenščina | sl-SI | da | izvor | da | da | Microsoft Lado prek gostitelja | ni preverjeno v 0.8.0 | ni preverjeno v 0.8.0 |
| angleščina | en-GB | da | da | da | da | Microsoft Hazel, preverjeno v Edge | ni preverjeno | ni preverjeno |
| nemščina | de-DE | ne | ne | ne | ne | — | — | — |
| italijanščina | it-IT | ne | ne | ne | ne | — | — | — |
| hrvaščina | hr-HR | ne | ne | ne | ne | — | — | — |
| srbščina | sr-Latn-RS | ne | ne | ne | ne | — | — | — |
| francoščina | fr-FR | ne | ne | ne | ne | — | — | — |
| španščina | es-ES | ne | ne | ne | ne | — | — | — |
| portugalščina | pt-PT | ne | ne | ne | ne | — | — | — |
| poljščina | pl-PL | ne | ne | ne | ne | — | — | — |
| češčina | cs-CZ | ne | ne | ne | ne | — | — | — |
| slovaščina | sk-SK | ne | ne | ne | ne | — | — | — |
| madžarščina | hu-HU | ne | ne | ne | ne | — | — | — |
| nizozemščina | nl-NL | ne | ne | ne | ne | — | — | — |
| romunščina | ro-RO | ne | ne | ne | ne | — | — | — |

Odprta vprašanja za naslednje pakete:

- Srbščina: odloči med latinico in cirilico ter preveri, kateri glas Windows je na voljo.
- Hrvaščina: slovenska in hrvaška tipkovnica imata enako razporeditev, zato prvi zagon na hrvaški tipkovnici zdaj izbere slovenščino. Ob dodajanju hrvaščine naj odloča jezik Windows.
- Portugalščina: izberi evropsko ali brazilsko različico za besedilo in glas.
- Francoščina in druge razporeditve AZERTY: opis v meniju Upravljanje pravi, da je tipka za prestavo dol fizično pod A. To velja za QWERTY in QWERTZ, pri AZERTY pa ne, zato besedilo `keys.detail` prilagodi.

## Dostopnost

- Sistemski govor: preverjen v Microsoft Edge s simuliranim gostiteljem. Angleški meniji in sovoznik uporabijo glas Hazel, slovenski gredo gostitelju.
- Tipkovnica: igra poimenuje tipko po razporeditvi tipkovnice, če jo WebView2 sporoči, tudi pri ločilih (na slovenski tipkovnici je na mestu vezaja opuščaj). Pri prvem zagonu slovenska tipkovnica izbere slovenščino.
- Kontrast: barve in profili se v 0.8.0 niso spremenili.
- NVDA in JAWS: v 0.8.0 nista preverjena v živo. Pred večjo izdajo preveri, da bralnik prebere angleški meni v angleščini in da F2 izklopi branje zaslona.

## Znane omejitve

- Rezultati iz različic pred 0.8.0 ostanejo slovenski.
- Novi zunanji zaganjalnik dobi igralec samo s celotnim ZIP-om. Samodejna posodobitev zamenja le mapo Game.
- Sporočilo gostitelja ob neuspelem zagonu je samo slovensko.
- Glas Windows za druge jezike ni prostorsko postavljen.
