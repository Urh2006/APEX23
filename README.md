# APEX 23

Dostopna dirkaška igra za Windows x64. Igro lahko voziš po zvoku, z grafičnimi pomagali ali s kombinacijo obojega. Začni s profilom za slepe, slabovidne ali videče. F1 odpre pomoč, F2 preklopi govor.

*English: the game speaks Slovenian, English, German, Italian, French and Spanish. See [Instructions.txt](Instructions.txt).*

**[Prenesi različico za Windows](https://github.com/Urh2006/APEX23/releases/latest)** in med prilogami izberi ZIP, ki se začne z APEX23-Windows. Razširi ga v prazno mapo s pravico pisanja. Zaženi **Apex23.exe** v glavni mapi. Potrebuješ .NET Framework 4.8 in Microsoft Edge WebView2 Runtime. Za sistemski govor v slovenščini priporočamo glas Microsoft Lado.

## Zvok v 0.12.0

Tekmece jasneje slišiš že za seboj. Med hitrim prehitevanjem se na strani avtomobila pridruži šum zraka. Med napovedjo o predrti gumi in med servisom lahko še vedno spremljaš, kdo pelje mimo. S **F9** odpri zvočne znake. Na mestih 9, 10 in 11 so prehitevanje po levi, po desni in avtomobilska troblja. Primer predvajaš z Enter.

Po startu s **K** na kratko potrobiš. Tipko lahko spremeniš v Nastavitvah pod Upravljanje. V dvoboju oba potrebujeta vsaj 0.12.0 za izmenjavo zvoka troblje. Računalniški vozniki občasno potrobijo, ko jim kdo zapre pot ali ko obtičijo za počasnejšim avtomobilom.

V meniju **Zvok in glasba** so Avtomobilske troblje neposredno pod Tekmeci. Začetna glasnost je 55 odstotkov. Zvoki menija imajo nove kratke klike za smeri ter različna znaka za potrditev in vrnitev. Glasnosti menija, motorjev in tribun ter obstoječe tipke in napredek se ohranijo.

## Dirke v 0.11.0

V **Hitri dirki** s puščicama levo in desno v četrti vrstici izberi od enega do pet tekmecev. Privzeto so trije. Pojdi eno vrstico niže in odpri **Startno vrsto**. Vsak tekmec vozi drug avtomobil, tudi tvojega v seznamu ni. Tipka **T** med vožnjo prebere imena, avtomobile, položaj, razdaljo in težave. Nika, Jan, Leo, Sara in Rok se različno odločajo pri zaviranju in prehitevanju. Ob napaki lahko zdrsnejo ali trčijo. S poškodbami so mogoče tudi predrte gume in servis. V Karieri proti enemu tekmecu napreduješ z zmago, sicer tudi z drugim mestom.

V **Nastavitvah** je število tekmecev v meniju **Pomoč pri vožnji** za Stopnjo. Pod **Zvok in glasba** je za Navijači ločena glasnost fanfar. Privzeta glasnost je 45 odstotkov. Fanfare se občasno oglasijo s strani tribune. Med napovedmi in opozorili se umaknejo.

**Mercedes-AMG GT R (2017)** je enajsti avto. V Garaži odpri Izbiro vozila. Enter na Mercedesu porabi 1000 točk kariere. Za dvoboj z njim oba uporabita vsaj 0.11.0. Profil se prenese v `apex23-04`. Zapis iz 0.10.0 ostane na voljo za povratek.

[Mercedes-Benz, tehnični podatki GT R](https://presse.mercedes-benz.at/news-mercedes-amg-gt-familie?id=53608&l=deutsch&menueid=0) so podlaga za mere, maso DIN, navor, moč, prestavna razmerja in zmogljivosti. Pri omejitvi na 7000 vrtljajev na minuto smo se oprli na [ameriško specifikacijo modelnega leta 2019](https://media.mbusa.com/news/2019-mercedes-amg-gt-r-coupe-specifications). Oprijem, zaviranje, zračni upor, zvočni posnetki in 3D-model so igralni približki.

## Garaža v 0.10.0

Med desetimi vozili je pet novih izvirnih modelov. Brin S dobiš brezplačno. V garaži lahko s točkami kariere kupiš še Kras T4 (300), Savo Touring (500), Orion GT (800) in Iskro R (1500). Enter na vozilu s ceno takoj potrdi nakup. F10 omogoča tudi naključno izbiro drugega vozila, ki ga že imaš.

Za dvoboj z novimi avtomobili oba igralca potrebujeta vsaj 0.10.0. Profil se prenese iz `apex23-02` ali `apex23-01` v `apex23-03`. Povratek na prejšnjo izdajo ohrani stari profil. Napredek po povratku se z novim profilom ne združi.

## Jeziki v 0.9.0

Igra je v slovenščini, angleščini, nemščini, italijanščini, francoščini in španščini, vključno s sovoznikom, tekmeci, servisom, povzetki in zunanjim zaganjalnikom. Jezik zamenjaš na vrstici Jezik / Language. Za jezik, ki ni slovenščina, igra samodejno izbere nameščen glas Windows tega jezika, v meniju Govor pa lahko izbereš drug nameščen glas. Popis vseh besedil in postopek za nove jezike sta v [JEZIKI.md](JEZIKI.md).

## Podatki vozil v 0.7.0

Prvotnih pet vozil ima trajne identifikatorje (`peugeot-208-wrx`, `boreal-rx-4`, `vihar-rs`, `ferrari-458-italia`, `subaru-impreza-wrx-sti-2005`) in enoten preverjen register v `src/vehicles.mjs` za fiziko, mere, kamero, 3D-gradnik, zvočne sloje in tehnične podatke. V različicah 0.7–0.9 se je profil iz 0.4–0.6 (`apex23-01`) prenesel v zapis (`apex23-02`), pri čemer se ohranijo lastništvo, barve, zgodovina, točke in tipke, stari zapis pa ostane zamrznjen za ročni povratek na prejšnjo različico. Vsako vozilo ima svojo barvo. Dvoboj s prvotnimi vozili zahteva različico 0.7.0 ali novejšo pri obeh igralcih, pri čemer se uskladita trajni identifikator in barva tekmeca.

## Zvok vozil v 0.6.0

V garaži pri delujočem motorju izberi Poslušaj in s puščicama primerjaj kabino, motor in izpuh. V dirki se zvok odziva na vrtljaje, plin in prestavljanje. Med napovedjo sovoznika se začasno stišajo motor, tekmeci in vreme. Vsi posnetki so iz obstoječega paketa.

## Posodobitve

**Z različic 0.4 in 0.5.0 ročno prenesi celoten paket 0.5.1 ali novejši.** Preizkusna 0.5.0 ima napako pri povezovanju z GitHubom.

Od 0.5.1 naprej zunanji zaganjalnik ob zagonu prek HTTPS preveri zadnjo stabilno izdajo v Urh2006/APEX23. Pred prenosom vpraša za dovoljenje. Možnost Ne obdrži trenutno igro. Za zagon brez preverjanja uporabi `Apex23.exe --offline`. Brez povezave ostane igra na voljo.

Po potrditvi preveri velikost in SHA-256 paketa, ki ju sporoči GitHub, ter seznam datotek in različico v ZIP-u. Zaupanje temelji na dostopu do objavljanja izdaj v tem repozitoriju. Ločenega podpisa izdajatelja ni. Posodablja se mapa Game. Če je potreben nov zunanji zaganjalnik, prenesi celoten ZIP. Stara izdaja 0.4 še nima tega zaganjalnika.

Prejšnja igra ostane v Previous. Za ročni povratek zapri igro in zaženi Previous/Apex23.exe. Ne urejaj vsebine Game ali Previous. Posodobitev ob spremenjenih datotekah obstane, da ne izgubiš svojih sprememb. Pred ročnim prenosom jih shrani posebej. Profili in rezultati uporabljajo obstoječi lokalni pomnilnik igre.

## Razvoj

Repozitorij vsebuje vseh 76 datotek izvirne distribucije pod oznako v0.4. Izvorna koda igre je v src. Priloženi gostitelj WebView2 in knjižnice so prevedeni. V prvotnem paketu izvorne kode gostitelja ni bilo. Za neposredno preizkušanje kode zaženi Apex23.exe v korenu repozitorija. Ta zažene igro brez posodabljanja razvojne mape.

Za gradnjo v Windows PowerShell potrebuješ prevajalnik C# iz .NET Framework 4.8, Git in Python 3.10 ali novejši. Za preizkuse uporabi še Node.js 22 ali novejši.

- `./build.ps1 -Test` preveri zaganjalnik, register vozil, migracijo profilov, dvoboj, zvočne sloje in simulira kroge brez tekmecev.
- `node i18n-test.mjs` preveri vse jezikovne kataloge, uporabo vseh ključev, množino, decimalna števila, proge, tekmece, podatke vozil in povzetke vožnje v vseh jezikih. `node i18n-inventory.mjs` izpiše popis besedil.
- `node vehicles-test.mjs` preveri trajne identifikatorje, preverjanje registra, migracijo profilov iz 0.4–0.6, lastništvo, ločene barve, zgodovino, povratek iz servisa, menjavo zvočne zanke in dvoboj med usklajenima odjemalcema.
- `./build.ps1 -Test -Archive` preizkusi omrežno povezavo s prenosom starega paketa 0.5.0 brez namestitve.
- `node rivals-test.mjs` preveri izbiro vozil in zvokov, napredovanje, prenos profila iz 0.10.0, zmogljivosti Mercedesa, trk, servis in govorna opozorila.
- `node mix-test.mjs --recordings` z nameščenim FFmpeg preveri 20 motornih zank in tri vremenske posnetke ter oceni spremembo ravni motorjev in vremena med govorom. Ocena uporablja ciljne glasnosti pred filtri, prostorsko obdelavo in kompresijo. Razumljivost govora preveri še s slušalkami v dežju s petimi tekmeci.
- `node loop-test.mjs --recordings` z nameščenim FFmpeg preveri stike zank motorja Subaru in spremembo povprečne ravni zvoka.
- `./build.ps1` pripravi prenosni ZIP iz sledene vsebine in novega zaganjalnika v Launcher.cs. Pred izdajo uskladi VERSION, meni O igri, nogo in navodila. Nove datoteke najprej dodaj v Git.
- Objavi stabilno oznako oblike v0.12.0 s priponko APEX23-Windows-0.12.0.zip. Pri naslednjih izdajah zamenjaj obe številki. ZIP dodaj pred objavo osnutka.
- `./build.ps1 -Test -Live` po objavi dodatno preveri prenos z GitHuba in kontrolno vsoto.

[Navodila](Navodila.txt) · [Instructions](Instructions.txt) · [Jeziki](JEZIKI.md) · [Avtorji in licence posnetkov](Posnetki.txt) · [Razvojni načrt](ROADMAP.md) · [Preglednica funkcij](FEATURES.md)

Knjižnice Three.js, NVDA Controller Client in WebView2 imajo priložene licence. Imena vozil in dirkališč so reference. Igra ni uradni izdelek njihovih proizvajalcev ali upravljavcev.
