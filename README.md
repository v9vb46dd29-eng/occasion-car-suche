# Occasion-Suche

Vorlage für eine persönliche Occasion-Suche in der Schweiz: Dashboard in claude.ai plus wöchentlicher Suchlauf mit Claude Code und Firecrawl. Jede Person betreibt ihre eigene Instanz (eigenes Artifact mit Datenspeicher, eigene geplante Aufgabe, eigenes Firecrawl-Konto).

Einrichten: [einrichten/LIESMICH.md](einrichten/LIESMICH.md) (für Menschen) und [einrichten/PROMPT.md](einrichten/PROMPT.md) (Prompt für Claude Code).

Stand: Stufe 3 umgesetzt, erste bestehende Instanz umgestellt (siehe [SPEC.md](SPEC.md)). Offen: Test der Einrichtung mit einer Person ausserhalb des Projekts (H4).

## Aufbau

| Pfad | Inhalt |
|---|---|
| `app/index.html` | Dashboard (Liste, Filter, Profil, Suche) |
| `app/katalog.js` | Modellkatalog: Vans, SUVs, Kombis mit Kofferraum und Suchpfaden |
| `app/plz.js` | PLZ-Verzeichnis (swisstopo) für die Fahrzeit ab Wohnort |
| `app/score.js` | Bewertung, für Dashboard und Suchlauf gleich |
| `einrichten/` | Einrichtung: Anleitung für Menschen und Prompt für Claude Code |
| `suche/ANLEITUNG.md` | Anleitung, die der Suchlauf befolgt (liegt im Artifact als `anleitung.md`) |
| `suche/AUFGABE.md` | Vorlage für den Prompt der geplanten Aufgabe |
| `tools/score-node.js` | Score in Node rechnen (Push-Prüfung, Tests) |
| `tools/fahrzeit.js` | Fahrzeit ab Wohnort für Orte oder PLZ |
| `tools/fc.js` | Firecrawl über die API (ohne Connector), Regeln fest eingebaut |
| `tools/as24.js` | Liest AutoScout24-Listen und -Inserate aus den gespeicherten Seiten |
| `tools/kandidaten.js` | Wählt neue Kandidaten aus den Listen eines Laufs: Filter wie im Dashboard, Variante laut Titel, nahe zuerst |
| `tools/umstellen.js` | Bestehende Instanz der früheren App umstellen: Probe offline, erzeugt nur `config/profile` |
| `tools/build-plz.py` | Erzeugt `app/plz.js` aus dem amtlichen Ortschaftenverzeichnis |

Das Artifact enthält die Dateien flach: `index.html`, `katalog.js`, `plz.js`, `score.js`, `score-node.js`, `fahrzeit.js`, `fc.js`, `as24.js`, `kandidaten.js`, `anleitung.md`.

Firecrawl: Der Suchlauf ruft Firecrawl mit `fc.js` direkt über die API auf. Der Schlüssel liegt als Network secret in der Cloud-Umgebung der Aufgabe (Host `api.firecrawl.dev`). Ein Connector ist nicht nötig: Bei geplanten Aufgaben, die Claude angelegt hat, lässt sich in der App kein Connector hinzufügen.

## Prüfen

```
node tools/score-node.js app <datenordner> 60   # Datenordner: vehicles/*.json, config/params.json, config/profile.json
node tools/fahrzeit.js app 4051 "Liestal BL" 8001
```

## Bestehende Instanz umstellen

Für eine Instanz der früheren App mit Daten, aber ohne Profil:

1. Datenbank in einen Ordner kopieren (`config/params.json`, `vehicles/`, `marks/`).
2. `node tools/umstellen.js app <datenordner> profil.json profile-doc.json` zeigt die Rangliste ohne und mit Profil, die Abweichungen und die gemerkten Autos.
3. Passt der Vergleich: Dateien des Artifacts ersetzen, `profile-doc.json` als `config/profile` schreiben, die geplante Aufgabe auf `suche/AUFGABE.md` umstellen.

Nicht über «Profil speichern» im Dashboard: das setzt Gewichte, Regeln und Annahmen auf die Profilwerte zurück. `config/params` (Filter, Gewichte, Modellliste) bleibt unverändert, `marks` wird nie geschrieben.

PLZ-Daten: Amtliches Ortschaftenverzeichnis der Schweiz, © swisstopo.
