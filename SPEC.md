# Spec: Occasion-Suche

Stand 19.12.2026 · Stufen 1 bis 3 umgesetzt, erste bestehende Instanz umgestellt. Offen: Einrichtungstest mit einer Person ausserhalb des Projekts (H4) und ein Kombi-Testlauf (H1/H3), der die als «ungeprüft» markierten Suchpfade bestätigt.

## 1. Ziel und Zielgruppe

Eine Vorlage für eine persönliche Occasion-Suche in der Schweiz. Ein Dashboard zeigt passende Inserate mit einem nachvollziehbaren Score. Ein wöchentlicher Suchlauf füllt es automatisch.

Jede Person betreibt ihre eigene Instanz mit eigenem Wohnort, eigenen Fahrzeugklassen, eigenem Nutzungsprofil und eigenen Kosten. Zielgruppe: Bekannte mit Claude-Abo (mit Claude Code), die ein Familien- oder Alltagsauto suchen (Van, SUV oder Kombi) und ohne Programmierkenntnisse einrichten wollen.

## 2. Betrieb

| Teil | Wo | Wer zahlt |
|---|---|---|
| Dashboard | eigenes Artifact in claude.ai, eigene Datenbank | im Claude-Abo der Person |
| Suchlauf | eigene geplante Aufgabe in Claude Code, liest `suche/ANLEITUNG.md` aus diesem Repo | Claude-Abo der Person |
| Inserate lesen | Firecrawl über die API (`fc.js`, Schlüssel als Network secret der Cloud-Umgebung), eigenes Konto (Gratisplan 1'000 Credits pro Monat) | Person |
| Code, Katalog, Anleitung | dieses öffentliche Repo | – |

Das Repo enthält keine persönlichen Angaben: keine Namen, Wohnorte, Artifact-Links oder Aufgaben-IDs. Alles Persönliche steht im Profil in der Datenbank der jeweiligen Instanz.

## 3. User Stories

1. **Einrichten.** Als neue Person will ich einen Einrichtungs-Prompt in Claude Code einfügen, damit mein Dashboard und mein wöchentlicher Suchlauf ohne Hilfe entstehen.
   Fertig, wenn eine Testperson es nach der Anleitung in höchstens 30 Minuten schafft und der erste Lauf Fahrzeuge liefert.
2. **Profil.** Als Person will ich beim ersten Öffnen Wohnort, Fahrzeugklassen, Budget und meine Nutzung angeben, damit Suche und Bewertung zu mir passen.
   Fertig, wenn der Assistent höchstens 8 Fragen stellt, das Profil speichert und Gewichte und Annahmen daraus setzt. Später ist alles unter «Filter» änderbar.
3. **Fahrzeit.** Als Person will ich die Fahrzeit von meinem Wohnort zu jedem Inserat sehen und danach filtern, damit nahe Angebote auffallen.
   Fertig, wenn die Fahrzeit aus Postleitzahlen berechnet wird und ein Wechsel des Wohnorts alle Werte sofort neu rechnet.
4. **Kombis.** Als Person, die einen Kombi sucht, will ich gängige Kombis im Katalog finden und nach Kofferraum bewertet sehen, damit ein Octavia Combi fair gegen einen Touran antritt.
   Fertig, wenn die Kombi-Liste (Abschnitt 8) im Katalog steht und Platz nach Kofferraumvolumen zählt statt nach Aussenlänge.
5. **Bewertung verstehen.** Als Person will ich sehen, wie der Score entsteht, und die Gewichte verstellen. Diese Funktion gibt es schon und bleibt.
6. **Kosten im Griff.** Als Person will ich ein Monatsbudget für Firecrawl-Credits festlegen, damit mein Gratisplan reicht.
   Fertig, wenn der Lauf das Budget aus dem Profil einhält und den Verbrauch je Lauf zeigt.
7. **Bestehende Instanz.** Als bisheriger Nutzer will ich meine Instanz später mit allen Daten und Merkungen auf diese Vorlage umstellen, damit es nur noch eine Fassung gibt.
   Fertig, wenn nach der Umstellung Score, Rangliste und Merkliste dieselben sind wie vorher. Kleine Abweichungen sind nur erlaubt, wo Kofferraum und PLZ-Fahrzeit neu wirken, und werden aufgelistet.

## 4. Nicht-Ziele

- Keine zentrale Suche für mehrere Personen und kein gemeinsames Dashboard.
- Keine eigene Website ausserhalb von claude.ai und kein Server. Einziger Schlüssel ist der eigene Firecrawl-Schlüssel, als Network secret der Cloud-Umgebung (nie im Repo, nie im Chat).
- Keine Kompakt- oder Kleinwagen und keine Limousinen.
- Kein Ausland, kein Leasing, keine Neuwagen.
- Keine weiteren Sprachen, nur Deutsch.
- Keine neuen Plattformen. Es bleiben AutoScout24, comparis und tutti/Ricardo; auto24, autolina und CARFORYOU sind nicht lesbar oder nicht mehr aktiv.

## 5. Hypothesen mit Messgrösse

| # | Hypothese | Messung | Verfehlt, wenn |
|---|---|---|---|
| H1 | Ein Kombi-Profil (rund 18 Modelle) braucht höchstens 50 Credits pro Lauf. | `creditsEst` des Testlaufs | über 50 Credits oder Lauf «teilweise» |
| H2 | Die Fahrzeit aus Postleitzahlen weicht von den bisherigen Schätzungen der bestehenden Instanz im Mittel um höchstens 10 Minuten ab. | rund 300 bestehende Inserate mit `driveMin`, mittlere absolute Abweichung | mittlere Abweichung über 10 Min. |
| H3 | Ein Testlauf für Basel mit Kombis liefert mindestens 5 passende Fahrzeuge mit Score. | Dashboard der Testinstanz | weniger als 5 |
| H4 | Eine Person ohne Vorwissen richtet in höchstens 30 Minuten ein. | Test mit einer Person ausserhalb des Projekts | länger, oder sie braucht Hilfe |

## 6. Prinzipien

- **Keine persönlichen Daten im Repo.** Vor jedem Push wird geprüft, ob Namen, Orte, Links oder IDs drinstehen.
- **Eine Score-Logik.** Dashboard und Suchlauf rechnen mit derselben Datei.
- **Der Suchlauf schreibt nur Rohdaten.** Den Score rechnet nur das Dashboard.
- **Nichts erfinden.** Fehlende Angaben bleiben leer und gelten neutral. Schätzungen sind als solche markiert.
- **Kosten nur mit Nutzen.** Firecrawl nur als schlanke Abrufe, nie im json-Format, nie mit Stealth-Proxys. Das Budget kommt aus dem Profil.
- **Transparente Bewertung.** Punkte je Kriterium sind sichtbar, Gewichte und Regeln verstellbar.
- **Bedienung wie eine iOS-App.** Tab-Leiste, grosse Titel, Sheets, Dunkelmodus, AA-Kontrast, Ziele mindestens 44 px.
- **Sprache.** Deutsch mit Schweizer Rechtschreibung (kein ß), natürlich, keine Ich-Form in der Oberfläche.

## 7. Zielbild, MVP und Ausbaustufen

**Zielbild:** Jede interessierte Person in der Schweiz richtet mit einem Prompt ihre eigene Occasion-Suche ein. Sie bekommt jede Woche die besten Angebote für ihren Wohnort und ihre Nutzung, mit fairer Preisbewertung, Gesamtkosten und einer Push, wenn ein neues Auto unter die besten 3 kommt, für höchstens die Hälfte ihres Firecrawl-Gratisplans.

**MVP** (prüft die riskanteste Annahme: Die Suche funktioniert für einen anderen Ort und für Kombis, nur aus der Anleitung im Repo):

1. Den Code aufteilen in `app/score.js` (Bewertung, ohne Oberfläche), `app/katalog.js` (Modelle), `app/plz.js` (Koordinaten der Postleitzahlen) und `app/index.html` (Oberfläche). `tools/score-node.js` lädt dieselben Dateien.
2. Katalog: die 36 bestehenden Modelle plus die Kombis aus Abschnitt 8, je mit Klasse, Kofferraum, Länge, Verbrauch, Reparaturreserve, Hinweis sowie Suchpfaden für AutoScout24 und comparis.
3. Profil `config/profile`: PLZ und Ort, Klassen, Nutzung, km pro Jahr, Monatsbudget. Im MVP wird es noch ohne Assistent direkt gesetzt.
4. Die Fahrzeit rechnet das Dashboard aus der Postleitzahl des Inserats (`zip`) und der Postleitzahl im Profil. Der Suchlauf schreibt `zip` statt `driveMin`.
5. Platz wird neu nach Kofferraumvolumen bewertet.
6. `suche/ANLEITUNG.md`: aus der bewährten Anleitung gewonnen, ohne persönliche Angaben. Profil, Modellliste und Suchpfade kommen aus Datenbank und Katalog.
7. Testinstanz «Basel, Kombis» als privates Artifact. Ein Suchlauf nach der Anleitung mit höchstens 50 Credits, erst nach Freigabe.
8. Playwright-Tests: 390×844, hell und dunkel, frischer Zustand, Konsolenfehler, gleiche Scores in Browser und Node.

**Stufe 2:** Einrichtungsassistent im Dashboard. Einrichtungs-Prompt (`einrichten/PROMPT.md`), der Dashboard und geplante Aufgabe anlegt. Die Texte richten sich nach dem Nutzungsprofil statt nach einer einzelnen Familie. Unabhängiger Review. Test mit einer Person ausserhalb des Projekts (H4).

**Stufe 3:** Bestehende Instanz umstellen (Story 7). Vergleich vorher und nachher als Liste (`tools/umstellen.js`). Umgesetzt: nur `config/profile` geschrieben, Dateien ersetzt, Prompt der bestehenden Aufgabe ersetzt (Zeitplan, Connector und Push bleiben).

## 8. Kombi-Liste (Vorschlag, zu bestätigen)

Bei allen nur die Kombiversion. Die Werte sind Schätzungen aus Allgemeinwissen und werden vor dem Bau einzeln geprüft.

| Schlüssel | Modell | Kofferraum ca. (l, 5 Sitze) |
|---|---|---|
| octavia-combi | Skoda Octavia Combi | 610–640 |
| superb-combi | Skoda Superb Combi | 660 |
| passat-variant | VW Passat Variant | 650 |
| golf-variant | VW Golf Variant | 605–611 |
| leon-st | Seat Leon ST / Sportstourer | 587–620 |
| focus-turnier | Ford Focus Turnier | 575–608 |
| mondeo-turnier | Ford Mondeo Turnier | 500–525 |
| megane-grandtour | Renault Mégane Grandtour | 521 |
| peugeot-308-sw | Peugeot 308 SW | 608 |
| astra-sports-tourer | Opel Astra Sports Tourer | 540 |
| ceed-sw | Kia Ceed Sportswagon | 600–625 |
| i30-kombi | Hyundai i30 Kombi | 602 |
| corolla-ts | Toyota Corolla Touring Sports | 581–598 |
| v60 | Volvo V60 | 529 |
| v90 | Volvo V90 | 560 |
| outback | Subaru Outback | 512–559 |
| mazda6-kombi | Mazda 6 Kombi | 522 |

Offen: Premium-Kombis (Audi A4 Avant, BMW 3er Touring, Mercedes C-Klasse T-Modell) nur auf Wunsch, weil sie meist über dem Budget liegen und kleinere Kofferräume haben (etwa 490–500 l).

## 9. Grenzen

- **Ohne Rückfrage:** auf dem Arbeitsbranch bauen, ein privates Test-Artifact veröffentlichen, testen.
- **Nur mit Freigabe:** jeder Suchlauf, der Credits kostet, ein Merge nach `main`, jede Änderung an einer bestehenden Instanz (Dashboard, Datenbank, geplante Aufgabe).
- **Nie:** persönliche Angaben ins Repo, die Sammlung `marks` einer Instanz schreiben, Bezahlpläne oder Stealth-Proxys bei Firecrawl verwenden.

## Annahmen

- [ANNAHME] Standardbudget pro Instanz: 500 Credits im Monat (die Hälfte des Gratisplans).
- [ANNAHME] Die Koordinaten der Postleitzahlen kommen aus dem amtlichen Ortschaftenverzeichnis (data.geo.admin.ch). Fahrzeit = Luftlinie × Umwegfaktor ÷ Durchschnittstempo. Beide Werte werden an den bestehenden Schätzungen geeicht (H2).
- [ANNAHME] Die Kofferraumvolumen von Vans und SUVs werden auf dieselbe Messart gebracht (5 Sitze, bis zur Abdeckung), soweit bekannt. Sonst sind sie als Schätzung markiert.
