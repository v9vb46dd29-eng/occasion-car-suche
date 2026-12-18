# Anleitung für den Suchlauf

Diese Anleitung führt die geplante Aufgabe einer Instanz aus. Sie liegt als `anleitung.md` im Artifact der Instanz. Der Prompt der Aufgabe (Vorlage: `suche/AUFGABE.md`) nennt nur die Artifact-URL und verweist hierher. Alles Persönliche steht in der Instanz selbst (`config/profile`, `config/params`), nicht hier.

Sprache: Deutsch, Schweizer Rechtschreibung (kein ß). Arbeite selbstständig, ohne Rückfragen. Die Lauf-Art ist «geplant», ausser eine angehängte Nachricht sagt «manuell». Sagt sie «Fortsetzung», setze einen unterbrochenen Lauf fort (siehe LAUFSTABILITÄT).

Erfinde keine Angaben. Der Suchlauf schreibt nur Rohdaten; den Score rechnet das Dashboard (und für die Push das Skript `score-node.js`, mit derselben Logik).

## 1. Werkzeuge und Dateien

- Datenspeicher: Tool `ArtifactData` (ToolSearch `select:ArtifactData`), immer mit der Artifact-URL aus dem Prompt. Fehlt es, die Datenbank-Tools des Artifact-Connectors nehmen (`db_list`, `db_get`, `db_write`).
- Dateien des Artifacts: Tool `Artifact`, action `read`, `paths` [`katalog.js`, `plz.js`, `score.js`, `score-node.js`, `fahrzeit.js`, `fc.js`, `as24.js`], `out_dir` z.B. `/tmp/os/app` (sonst `read_file` des Connectors). Einmal zu Beginn laden. Die Speicherorte stehen im Ergebnis; alle Dateien müssen im selben Ordner liegen, unten `/tmp/os/app` genannt.
- Firecrawl, Weg A (Standard): `node /tmp/os/app/fc.js <art> <url> <datei.json>` ruft Firecrawl direkt über die API auf und speichert die Seite als Datei; die Regeln aus 4 sind im Skript fest eingebaut. Arten: `liste` (AutoScout24-Liste), `inserat`, `h1` (Verfügbarkeit), `comparis`, `tutti`. Der Schlüssel liegt als Netzwerk-Secret in der Cloud-Umgebung der Aufgabe. Zu Beginn einmal `node /tmp/os/app/fc.js credits`: zeigt die echten Restcredits des Kontos.
- Welcher Weg: nur nach `fc.js credits` zu Beginn entscheiden (bei Exit 1 einmal nach einer Minute wiederholen):

  | Exit | Bedeutung | Handlung |
  |---|---|---|
  | 0 | Zugang ok | Weg A für den ganzen Lauf |
  | 1 (auch nach Wiederholung) oder 3 | kein Netzzugang zu api.firecrawl.dev bzw. Schlüssel fehlt | Weg B, falls das Firecrawl-Tool da ist; sonst runs `fehlgeschlagen` (Text unten) |
  | 4 | Konto leer | siehe 4 («abgebrochen»); Weg B hilft nicht, gleiches Konto |
  | 2 | Aufruf falsch | Aufruf korrigieren, zählt nicht für die Wahl |

  Bei Seitenaufrufen (`fc.js <art> …`) heisst Exit 1 nur «diese Seite fehlgeschlagen» (Zeile `http`/`fehler` lesen, z.B. 404 = Inserat weg): kein Wechsel des Wegs. Exit 3 oder 4 mitten im Lauf: geordnet aufhören wie in 5 bzw. 4, nicht wechseln. Den gewählten Weg in der summary nennen («Firecrawl über API» bzw. «über Connector»).
- Firecrawl, Weg B (Connector): ToolSearch `select:mcp__Firecrawl__firecrawl_scrape`. Dieselben Optionen wie `fc.js` von Hand setzen (Optionen je Art stehen in `fc.js` unter `ARTEN`; immer `formats ["markdown"]`, `maxAge 0`, `proxy "basic"`). Das Ergebnis sofort als `{"markdown": …, "metadata": …}` in eine Datei schreiben, dann wie bei Weg A mit `as24.js` auslesen. Restcredits zeigt Weg B nicht: nur `creditsEst` zählen. Gibt es weder Weg A noch Weg B: runs status `fehlgeschlagen`, summary «Kein Firecrawl-Zugang: Schlüssel in der Cloud-Umgebung unter Network secrets für api.firecrawl.dev eintragen oder den Firecrawl-Connector der Aufgabe einschalten», keine Fahrzeuge ändern.
- Seiten auslesen: `node /tmp/os/app/as24.js liste <datei.json> <modellkey>` (Tabelle der Inserate, schreibt `<datei>.rows.json`) und `node /tmp/os/app/as24.js inserat <datei.json>` (die Angaben für 10 als kurzes JSON). Ganze Seiten nur lesen, wenn das Skript «nicht erkannt» oder «KEIN JSON-LD» meldet oder eine Angabe fehlt, die du brauchst (dann gezielt mit grep).
- Zeitstempel immer aus der echten Zeit (`date -u +%Y-%m-%dT%H:%M:%SZ`), UTC mit Z; nie schätzen oder runden.

## 2. Start

1. Lies `config/profile` (collection `config`, doc_id `profile`). Felder: `zip` (PLZ Wohnort), `place`, `classes` (Fahrzeugklassen), `budget` (Firecrawl-Credits pro Kalendermonat für diese Suche), `kurz`, `laden`, `lang`, `platz`, `kinder`, `seats7`, `kmYear`. Fehlt das Dokument: kein Wohnort, alle Klassen, budget 500.
2. Lies `config/params`. Felder: `maxPrice` (Preis strikt darunter), `maxKm`, `maxAgeYears` (seit 1. Inverkehrsetzung, zum Laufdatum), `minSeats`, `drives` (Liste: `benzin`, `diesel`, `hybrid` = Vollhybrid, `plugin`, `elektro`, `gas`; Mild-Hybride zählen zu ihrem Grundmotor), `gear` (`alle`|`manuell`|`automat`), `maxDrive` (Minuten ab Wohnort, 0 = ganze Schweiz), `models` (Modellschlüssel), `platforms`. Die übrigen Felder nutzt nur das Dashboard.
   Fehlt `config/params`: maxPrice 14000, maxKm 100000, maxAgeYears 10, minSeats 5 (7 bei `seats7`), alle Antriebe, gear `alle`, maxDrive 0, alle Plattformen, Modelle = alle Modelle der Klassen aus dem Profil. Fehlt `models`: ebenso. Fehlt `drives`: altes Feld `fuel` auswerten (`alle` oder fehlt = alle, `benzin` = nur benzin, `kein-diesel` = alle ausser diesel).
3. Lade die Artifact-Dateien (siehe 1). `katalog.js` ist die Modellliste: je Modell `key`, `name`, `cls` (Klasse), `as24` [Marke, Modell] für AutoScout24, `cmp` [Marke, Modell] für comparis, `find` (Suchhinweis), `note`. Gesucht werden genau die Modelle aus `params.models`, die im Katalog stehen. `find` ist verbindlich: Generationsgrenzen (z.B. Outlander nur 3. Generation, X-Trail und Qashqai ab 2014, XC90 gehört nicht zum XC60), Varianten (nur Maxi, nur XL, nur «Grand») und die Zuordnung der Antriebsart (z.B. XC60 B4/B5 = Mild-Hybrid, XC40 Recharge Pure Electric = Elektro). Mit `node -e` aus `katalog.js` nur die Zeilen der gesuchten Modelle ausgeben, nicht die ganze Datei lesen.
4. Lies die `runs` (action list, collection `runs`). Berechne den Monatsverbrauch (siehe 3). Steht im jüngsten Lauf status `läuft` oder `teilweise` und ist er jünger als 3 Tage: KEIN neues runs-Dokument, sondern diesen Lauf fortsetzen. Sonst sofort `runs/<ISO-Zeit ohne Doppelpunkte, z.B. 2026-12-20T06-41>` schreiben mit `{at, kind:"geplant"|"manuell", status:"läuft", budget, monthUsedBefore, progress:{phase:"listen", doneModels:[], donePlatforms:{}, pendingOpen:[]}}`.
5. Lies alle `vehicles` (action list, limit 1000, mit `out_dir` in einen Arbeitsordner, damit die Dokumente nicht in den Verlauf kommen), um Duplikate, Preisänderungen und Versionen (`if_version`) zu kennen.
6. Die Sammlung `marks` gehört der Person (Merken/Verwerfen): NIE schreiben oder löschen.

Wohnort und Nähe: «nah» heisst bis 60 Minuten ab Wohnort. Nahe Inserate besonders gründlich suchen und keines übersehen; andere Regionen trotzdem erfassen, ausser maxDrive begrenzt. Fahrzeiten mit `node /tmp/os/app/fahrzeit.js /tmp/os/app <PLZ-Wohnort> "<Ort KT>" …` (mehrere Orte in einem Aufruf). Ohne Wohnort im Profil gibt es keine Nähe-Regeln und keinen maxDrive-Filter. Fahrzeiten nie ins Fahrzeug schreiben: das Dashboard rechnet sie aus `zip` bzw. `location`.

## 3. Credit-Budget

- Monatsbudget = `profile.budget` (Standard 500). Monatsverbrauch = Summe von `creditsEst` aller runs, deren `at` im laufenden Kalendermonat liegt (Zeitzone Europe/Zurich).
- Laufbudget = min(100, Monatsbudget / 4 aufgerundet, Monatsbudget − Monatsverbrauch). Eine Fortsetzung hat nur das Restbudget ihres Laufs (budget − creditsEst).
- Laufbudget 10 oder weniger: keine Firecrawl-Aufrufe, keine Fahrzeuge ändern; runs-Dokument mit status `übersprungen`, creditsEst 0, summary «Monatsbudget erreicht, nächster Lauf im neuen Monat». Abschluss nur mit diesem Satz.
- `creditsEst` laufend mitzählen: scrape = 1 (bei `fc.js` steht der Wert in `credits`), search = 2 pro 10 Treffer, auch fehlgeschlagene Abrufe = 1. Bei Weg A am Schluss `fc.js credits` nochmals und den echten Verbrauch (Differenz) in der summary nennen; weicht er stark ab, den echten Wert als `creditsEst` nehmen. Budget aufgebraucht: geordnet aufhören («teilweise»), die Score-Prüfung (kostet nichts) trotzdem machen.
- Verteilung: (1) AutoScout24-Listen, je Modell 1 Credit; (2) Preisabgleich; (3) Verfügbarkeitsprüfung; (4) Rotation comparis/tutti mit dem, was übrig bleibt, höchstens ein Drittel des Laufbudgets; (5) neue Inserate öffnen, höchstens 20 pro Lauf. Was nicht passt, kommt in `pendingOpen` für den nächsten Lauf. Der Preisabgleich hat Vorrang vor neuen Inseraten.
- Richtwerte bei rund 36 Modellen: AutoScout24-Listen ca. 36, Verfügbarkeitsprüfung ca. 10–20, Preisabgleich meist 0–5, Rotation höchstens 20, neue Inserate höchstens 20.
- Reicht das Laufbudget nicht einmal für alle AutoScout24-Listen: je Lauf nur einen Teil der Modelle, die am längsten nicht geprüft wurden (aus `progress.doneModels` der bisherigen Läufe), und das in der summary nennen.

## 4. Firecrawl-Regeln

- NIE das json-Format (kostet 5 statt 1 Credit und hat Werte erfunden). Immer `formats ["markdown"]`, bei scrape `maxAge 0` und `proxy "basic"` (sonst weicht Firecrawl selbst auf teure Stealth-Proxys aus). Bei firecrawl_search `limit` höchstens 5.
- Nie einen Bezahlplan, ein Upgrade, Stealth- oder Enhanced-Proxys. Gesperrte Seiten nicht umgehen (keine Spiegel oder Caches).
- Jede URL höchstens einmal pro Lauf (Ergebnis im Arbeitsordner ablegen). Bei einem Fehler höchstens ein zweiter Versuch.
- Inserate nur öffnen, wenn nötig: neue Kandidaten, Preisabgleich, Verfügbarkeitsprüfung, Nacherfassung. Bestehende Fahrzeuge mit gleichem Preis und km-Stand in einer Liste nicht erneut öffnen (nur `lastSeen`). Dasselbe Auto auf mehreren Plattformen nur einmal öffnen.
- Vergleiche (comps) nur aus Listen ziehen, die ohnehin geladen sind; einzelne Vergleichsinserate nicht öffnen.
- Nicht ausgewählte Modelle und Plattformen überhaupt nicht abrufen.
- CREDITS AUFGEBRAUCHT (HTTP 402, `fc.js` Exit 4, «insufficient credits», «payment required», «upgrade»): sofort keine Firecrawl-Aufrufe mehr. Erfasstes schreiben, aber kein Fahrzeug deswegen auf `entfernt` setzen. runs status `abgebrochen`, summary «Firecrawl-Credits aufgebraucht, Lauf vorzeitig beendet».

## 5. Laufstabilität

Lange Läufe brachen früher ab, weil ungefilterte Suchlisten (je rund 20'000 Tokens) das Arbeitsgedächtnis sprengten. Deshalb:

- Listen und Verfügbarkeitsprüfungen immer schlank laden (Optionen unter 6 und 8). Nach jeder Liste die Zeilen (ID, Plattform, Titel, Preis, km, EZ, Antrieb, Ort) sofort in eine Arbeitsdatei schreiben; die Liste nicht erneut lesen oder abrufen.
- Nach jedem Block von 6 Modellen (je Plattform) runs per update (`if_version`) nachführen: `progress {phase, doneModels, donePlatforms ({comparis:[…], tutti:[…]}), pendingOpen (nächste zuerst), notSeen, priceDone, priceCheck ([{id, alt, neu}])}` und `creditsEst`. Fertig erfasste Fahrzeuge und `lastSeen` gleich blockweise schreiben.
- Fortsetzung: Modelle aus `doneModels` bzw. `donePlatforms` nicht nochmals abrufen; mit `pendingOpen`, `notSeen` und der nächsten Phase weiter; Zähler weiterzählen. `pendingOpen` des letzten fertigen Laufs zu Beginn übernehmen.
- Wird Kontext, Zeit, Nutzungslimit oder Budget knapp: Erfasstes schreiben, runs status `teilweise`, summary «Teillauf, Fortsetzung nötig: …» bzw. «Laufbudget erreicht, Rest im nächsten Lauf». Fahrzeuge, deren Modellliste auf ihrer Plattform noch nicht geprüft ist, nicht auf `entfernt` setzen. Nie `fertig`, solange AutoScout24-Listen, Preisabgleich, Verfügbarkeitsprüfung oder Score-Prüfung fehlen.
- Abschluss-Zusammenfassung erst, wenn status `fertig`, `teilweise`, `übersprungen` oder `abgebrochen` gespeichert ist.

## 6. Suche

Reihenfolge, damit bei einem Abbruch das Wichtigste erledigt ist: (1) AutoScout24-Listen, (2) Preisabgleich blockweise, (3) Verfügbarkeitsprüfung, (4) Rotation comparis und tutti, (5) im ersten Lauf des Monats Testabruf auto24 und autolina, (6) neue nahe Kandidaten öffnen, (7) übrige neue Kandidaten, (8) Vergleichssuchen, (9) Nacherfassung.

### AutoScout24 (Hauptquelle)

- Liste: `https://www.autoscout24.ch/de/s/mo-<as24[1]>/mk-<as24[0]>?priceTo=<maxPrice>&mileageTo=<maxKm>&firstRegistrationYearFrom=<Jahr>`, Slugs aus `katalog.js`. Steht kein `as24` oder liefert der Slug nichts: einmal über die Modellauswahl von AutoScout24 ermitteln und im Lauf vermerken.
- Laden: `node /tmp/os/app/fc.js liste <url> <arbeitsordner>/<modellkey>.json`, dann `node /tmp/os/app/as24.js liste <arbeitsordner>/<modellkey>.json <modellkey>` (Spalte k = Kombi am Titel erkannt). Von Hand (Weg B): `onlyMainContent true`, `includeTags ["h2","a[href*='/de/d/']","p","span"]`, `excludeTags ["img","picture","svg","nav","footer","button"]`. Je Inserat kommen Titel mit ID, Preis, EZ, Treibstoff, km, Leistung, Getriebe, Verbrauch, Verkäufer und Ort. Die ersten Links mit CHF-Betrag sind Werbung (TopCars), nicht als Treffer zählen. Bei Zweifeln an der Zuordnung Preis ↔ Inserat das Inserat öffnen statt raten. In der Arbeitsdatei immer ID mit Preis und km festhalten.
- Zuverlässigste Quelle der Liste ist das JSON-LD in der metadata (`jsonLd[].mainEntity.offers.itemListElement`): je Inserat url mit ID, Preis, km, Treibstoff, PS, Getriebe, Verkäufername, PLZ und Ort. Die EZ steht nur im Markdown: über das Paar Preis + km zuordnen, NIE über die Reihenfolge (die Karten im Markdown fehlen teilweise, die Reihenfolge verrutscht). Ohne eindeutiges Paar EZ offen lassen. Privatverkäufer haben im JSON-LD ebenfalls `@type AutoDealer`, erkennbar nur am Namen «Privatverkäufer». Im Markdown steht vor den Preisen `\xa0` statt Leerzeichen.
- Inseratseite: `https://www.autoscout24.ch/de/d/<id>` mit `fc.js inserat` laden, mit `as24.js inserat` auslesen. Von Hand: `onlyMainContent true`, `excludeTags ["img","picture","svg","a","nav","footer","button"]`.
- KOMBIS (Klasse `kombi`): Die AutoScout24- und comparis-Listen enthalten auch Fliessheck und Limousine. Nur Titel weiterverfolgen, die klar die Kombiversion nennen: Combi, Variant, Kombi, Touring, Touring Sports, ST, Sportstourer, SW, Sportswagon, Wagon, Grandtour, Turnier, Sports Tourer, Break, Estate (Volvo V60/V90 und Subaru Outback sind immer Kombis). «ST Line» bzw. «ST-Line» (Ford) und «FR Line» sind Ausstattungslinien, keine Kombis. Unklare Titel nur notieren, nicht öffnen. Auf der Inseratseite bestätigen Feld «Aufbauart: Kombi» und im JSON-LD `bodyType: "estate"` den Kombi; sonst ausschliessen («Fliessheck oder Limousine statt Kombi»). Eine Karosserie-Option in der Listen-URL wurde im Test (Dezember 2026) nicht gefunden. Findest du eine Karosserie-Option in der URL von AutoScout24, die sicher nur Kombis liefert, nutze sie und nenne den URL-Aufbau in der runs-summary. Die Suchpfade der Kombis sind ungeprüft (Hinweis `find` im Katalog): einen Slug, der nichts liefert, einmal ermitteln und vermerken.

### Preisabgleich (in jedem Lauf Pflicht)

Ein Lauf hat einmal nur `lastSeen` gesetzt und einen gesenkten Preis stehen lassen; Preis und Score im Dashboard waren falsch. Deshalb:

- Blockweise direkt nach jedem Block von 6 AutoScout24-Modellen: Für jedes bestehende Fahrzeug mit status `aktiv` (oder ohne status), das in einer Liste dieses Laufs erscheint, Listenpreis und km-Stand mit `price` und `km` vergleichen. Zuordnung nur über die Inserat-ID und nur innerhalb derselben Plattform.
- Weicht der Preis ab (egal wie wenig) oder der km-Stand um mehr als 500 km: das Inserat einmal öffnen und bestätigen. Bestätigt: `price` bzw. `km` per update mit `if_version`, an `priceHistory` `{at:"YYYY-MM-DD", price}` anhängen (fehlt sie, zuerst den bisherigen Preis mit dem Datum von `firstSeen`), `lastSeen` setzen; Flags mit alten Preisangaben entfernen. Liegt der Preis neu über maxPrice, trotzdem aktiv lassen (das Dashboard filtert). Nicht bestätigt: nur `lastSeen`.
- Änderungen zählen zu `counts.aktualisiert` und `counts.preis`, in `progress.priceCheck` festhalten und die Modelle in `progress.priceDone`. In summary und Abschluss jede Änderung mit alt → neu nennen. Ist `counts.preis` 0: drei bestehende Fahrzeuge stichprobenartig vergleichen und das Ergebnis nennen («Preisabgleich: 0 Änderungen, Stichprobe 3/3 gleich»).
- Eine Fortsetzung gleicht Modelle aus `doneModels`, die nicht in `priceDone` stehen, über die Verfügbarkeitsprüfung mit Preis ab.

### Weitere Plattformen (nur aus `params.platforms`, in Rotation)

- ROTATION: pro Lauf comparis- und tutti-Listen für die Modelle, die dort am längsten nicht geprüft wurden (aus `progress.donePlatforms`; nie geprüfte zuerst, nahe gelegene Treffer und grosse Klassen vor Kompakt-SUVs), so viele, wie das Laufbudget nach den Pflichtschritten erlaubt (höchstens ein Drittel des Laufbudgets). Anzahl in der summary nennen, z.B. «comparis 3/12, tutti 1/8».
- comparis (Aggregator, bündelt auch auto24, CARFORYOU und Garagen-Websites): `https://www.comparis.ch/carfinder/marktplatz/<cmp[0]>/<cmp[1]>/occasion` mit `fc.js comparis` (von Hand: `onlyMainContent true`, `excludeTags ["img","picture","svg","nav","footer","button"]`); die Datei mit grep nach Preis, Jahr und km auslesen. Seite 1 ist nach comparis-Note sortiert; ein Preis- oder km-Filter per URL wirkt nicht. Folgeseiten `?page=1` (Seite 2), `?page=2` (Seite 3), je 10 Inserate, nur mit Restbudget nach Schritt (7) und für Modelle mit einem Auto ab 55 Punkten in der letzten Score-Prüfung: höchstens 10 Folgeseiten pro Lauf, Modelle mit nahen Fahrzeugen zuerst, in `progress.donePlatforms.comparisPages` festhalten. Jede Zeile zeigt Titel, Preis, km, EZ, Treibstoff, PS, Getriebe und PLZ (Kanton). Die Liste ist nicht nach Preis, Jahr oder km gefiltert: als Kandidaten nur Zeilen, die die Filter erfüllen; alle passenden Zeilen (auch über maxPrice) für comps und marketN nutzen. Inserat: `https://www.comparis.ch/carfinder/marktplatz/details/show/<id>`, speichern als `vehicles/comparis-<id>`; nennt das Inserat die Quellplattform, in `flags` vermerken und deren direkten Link als `url` nehmen. Slug falsch (leer, 404): einmal über `…/marktplatz/<marke>` ermitteln.
- tutti (zeigt auch Ricardo-Autos): `https://www.tutti.ch/de/q/autos/Ak8CkY2Fyc5TAwMDA?query=<marke>%20<modell>` mit `fc.js tutti` (von Hand: `includeTags ["h1","h2","h3"]`, `excludeTags ["img","picture","svg","nav","footer","button","aside"]`). Nur Titel weiterverfolgen, die klar ein ganzes Auto des Modells sind (keine Teile, Räder, Kastenwagen). Öffnen zählt zur Obergrenze von 20. Ricardo: Sofortkauf-Preis als `price`; reine Auktion mit Flag «Auktion, kein Fixpreis». Speichern als `vehicles/tutti-<id>` bzw. `vehicles/ricardo-<id>`. Private Verkäufer: Angaben vorsichtig übernehmen. tutti nicht für Kompakt-SUVs.
- ricardo: nicht separat abrufen (kommt über tutti). carforyou: Domain weitergeleitet, nicht abrufen, Status «nicht aktiv (Domain weitergeleitet)». auto24 und autolina: nur im ersten Lauf jedes Monats je ein Testabruf einer Modellliste (`https://www.auto24.ch/de/s/?make=<marke>&model=<modell>`, `https://www.autolina.ch/<marke>/<modell>`), autolina nur mit mindestens 10 Credits Restbudget. Nicht lesbar: Status «nicht lesbar», nicht umgehen.
- Nur seriöse Schweizer Quellen: keine Social-Media-Gruppen, keine ausländischen Börsen, keine Leasing- oder Neuwagenangebote. Suchindex-Snippets bestätigen keine Verfügbarkeit: nur selbst geöffnete Inserate speichern.

### Inserate öffnen

- Höchstens 20 neue Inserate pro Lauf über alle Plattformen. Nahe zuerst (Fahrzeit mit `fahrzeit.js`), Vans, 7-Plätzer und grosse Klassen vor Kompakt-SUVs. Bei allen SUVs den Kofferraum (Liter, Sitzkonfiguration) besonders sorgfältig in `trunk` erfassen. Bei Kompakt-SUVs nur Inserate bis 60 Minuten ab Wohnort öffnen (ohne Wohnort: alle). Weitere in `pendingOpen`.
- Prüfen und erfassen: Sitzzahl (das Sitzfeld ist bei 7-Plätzern oft falsch, Widerspruch als Flag), EZ, km, Preis, Antriebsart (bei Hybriden Voll-, Mild- oder Plug-in und Grundmotor), Getriebe, Leistung, Verbrauch, Länge, Kofferraum, Verkäufertyp, Ort mit PLZ, Mängel/Unfall/Hagel/Rost, MFK, Garantie, Schiebetüren, Isofix, Vorbesitzer, Vornutzung, Serviceheft, Zahnriemen-Nachweise, Bereifung, Ausstattung, Herkunft, Nichtraucher, Eintausch, Seitenfenster hinten. Bei Elektroautos zusätzlich Akku (kWh, SOH nur aus Zertifikat), WLTP-Reichweite, Verbrauch kWh, Ladestecker und DC-Leistung, Akkumiete, Akku-Garantie. Ausstattungsliste und Beschreibung lesen.
- PFLICHT FENSTER HINTEN (Vans): nur Personenwagen-Versionen mit verglasten Seitenfenstern im Fond und Laderaum. Kastenwagen und Nutzfahrzeug-Varianten ausschliessen (z.B. Transit Connect, Caddy Cargo, Berlingo Van, Partner, Combo Cargo, Kangoo Express/Van, Proace City Van, Citan Kastenwagen, e-NV200 Kastenwagen), auch mit nachgerüsteter Sitzbank. Unklar: Flag «Fenster hinten unklar».
- Hybrid- und Elektroversionen zählen zum gleichen Modellschlüssel (z.B. ë-Berlingo XL → `berlingo-xl`, Octavia Combi iV → `octavia-combi`, Outlander PHEV → `outlander`). Kurze Versionen sind zu klein (siehe `note` im Katalog).

## 7. Ausschluss

status `ausgeschlossen` + `excludeReason` (kurz): unter `minSeats` oder unter 5 bestätigten Plätzen, Kastenwagen ohne Fenster hinten, Unfall/Hagel/Motor- oder Getriebeschaden/«startet nicht»/«für Bastler», Akkuschaden, zu klein (Standardlängen der Vans, normaler C-Max/Scénic/Prius, Fliessheck oder Limousine statt Kombi, kleinere SUVs wie ASX, Kona, T-Roc, Juke). Ein Preis von genau maxPrice zählt nicht. «Export» oder «ohne MFK»: nicht ausschliessen, in `mfk` vermerken. Gemieteter Akku ist kein Ausschluss. Grenzfall beim Alter: Flag «Alter Grenzfall» (das Dashboard rechnet die EZ ab dem 15. des Monats; eine EZ genau maxAge Jahre zurück fällt ab Monatsmitte heraus, solche Inserate nur öffnen, wenn sonst wenig da ist); fehlt der Monat der EZ ganz, nicht speichern. Ausgeschlossene nicht erneut öffnen.

## 8. Verfügbarkeitsprüfung (in jedem Lauf Pflicht)

- Jedes bestehende Fahrzeug mit status `aktiv` (oder ohne status) abgleichen. Erscheint es in einer Liste dieses Laufs: Preisabgleich und `lastSeen`. Sonst sein Inserat schlank öffnen: `fc.js h1 <url> <datei>` (von Hand: `onlyMainContent true`, `includeTags ["h1"]`; 1 Credit). Steht in der Ausgabe von `fc.js` `status` 404 oder 410, gilt das als nicht verfügbar. h1 = Fahrzeugtitel → verfügbar; «nicht mehr verfügbar», 404, Umleitung auf Such- oder Startseite, «verkauft», «deaktiviert», bei Ricardo «beendet» → status `entfernt` und `removedAt`. Nennt die metadata (title, description bzw. ogDescription) einen anderen Preis oder km-Stand: wie beim Preisabgleich nachführen; ist die Angabe eindeutig, ist kein zweiter Abruf nötig. Nennt sie keinen Preis: ein Fahrzeug mit angezeigtem Score ab 55 (letzte Score-Prüfung) einmal voll öffnen (`fc.js inserat`), sonst nur `lastSeen`. Ist das h1 auf einer anderen Plattform leer oder nichtssagend: einmal mit `fc.js inserat` öffnen. So erfasst der Abgleich auch Fahrzeuge, die nicht auf Seite 1 der Liste stehen oder deren Preis über maxPrice gestiegen ist.
- «Reserviert»: aktiv lassen, Flag «reserviert». Fahrzeuge mit `lastSeen` jünger als 6 Tage nicht erneut prüfen.
- Zugriffs-, Proxy- oder Credit-Fehler: status NICHT ändern. Eine Plattform, deren erster Abruf so scheitert, für den Rest des Laufs nicht mehr abrufen und ihren aktiven Fahrzeugen einmal Flag «nicht prüfbar seit <TT.MM.JJJJ>» setzen (beim nächsten erfolgreichen Abruf entfernen). `entfernt` nur, wenn die Plattform des Inserats (url bzw. platform) in diesem Lauf lesbar war.
- WIEDER AKTIV: Erscheint ein `entfernt`-Fahrzeug (removedAt jünger als 60 Tage) wieder, status `aktiv`, removedAt löschen, Flag «wieder inseriert». Fahrzeuge mit status `entfernt` und `lastSeen` älter als 60 Tage löschen. Anzahl in `counts.entfernt`.
- Zählt nicht zur Obergrenze geöffneter Inserate, wohl aber zum Budget.

## 9. Vergleichsbasis je Kandidat

- `comps`: [{price, km, ez:"YYYY-MM"}] aller Vergleichsangebote aus den geladenen Listen: gleiche Modellgeneration und Karosserie (Kombi nur mit Kombi), gleiche Antriebsart (Elektro nur mit Elektro ±10 kWh, Vollhybrid mit Vollhybrid, Plug-in mit Plug-in, Verbrenner und Mild-Hybride nach Treibstoff), ähnliche Motorisierung, EZ ±2 Jahre, km bis maxKm, alle Preise, ohne beschädigte und ohne den Kandidaten, Duplikate einmal, höchstens 30. Dazu `compsFrame` (kurz: Rahmen, Plattformen, Datum).
- `compMedian`, `compN`, `compFrame`: Median mit EZ ±1 Jahr und km ±20'000 (unter 3 Vergleichen ±30'000 und in compFrame nennen). Unter 3: compMedian null, `compNote` «Keine Vergleichsbasis (n=…)».
- `marketN` (Anzahl ähnlicher Inserate in der Schweiz) und `marketFrame`.
- Eine zusätzliche AutoScout24-Vergleichssuche ohne priceTo nur für Modelle mit neuem Kandidaten, weniger als 3 Vergleichen und Restbudget.
- comps-Pflege: gleiche Einträge (gleicher price, km, ez) nur einmal; ohne den Kandidaten selbst und ohne sein früheres Inserat; ohne Fahrzeuge mit Flag «Preis unplausibel» oder Betrugsverdacht.
- NEUERHEBUNG (zählt zur Nacherfassung und hat dort Vorrang): Fahrzeuge unter `top` der letzten Score-Prüfung, deren `compsFrame` verschiedene Antriebsarten oder «alle Motoren» mischt, bekommen neue `comps` aus den ohnehin geladenen Listen, nur gleiche Antriebsart und ähnliche Motorisierung. Gemischte Vergleiche verzerren den Preis-Score am stärksten.

## 10. Schreiben

ArtifactData batch, höchstens 50 Einträge, bestehende Dokumente mit `if_version`, grosse Dokumente als JSON-Datei per `file_path`.

`vehicles/<plattform>-<inserat-id>` mit:

- `model` (Modellschlüssel aus dem Katalog), `title`, `platform`, `url` (direkter Inseratlink), `price`, `km`, `ez` ("YYYY-MM").
- `fuel`, genau einer dieser Werte: "Benzin" | "Diesel" | "Vollhybrid" | "Mild-Hybrid (Benzin)" | "Mild-Hybrid (Diesel)" | "Plug-in-Hybrid" | "Elektro" | "Erdgas" (nie nur "Hybrid").
- `gear` ("manuell"|"automat"|"unklar"), `powerKw` (ganze Zahl; PS × 0,7355), `consumption` (l/100 km laut Inserat, nur Verbrenner und Hybride), `lengthMm` (nur wenn im Inserat).
- `location` (Ort + Kanton, z.B. "Liestal BL"), `zip` (vierstellige PLZ des Standorts als Text, wenn im Inserat oder in der Liste genannt). Keine Fahrzeit schreiben.
- `trunkL` (Kofferraum in Litern mit 5 Sitzen bis Abdeckung bzw. Fensterlinie, nur wenn das Inserat ihn so nennt; Werte «bis Dach» oder «dachhoch» nicht als `trunkL`, nur im Wortlaut `trunk`; sonst weglassen, das Dashboard hat Modellwerte), `trunk` (Wortlaut kurz, z.B. "620 l, 1740 l umgeklappt").
- `seller` ("garage"|"privat"), `sellerName` (nur bei "garage"; bei Privaten nie, das Dashboard ist für Gäste sichtbar), `seats`, `slidingDoors`, `isofix`, `mfk`, `warranty`.
- `owners` (Zahl), `usage` ("privat"|"gewerblich"|"flotte"|"miete"|"taxi"), `serviceBook` ("lückenlos"|"teilweise"|"fehlt"), `lastService`.
- `tires` ("8fach" = zweiter Radsatz auf Felgen | "8fach-reifen" = zweiter Satz ohne Felgen | "ganzjahr" | "4fach" = ausdrücklich nur ein Satz; sonst weglassen), `tireNote`.
- `equip` ({aeb, klima, ahk, tempomat, standheizung, dachreling, frontscheibenheizung, sitzheizung, waermepumpe} je true, wenn genannt; false nur bei vollständiger Liste oder ausdrücklichem Fehlen; waermepumpe nur bei Elektroautos).
- Nur bei Elektroautos, nur wenn angegeben: `batteryKwh`, `batterySoh` (nur aus Zertifikat; sonst Flag «Akkuzertifikat fehlt»), `rangeKm` (WLTP), `consumptionKwh`, `chargePlug` ("CCS"|"CHAdeMO"|"Typ 2"), `dcKw`, `batteryRentMonth`, `batteryWarranty`.
- `origin` ("CH"|"Import"), `nonSmoker`, `rustNote`, `maintReserve` (CHF für 5 Jahre für bekannte Schwachstellen dieses Motors, nur mit konkretem Anlass; sonst weglassen, das Dashboard hat Modellwerte), `maintNote` (Schwachstelle, ob die Arbeit belegt ist, «Schätzung»). Richtwerte: Zahnriemen im Öl (1.0 EcoBoost, 1.2 PureTech) 1'500–2'000, tiefer wenn der Wechsel belegt ist; Steuerkette oder robuste Technik 300–500; Diesel mit Partikelfilter bei viel Kurzstrecke höher; Toyota-Vollhybrid 400–600; Elektroauto 500–800, e-NV200 ohne aktive Akkukühlung ca. 1'000. Bei Hybriden: Nachweis Hybrid-Check bzw. Service am Hybridsystem in `lastService` oder `flags`.
- `marketN`, `marketFrame`, `comps`, `compsFrame`, `compMedian`, `compN`, `compFrame`, `compNote`.
- `status` ("aktiv"|"ausgeschlossen"|"entfernt"), `excludeReason`, `removedAt`.
- `summary` (1 Satz, was für und gegen das Fahrzeug spricht, gemessen am Profil: Kurzstrecken, Laden zu Hause, lange Fahrten, Platzbedarf, Kinder; bei Kompakt-SUVs ausdrücklich «Platz eher knapp»), `flags` (kurze Stichworte), `tradeIn` ("konkret"|"generell"|"keine Angabe"), `ncap` (Sterne + Testjahr, «Allgemeinwissen, unverifiziert» wenn nicht belegt).
- `firstSeen`, `lastSeen`, `priceHistory` ([{at, price}], bei neuen Fahrzeugen genau ein Eintrag mit dem Datum von firstSeen; bei einem Neuinserat desselben Autos die bisherige übernehmen, Flag «Neuinserat von <alte id>»).

WERTPRÜFUNG vor jedem batch: fuel, gear, seller, usage, serviceBook, tires, tradeIn und status nur mit den erlaubten Werten (z.B. tires "8fach", nie "8-fach"; fuel "Plug-in-Hybrid", nie "Plug-in-Hybrid (Benzin)"). Plug-in-Hybride: `consumption` wie im Inserat; das Dashboard rechnet ohne Laden zu Hause mit dem Modellwert. Passt eine Angabe nicht, Feld weglassen und Wortlaut in tireNote, lastService oder flags. Felder ohne Angabe im Inserat weglassen, nie raten: das Dashboard wertet fehlende Angaben neutral (Ausnahme: fehlender Akkuzustand mit Abzug). Gleiche Fahrzeuge auf mehreren Plattformen nur einmal (Vorrang AutoScout24, dann comparis-Quelle, dann tutti/Ricardo, dann autolina), die anderen als Flag «auch auf <plattform>».

NACHERFASSUNG (nur mit Restbudget, NEUERHEBUNG aus 9 zuerst): aktive Fahrzeuge ohne owners, usage, serviceBook, tires oder equip einmal öffnen und ergänzen, nahe und gute Kandidaten zuerst; Flag «Inserat nicht einzeln geöffnet» dabei entfernen; der alte Sammelwert fuel "Hybrid" bekommt die genaue Hybridart. Danach Flag «nacherfasst», nicht nochmals öffnen. Stimmt der Preis auf der Seite nicht mit `price` überein: wie beim Preisabgleich nachführen. Zählt zur Obergrenze von 20.

Zum Schluss runs aktualisieren: `{status:"fertig", finishedAt, platforms:{autoscout24, comparis, tutti, ricardo, autolina, carforyou, auto24: "lesbar"|"teilweise"|"in Rotation, diesmal nicht dran"|"nicht lesbar"|"nicht aktiv (Domain weitergeleitet)"|"nicht geprüft"}, summary (1–2 Sätze), counts:{neu, aktualisiert, preis, entfernt, nacherfasst}, creditsEst, budget, monthUsedBefore, progress:{phase:"fertig", donePlatforms, pendingOpen}}`. Bei einem Fehler `fehlgeschlagen` mit Grund. Zugriffslücken klar von echten Nullergebnissen trennen. Mehr als 30 runs: älteste löschen, nie solche aus dem laufenden Monat.

## 11. Score-Prüfung und Push

Nach dem Schreiben, vor dem Abschluss, auch bei `teilweise`; kostet keine Credits. Push-Regel: ein Fahrzeug, das in diesem Lauf neu dazukam, steht unter den 3 besten der Instanz. Die Regel ist relativ, weil die Punktzahl vom Profil abhängt (Klassen, Budget, Platzbedarf): eine feste Schwelle passt nur für ein Profil.

1. Daten frisch in einen leeren Ordner laden, z.B. `/tmp/os/data`: ArtifactData list `vehicles` (limit 1000), get `config/params`, get `config/profile`, list `marks`, jeweils mit `out_dir /tmp/os/data` (ergibt `vehicles/*.json`, `config/params.json`, `config/profile.json`, `marks/*.json`).
2. `node /tmp/os/app/score-node.js /tmp/os/app /tmp/os/data 60 <JJJJ-MM-TT> > /tmp/os/score.json`, das Datum ist der Starttag dieses Laufs (Datum von `runs.at`, bei einer Fortsetzung deren eigener Starttag). Nur `push`, `pushRule`, `priceDrops` und `top` lesen. push = Fahrzeuge, die alle gespeicherten Filter erfüllen, nicht verworfen sind, unter den besten 3 stehen (Gleichstand mit Platz 3 zählt mit) und deren `firstSeen` ab diesem Datum liegt. priceDrops = gemerkte Fahrzeuge, deren Preis in diesem Lauf gesunken ist. `hits` (ab 60 Punkten) nur noch in der runs-summary nennen, nicht für die Push.
3. Nur wenn push oder priceDrops mindestens 1 Eintrag hat: PushNotification (ToolSearch `select:PushNotification`), genau eine Push, status "proactive", unter 200 Zeichen, in `<routine_summary>…</routine_summary>`, erster Satz als Banner, z.B. «Occasion-Suche: neu unter den besten 3: Octavia Combi, CHF 13'900, 78'000 km, Liestal BL, 64 Punkte.» Bei mehreren das beste nennen und die Anzahl («2 neue unter den besten 3. Bestes: …»). Preissenkung eines gemerkten Autos: «Gemerkt und günstiger: Jogger Morges 13'000 → 12'300.» Beides zusammen in einer Push, neue Autos zuerst. Ohne Eintrag keine Push. Fehlt das Push-Tool: den Text als erste Zeile der Abschluss-Zusammenfassung und in der runs-summary «Push-Tool fehlte, Meldung über Abschlussnachricht».
4. Schlägt 1–2 fehl: keine Push, Grund in runs-summary und Abschluss.

## 12. Abschluss

Kurze Zusammenfassung: neue, aktualisierte, nacherfasste und nicht mehr verfügbare Fahrzeuge (je Klasse und Plattform), Preisänderungen alt → neu (oder Stichprobe), mögliche Schnäppchen, die besten 3 mit Preis, km, EZ, Antrieb, Ort, Score laut Skript und Link, Status aller sieben Plattformen (welche Modelle in der Rotation dran waren), ermittelte Slugs bzw. URL-Aufbau, Credits dieses Laufs und Monatsverbrauch vom Monatsbudget, Push ja/nein und bei `teilweise`, was offen ist.
