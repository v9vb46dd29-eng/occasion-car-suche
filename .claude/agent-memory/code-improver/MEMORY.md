# Code-Improver-Memory: occasion-car-suche

## Projekt
- Persönliches Occasion-Dashboard als claude.ai-Artifact. Ladereihenfolge: app/katalog.js, app/plz.js (generiert, nicht prüfen), app/score.js, Inline-IIFE in app/index.html.
- Stil: bewusst kompakt (Einzeiler), Schweizer Rechtschreibung ohne ß, Deutsch. Kein Reformatieren, kein Bundler, kein Framework, keine Module.
- Harte Vorgabe: Dashboard und Node (tools/score-node.js, tools/fahrzeit.js, tools/umstellen.js, tools/kandidaten.js über vm) rechnen mit derselben Score-Logik (score.js).
- Öffentliches Repo: keine persönlichen Angaben. `marks` einer Instanz nie schreiben oder löschen. Bestehende Instanzen nur mit Freigabe ändern (CLAUDE.md).
- Antwortsprache und Format: Deutsch, knapp, priorisiert, file:line mit Fix.

## Architektur-Hinweise
- applyProfile normalisiert selbst (normProfile) und mutiert W_DEF/R_DEF/T_DEF/DEFAULTS in place (BASE_* als Kopie vom Ladezeitpunkt). Darauf achten, dass state.saved/state.params Kopien nicht nachgezogen werden. In Node pro Profil einen frischen vm-Kontext bauen (umstellen.js tut das).
- DEFAULTS ohne Profil hat absichtlich kein drives und kein modelsRev (Legacy-Logik in modelsOf/drivesOf). Mit Profil sind beide gesetzt.
- DOM-Ausgabe läuft über el() mit textContent. Einziges innerHTML ist ein statischer String.
- reasons() filtert status!=="aktiv" und verworfene Marks selbst. isNum = typeof number (Strings gelten als fehlend!). ageYears akzeptiert YYYY-M(M), null ergibt keinen Grund. Sortierung im Dashboard: pts() und dmSort() (index.html ~513, ~723); Node-Skripte müssen identisch sortieren (dmSort: isNum, sonst 999; 0 ist gültig, nie `||` auf Rangwerte 0).
- state.runs wird im runs-Snapshot gesetzt; renderCars hängt über lastRunAt/newCount/isNew davon ab.
- CSS-Klassennamen im Inline-<style> sind global: vor neuen Klassen grep auf Wiederverwendung (`.why` kollidierte mit Detail-Sheet index.html ~986).
- fc.js Exit-Codes: 0 ok, 1 Seite/Netz/Firecrawl-Fehler (bei Seitenaufruf auch 404), 2 Aufruf, 3 Schlüssel, 4 Credits. ANLEITUNG 1 Wegwahl A/B gilt nur für `fc.js credits`.
- as24.js liste Zeilenformat: {id:"autoscout24-<n>", model, title, url, price, km, ez ("YYYY-MM", auch "YYYY-00" oder null), fuel, ps, gear, seller, dealer, zip, loc, kombi}. Ohne JSON-LD (linkRows) sind price/km/ez/zip/loc null. Typ von price/km im JSON-LD unverifiziert.
- kandidaten.js: Katalog-Variantenregeln (MUSS/NICHT/NUTZ) per Titel; mehrere Modellschlüssel teilen as24-Slugs (tourneo-connect, prius, c4, caddy, kangoo, combo).
- show(id,text,kind) in index.html setzt className="msg…" und überschreibt vorhandene Klassen (z.B. gfoot).
- driveMinOf ohne Wohnort fällt auf gespeichertes v.driveMin zurück (Legacy); homeName()/homeZip() lesen nur state.profile, nicht den Entwurf prDraft.
- PLZ/Suchgebiet (Review 4): Filter-Tab hat Gruppe «Suchgebiet» (#prZip, #pDrive). Mit Profil speichert saveZip sofort nur zip/place in config/profile; ohne Profil bleibt PLZ im prDraft. kandidaten.js nutzt «Fahrzeit unbekannt» nur gefiltert (Zeile 129/132), score.js-Änderung (kein Grund ohne Wohnort) ist dort unkritisch.

## Befunde Review 1 (Stand claude/bold-galileo-1ks91x)
Nachtrag der Hauptsitzung: Die ersten fünf Befunde sind im Commit nach Review 1 behoben und geprüft; der sechste bleibt offen.
- Behoben: Race config/profile vs config/params (beide Snapshots rufen rebuild()), Profil-Snapshot überschreibt ungespeicherte Filter, prSave Teil-Speichern, plzLoad kurze Zeilen, classes:[] Fallback in normProfile.
- Offen: driveMinOf wird in Sortierung und Karten mehrfach neu berechnet (nur bei Ruckeln cachen).

## Befunde Review 2 (umstellen.js, Top-Pick, ANLEITUNG 1)
Nachtrag der Hauptsitzung: alle Befunde behoben und geprüft (Stile im Browser gemessen: Detail-Zeilen 16px ohne Linie), ausser «Achtung:»-Wort statt «!» und put0 auslagern (offen, kosmetisch). «Nah» bleibt bewusst 30 min (Plus-Grund), die Anleitung meint mit 60 min die gründliche Suche.
- Hoch: `.why`-CSS-Kollision mit Detail-Sheet (behoben: .pickwhy).
- Mittel: runs-Snapshot ruft renderCars auf; isNew vergleicht Zeitpunkt statt Tag. ANLEITUNG-Wegwahl als Tabelle, Exit 4 ohne Wechsel auf Weg B (gleiches Konto).
- Niedrig: umstellen.js dmS wie dmSort, Ausgabepfad-Schutz, JSON-Fehler mit Dateiname; role="img" an Ringen, aria-label an der Top-Karte; Vorbesitzer ab 1; «Neu und am besten» nur mit isNew; Preis-Plus nicht bei «auffällig günstig».

## Befunde Review 3 (kandidaten.js neu, ANLEITUNG 1/5/6)
Nachtrag der Hauptsitzung: alle hohen und mittleren Befunde behoben und mit synthetischen Zeilen geprüft (Sortierschlüssel Fahrzeit + 10 min je Rang, unsichere Zeilen füllen `offen` auf, Zahlen aus Strings, EZ-Prüfung, Kompakt-SUV ohne Fahrzeit unsicher, Titelregex korrigiert, NUTZ nur Vans, `wiederAktiv`, seen erst nach Annahme, pendingOpen mit url, --max als Restbudget). Offen: Hybridart (niedrig).
- Hoch: RANG van:0 mit `|| 1` wird zu 1; Comparator mit 10-min-Band nicht transitiv; unsicher-Zeilen (Fallback ohne JSON-LD, tutti) werden nie geöffnet und landen jeden Lauf in pendingOpen.
- Mittel: price/km nicht zu Zahl coerced; ez null/«-00» ungeprüft; Kompakt-SUV ohne Fahrzeit rutscht durch; Titelregex (zafira-tourer MUSS «tourer» trifft Facelift «Zafira» nicht, proace `\bl\b` trifft «1.5 l», long ohne \b, grand-kangoo); NUTZ nur für cls van anwenden; entfernt-Fahrzeuge (wieder aktiv) gehen verloren; seen[id] vor Variantenfilter; ANLEITUNG: pendingOpen nur IDs, Fortsetzung hat keine rows mehr, --max muss Restbudget sein, Datenordner-Zeitpunkt unklar, comparis-Zeilen ohne kombi.

## Befunde Review 4 (PLZ/Suchradius im Filter-Tab) – FREIGABE, keine blockierenden Punkte
Nachtrag der Hauptsitzung: umgesetzt und im Browser geprüft: Texte ohne Profil («Zuerst Profil anlegen», Fusszeile «Mit Profil …»), #pDrive mit aria-label und aria-describedby, prDraft erst nach erfolgreichem set, Speichern nach 500 ms Pause oder beim Verlassen (zipReq gegen übersprungene Schreibvorgänge), Meldung nach Leeren mit Hinweis. Offen: zipMsg hidden-Toggle (Vorlesen).
- Mittel: ohne Profil sagt Fusszeile «PLZ wird sofort gespeichert» (falsch) und pDriveLbl «Zuerst PLZ eingeben» trotz Entwurfs-PLZ (besser «Zuerst Profil anlegen»); #pDrive-Name = Label inkl. .sd-Span ohne Leerraum (Fix: aria-label + aria-describedby).
- Niedrig: saveZip zieht prDraft vor dem set nach (Fehlerfall); Leeren beim Blur löscht Wohnort ohne Rückfrage; zipMsg hidden-Toggle wird evtl. nicht vorgelesen; Speichern bei jeder gültigen 4-stelligen Eingabe (Debounce oder nur bei change).

## Feedback des Nutzers
- Noch keines.
