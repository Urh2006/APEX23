# Razvoj APEX 23

Izhodišče je izvirna 0.4 s petimi vozili, tremi progami, slovenskim govorom, zvočnim vodenjem in 3D-prikazom. Spodaj so delovne enote. Pri večjih sklopih ima vsak paket svojo izdajo ali preizkusno gradnjo, merila in pregled Council. Števila so cilji razvoja.

## Odločitev o jeziku

Ohranimo JavaScript, Three.js, Web Audio in WebView2. Simulacijo lahko že zdaj poganjamo brez grafike v Node.js. Popoln prepis bi hkrati ogrozil odzivnost usmerjanja, delovanje bralnikov, mrežno združljivost in stare profile. C# uporabljamo za posodobitve sistema Windows. Pred večjo spremembo gostitelja pridobimo njegov izvorni projekt ali posebej izdelamo in preizkusimo nadomestilo.

Najprej uvedimo preverjanje tipov z JSDoc in TypeScriptom za definicije vozil, sporočila dvoboja ter zvočne dogodke. Na enakem računalniku izmerimo čas izrisa pri 60 Hz, zamik med ukazom in zvokom, izpade zvoka in porabo pomnilnika s polnim štartnim poljem. Če profiliranje pokaže težavo v fiziki, primerjajmo izbrani izračun z izvedbo v WebAssembly. Pri 3D-ozkem grlu najprej izmerimo vpliv podrobnosti modelov, števila klicev risanja in tekstur. Prehod na drug pogon zahteva primerjalni prototip z delujočim govorom in vsaj enim celotnim krogom.

## Enote in merila

1. **0.5.0 za Windows.** Samodejno preverjanje, potrditev prenosa, preverjanje datotek, zagon brez povezave, varna povrnitev ob napaki in ponovljiva gradnja. Preveri objavljen ZIP.
2. **Zvok in meritve.** Izmeri zanke motorja ob prehodu skozi ničlo, višino tona glede na vrtljaje, šum, glasnost in vrhove. Primerjaj prosti tek, držanje plina, pospeševanje, spuščanje plina in prestavljanje. Uskladi tone pod obremenitvijo in brez nje ter perspektive kabine, zunanjosti in tekmecev. Preveri razumljivost sovoznika v dežju s polnim poljem. Ohrani dokazila za javno deljenje vsakega sredstva.
3. **Podatki vozil.** Uvedi trajne identifikatorje z migracijo starih številk, register lastnosti, modelov in zvočnih slojev ter preverjanje podatkov. Odpravi vezi na številke avtov v garaži, zvoku, kameri, fiziki in dvoboju. Preveri obstoječih pet vozil, lastništvo, barve, rezultate in dvoboj med usklajenima odjemalcema.
4. **Jeziki in dostopnost.** Popiši vse izgovorjene in prikazane dogodke. Začni s slovenščino in angleščino. Nato dodaj nemščino, italijanščino, hrvaščino, srbščino, francoščino, španščino, portugalščino, poljščino, češčino, slovaščino, madžarščino, nizozemščino in romunščino. Za vsak jezik preveri števila, sklone, enote, hitrost govora, izbiro glasu, izgovarjavo in rezervni glas. Zahtevaj popoln nabor menijev, navodil, sovoznika, tekmecev, servisov, napak, posodobitev in povzetkov ter enake pomene prostorskih signalov. Preveri NVDA, JAWS, sistemski govor, tipkovnico in kontrast.
5. **Garaža do 100 vozil.** Prvi paket dvigne število na 10, nato devet paketov po deset. V obstoječi peterici posebej preveri tri sorodne modele. Vozilo šteje po pregledu lastne 3D-karoserije, kabine, koles, luči, poškodb, mer, materialov, več stopenj podrobnosti, zvoka in vozne dinamike. Prebarvanje ne poveča števila. Nalagaj samo potrebne modele. Preveri cikel garaža–dirka–garaža, spomin, vse kamere in vse proge.
6. **Učenje vožnje.** Umerjanje govora in odziva, predogled signalov, položaj na cesti, napoved in izhod iz ovinka, zaviranje, prehitevanje, navigacija do boksov, vožnja z eno tipko, ponovitev odseka in pomoč po trku. Vsako pomagalo naj se nastavi posebej. Celotno šolo mora biti mogoče opraviti brez slike.
7. **Fizika in strategija.** Pnevmatike, temperatura, obraba, gorivo in poraba, nastavitve podvozja, diferencial, menjalnik, poškodbe, boksi, oprijem v dežju in spremembe svetlobe. Preveri napoved dosega, vpliv izbire gum in varen povratek iz boksov.
8. **Tekmovanja.** Razširi kariero, nakup in predelave, trening, kvalifikacije, razrede, postavitev na startu, prosto dirko, časovne preizkuse, duhove, ponovitve in telemetrijo. Dodaj prilagodljivo umetno inteligenco, zastave, pravila, kazni in oceno čiste vožnje. Simuliraj zaključek sezone in obnovitev napredka.
9. **Spletna igra.** Razširi dvoboj z lokalnim odkrivanjem, namenskim strežnikom, sobami, zasebnimi dirkami, čakanjem, zakasnitvijo, ponovnim povezovanjem ter izbirnim besedilnim in glasovnim klepetom. Ločeno preveri soglasje za mikrofon, utišanje, posredovanje zvoka, tekmovalne lestvice in ponovitve ob izgubi paketov.
10. **Ustvarjanje in skupnost.** Lastne proge in vozila v podatkovnih paketih, zvočni predogled, nastavljanje radia, deljenje nastavitev ter varno preverjanje vsebin brez zaganjanja zunanje kode. Preveri izvoz in ponovni uvoz ter zavrnitev okvarjenega paketa.

## Sledenje funkcijam

Zunanji zaganjalnik in igra sta od 0.9.0 v šestih jezikih, igra pa za jezike brez glasu gostitelja izbere glas Windows sama (glej [JEZIKI.md](JEZIKI.md)). Pred dodajanjem novih jezikov preveri razpoložljivost glasov Windows zanje. Pri rasti garaže pred mejo 512 MiB za ZIP loči pakete vozil od osnovne igre, dodaj preverjanje njihove celovitosti in prenos le potrebnih sprememb.

Pred vsako tematsko enoto dopolni preglednico funkcij po posameznih uporabniških opravilih iz [vodiča Top Speed](https://github.com/diamondStar35/top_speed/blob/main/docs/en/game-guide.md), [opisa Forza Motorsport](https://forza.net/motorsport) in [vodiča po dostopnosti](https://support.forza.net/hc/en-us/articles/46524064744851-Forza-Motorsport-Accessibility-Support). Za vsako zabeleži stanje v APEX 23, lastno izvedbo, razlike in preizkus. Pregled po sklopih še ne potrjuje popolne pokritosti. Mehanike prilagodi APEX 23 z lastno kodo, zvoki, modeli, besedilom in uporabniškim vmesnikom.

Po vsaki enoti izvedi primerne avtomatizirane in ročne preizkuse ter Council z neodvisnimi pregledi GPT, Claude in Gemini. Zabeleži manjkajoče preglede in nepreizkušene naprave. Odpravi potrjene napake, ponovi prizadete preizkuse in šele nato zaključi enoto.
