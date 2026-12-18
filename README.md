# Hardloopschema-generator

Een webpagina die een persoonlijk hardloopschema maakt voor 5 km, 10 km, een halve of een hele marathon. Je uploadt je Strava-export (of vult je niveau zelf in), kiest je doel en je loopdagen, en krijgt een schema met intervallen, tempolopen en duurlopen, klaar voor je Apple Watch, Garmin of agenda.

Alles draait in de browser: er gaat geen data naar een server, en er is geen build-stap of backend nodig. De ingevulde gegevens en een ingelezen Strava-export worden alleen in de browser van die gebruiker onthouden (localStorage). Het schema wordt daar deterministisch uit berekend, dus na herladen staat hetzelfde schema er weer. Met "Begin opnieuw" wis je alles. Wil je je schema op een ander apparaat, gebruik dan de exports (CSV, .ics).

## Gebruik

1. Open `index.html` (lokaal, of via GitHub Pages, zie hieronder).
2. **Je niveau:** upload `activities.csv` uit je Strava-export, of vul een recente wedstrijdtijd, je kilometers per week en je langste run in.
   - Strava-export: strava.com → Instellingen → Mijn account → *Je account downloaden of verwijderen* → *Archief aanvragen*. Upload de zip direct (de pagina haalt er alleen `activities.csv` uit, zonder de rest te lezen) of alleen `activities.csv`. Op een iPhone: open strava.com in Safari en kies via aA "Desktopwebsite"; de zip uit de mail komt in Bestanden → Downloads (via Chrome: Downloads → Chrome).
   - **Tip:** dit kan helemaal op je telefoon: download het archief via de link in de mail en kies de zip direct in de generator, zonder uitpakken.
3. **Je doel:** kies een wedstrijd uit de lijst met Nederlandse wedstrijden in 2027 (vult afstand, datum en naam in en stelt een doeltijd voor op basis van je niveau), of vul het zelf in. Daarna je loopdagen (2 tot 6 per week). De lijst staat als `RACES` in `index.html` en is in december 2026 gecontroleerd.
4. Klik op **Maak mijn schema**.

## Schema delen

Met **Deel dit schema** maak je een link als `https://martijnplaat.github.io/workout-generator/#s1-m-9q0-20271031-…`. Er is geen database: de invoer (afstand, doeltijd, datums, loopdagen, niveau, naam van de wedstrijd) staat in de link zelf, en de pagina rekent daar hetzelfde schema uit. De Strava-historie gaat niet mee. Wie de link opent, ziet het schema zonder dat zijn eigen opgeslagen schema wordt overschreven; pas na een aanpassing of "Maak er mijn schema van" wordt het in zijn browser bewaard.

Het `s1`-voorvoegsel is de versie van het formaat. Verandert de rekenlogica later, dan kan een oude link een iets ander schema opleveren; houd daarom de exports (CSV, .ics) als vaste kopie.

## Navigatie

Een balk bovenaan (blijft staan bij scrollen) met **Niveau**, **Doel**, **Haalbaar** en **Schema**; het onderdeel waar je bent licht op. Op mobiel staan de trainingen als kaartjes.

## Exports

| Export | Voor |
| --- | --- |
| Titel + Watch-tekst per training (Kopieer-knoppen) | Titel (bijv. `W12 Di · 6×800 m`) als naam van de workout, de tekst (één stap per regel) als stappen, in Workout Writer, die de training via WorkoutKit naar de Workout-app op de Apple Watch stuurt |
| Garmin FIT-workouts (.zip) | Uitpakken en de `.fit`-bestanden (met dezelfde titel als naam) in `GARMIN/NewFiles` op je horloge zetten (USB). Ook te importeren in apps als Watchletic |
| Agenda (.ics) | Elke training als afspraak met de titel, de beschrijving en de Watch-tekst |
| CSV / Kopieer als tabel | Spreadsheet (Numbers, Excel, Google Sheets) |
| Print (A4) | Weekoverzicht op A4 (per week één regel, per dag een kolom, met tempozones en de wedstrijd gemarkeerd). Op GitHub Pages opent het printvenster; binnen Claude krijg je een .html-bestand dat bij openen het printvenster toont |

### Apple Watch: zo zet je een week klaar

1. Tik bij een training op **Titel** en plak die als naam in Workout Writer; tik op **Training** en plak de stappen.
2. Tik in Workout Writer bij de workout op de drie puntjes → **Voorbeeld voor Apple Watch** en stuur hem naar de juiste categorie (Buiten hardlopen).
3. Voeg per week de **laatste** training als eerste toe en de eerste als laatste. Dan staat de eerste training van de week bovenaan op je Watch.
4. Op de Watch kies je de training via de drie puntjes bij Buiten hardlopen.

## Hosten met GitHub Pages

Settings → Pages → *Deploy from a branch* → branch `main`, map `/ (root)`. De pagina staat dan op `https://martijnplaat.github.io/workout-generator/`. Daar werken alle downloadknoppen voor iedereen.

## Hoe het schema wordt opgebouwd

- **Niveau:** de beste run van de laatste 16 weken (≥ 3 km) wordt met de formule van Riegel (`t2 = t1 · (d2/d1)^1.06`) omgerekend naar een 5 km-tijd. Daaruit volgen de tempozones (rustig, marathon, halve marathon, drempel, interval, snelheid).
- **Fases:** basis → specifiek (ongeveer 35% van de weken, 4 tot 12 weken) → taper (3 weken marathon, 2 halve marathon, 1 week 5/10 km). Elke 4e week is een herstelweek.
- **Tempo's lopen op** van je huidige niveau naar je doelniveau; in de specifieke fase train je op wedstrijdtempo.
- **Volume:** de lange duurloop groeit van je huidige niveau naar 13 / 16 / 21 / 32 km (5 km / 10 km / halve / hele marathon).
- **Dagen:** de lange duurloop op de gekozen dag, de eerste vrije dag intervallen, een volgende dag een tempo- of drempeltraining, de rest rustige duurlopen.
- **Haalbaarheid:** de voorspelde tijd op basis van je huidige niveau wordt vergeleken met je doel en het aantal weken.

## Waarom geen directe koppeling met Strava, Garmin of Apple?

- **Strava:** de API-voorwaarden (sinds november 2024) verbieden het gebruik van API-data in AI-toepassingen en beperken wat apps mogen tonen. Daarom werkt deze generator met je eigen export en met vaste rekenregels.
- **Garmin:** de Training API (workouts naar een horloge pushen) is alleen voor goedgekeurde bedrijven. Daarom FIT-bestanden.
- **Apple:** trainingen met één tik naar de Workout-app sturen kan alleen met een eigen iOS-app (WorkoutKit). Tot die tijd gaat het via een app als Workout Writer.

## Code

- `index.html` — de hele app. De rekenlogica staat in `<script id="core">` (zonder DOM-afhankelijkheden): CSV-parser, analyse, schema-generator, FIT-encoder, zip-writer (store), ICS/CSV-export. Het tweede script is de UI.
- `tests/smoke.mjs` — rooktest van de logica: `node tests/smoke.mjs` (Node 18+, geen dependencies).

De FIT-workouts zijn gecontroleerd met een FIT-decoder (geldige CRC's, `workout` + `workout_step`, snelheidsdoelen in m/s). Test een workout op je eigen horloge voordat je er een heel schema op zet.
