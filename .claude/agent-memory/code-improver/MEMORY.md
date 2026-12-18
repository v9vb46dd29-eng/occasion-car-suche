# Code-Improver-Memory: occasion-car-suche

## Projekt
- Persönliches Occasion-Dashboard als claude.ai-Artifact. Ladereihenfolge: app/katalog.js, app/plz.js (generiert, nicht prüfen), app/score.js, Inline-IIFE in app/index.html.
- Stil: bewusst kompakt (Einzeiler), Schweizer Rechtschreibung ohne ß, Deutsch. Kein Reformatieren, kein Bundler, kein Framework, keine Module.
- Harte Vorgabe: Dashboard und Node (tools/score-node.js, tools/fahrzeit.js, tools/umstellen.js über vm) rechnen mit derselben Score-Logik (score.js).
- Öffentliches Repo: keine persönlichen Angaben. `marks` einer Instanz nie schreiben oder löschen. Bestehende Instanzen nur mit Freigabe ändern (CLAUDE.md).
- Antwortsprache und Format: Deutsch, knapp, priorisiert, file:line mit Fix.

## Architektur-Hinweise
- applyProfile normalisiert selbst (normProfile) und mutiert W_DEF/R_DEF/T_DEF/DEFAULTS in place (BASE_* als Kopie vom Ladezeitpunkt). Darauf achten, dass state.saved/state.params Kopien nicht nachgezogen werden. In Node pro Profil einen frischen vm-Kontext bauen (umstellen.js tut das).
- DEFAULTS ohne Profil hat absichtlich kein drives und kein modelsRev (Legacy-Logik in modelsOf/drivesOf). Mit Profil sind beide gesetzt.
- DOM-Ausgabe läuft über el() mit textContent. Einziges innerHTML ist ein statischer String.
- reasons() filtert status!=="aktiv" und verworfene Marks selbst. Sortierung im Dashboard: pts() und dmSort() (index.html ~513, ~723); Node-Skripte müssen identisch sortieren (dmSort: isNum, sonst 999; 0 ist gültig).
- state.runs wird im runs-Snapshot gesetzt; renderCars hängt über lastRunAt/newCount/isNew davon ab.
- CSS-Klassennamen im Inline-<style> sind global: vor neuen Klassen grep auf Wiederverwendung (`.why` kollidierte mit Detail-Sheet index.html ~986).
- fc.js Exit-Codes: 0 ok, 1 Seite/Netz/Firecrawl-Fehler (bei Seitenaufruf auch 404), 2 Aufruf, 3 Schlüssel, 4 Credits. ANLEITUNG 1 Wegwahl A/B gilt nur für `fc.js credits`.

## Befunde Review 1 (Stand claude/bold-galileo-1ks91x)
Nachtrag der Hauptsitzung: Die ersten fünf Befunde sind im Commit nach Review 1 behoben und geprüft; der sechste bleibt offen.
- Behoben: Race config/profile vs config/params (beide Snapshots rufen rebuild()), Profil-Snapshot überschreibt ungespeicherte Filter, prSave Teil-Speichern, plzLoad kurze Zeilen, classes:[] Fallback in normProfile.
- Offen: driveMinOf wird in Sortierung und Karten mehrfach neu berechnet (nur bei Ruckeln cachen).

## Befunde Review 2 (umstellen.js, Top-Pick, ANLEITUNG 1)
Nachtrag der Hauptsitzung: alle Befunde behoben und geprüft (Stile im Browser gemessen: Detail-Zeilen 16px ohne Linie), ausser «Achtung:»-Wort statt «!» und put0 auslagern (offen, kosmetisch). «Nah» bleibt bewusst 30 min (Plus-Grund), die Anleitung meint mit 60 min die gründliche Suche.
- Hoch: `.why`-CSS-Kollision mit Detail-Sheet (behoben: .pickwhy).
- Mittel: runs-Snapshot ruft renderCars auf; isNew vergleicht Zeitpunkt statt Tag. ANLEITUNG-Wegwahl als Tabelle, Exit 4 ohne Wechsel auf Weg B (gleiches Konto).
- Niedrig: umstellen.js dmS wie dmSort, Ausgabepfad-Schutz, JSON-Fehler mit Dateiname; role="img" an Ringen, aria-label an der Top-Karte; Vorbesitzer ab 1; «Neu und am besten» nur mit isNew; Preis-Plus nicht bei «auffällig günstig».

## Feedback des Nutzers
- Noch keines.
