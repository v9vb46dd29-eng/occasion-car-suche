# Code-Improver-Memory: occasion-car-suche

## Projekt
- Persönliches Occasion-Dashboard als claude.ai-Artifact. Ladereihenfolge: app/katalog.js, app/plz.js (generiert, nicht prüfen), app/score.js, Inline-IIFE in app/index.html.
- Stil: bewusst kompakt (Einzeiler), Schweizer Rechtschreibung ohne ß, Deutsch. Kein Reformatieren, kein Bundler, kein Framework, keine Module.
- Harte Vorgabe: Dashboard und Node (tools/score-node.js, tools/fahrzeit.js über vm) rechnen mit derselben Score-Logik (score.js).
- Öffentliches Repo: keine persönlichen Angaben. `marks` einer Instanz nie schreiben oder löschen.
- Antwortsprache und Format: Deutsch, knapp, priorisiert, file:line mit Fix.

## Architektur-Hinweise
- applyProfile mutiert W_DEF/R_DEF/T_DEF/DEFAULTS in place (BASE_* als Kopie vom Ladezeitpunkt). Darauf achten, dass state.saved/state.params Kopien (Object.assign(clone(DEFAULTS), data)) nicht nachgezogen werden.
- DEFAULTS ohne Profil hat absichtlich kein drives und kein modelsRev (Legacy-Logik in modelsOf/drivesOf). Mit Profil sind beide gesetzt.
- DOM-Ausgabe läuft über el() mit textContent. Einziges innerHTML ist ein statischer String (index.html:632).

## Befunde Review 1 (Stand claude/bold-galileo-1ks91x)
Nachtrag der Hauptsitzung: Die ersten fünf Befunde sind im Commit nach Review 1 behoben und geprüft; der sechste bleibt offen.
- Behoben: Race config/profile vs config/params. Beide Snapshots rufen jetzt rebuild() auf (rawParams getrennt, Dirty-Check vor applyProfile). Mit alten Filtern ohne drives zeigte der alte Stand je nach Reihenfolge 25 oder 44 Autos, jetzt immer 25 wie Node.
- Behoben: Profil-Snapshot überschreibt ungespeicherte Filter (gleiche Clean-Prüfung).
- Behoben: prSave meldet Teil-Speichern separat; der Hinweis auf das Zurücksetzen steht vor dem Speichern im Hilfetext.
- Behoben: plzLoad überspringt kurze Zeilen, nutzt Object.create(null).
- Behoben: classes:[] fällt in normProfile auf alle Klassen zurück (der Formular-Entwurf behält die echte Auswahl).
- Offen: driveMinOf wird in Sortierung und Karten mehrfach neu berechnet (nur bei Ruckeln cachen).

## Feedback des Nutzers
- Noch keines.
