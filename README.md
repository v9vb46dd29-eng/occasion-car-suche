# Occasion-Suche

Vorlage für eine persönliche Occasion-Suche in der Schweiz: Dashboard in claude.ai plus wöchentlicher Suchlauf mit Claude Code und Firecrawl. Jede Person betreibt ihre eigene Instanz (eigenes Artifact mit Datenspeicher, eigene geplante Aufgabe, eigenes Firecrawl-Konto).

Stand: MVP im Test. Einrichtungsanleitung für Freunde folgt (Stufe 2 in [SPEC.md](SPEC.md)).

## Aufbau

| Pfad | Inhalt |
|---|---|
| `app/index.html` | Dashboard (Liste, Filter, Profil, Suche) |
| `app/katalog.js` | Modellkatalog: Vans, SUVs, Kombis mit Kofferraum und Suchpfaden |
| `app/plz.js` | PLZ-Verzeichnis (swisstopo) für die Fahrzeit ab Wohnort |
| `app/score.js` | Bewertung, für Dashboard und Suchlauf gleich |
| `suche/ANLEITUNG.md` | Anleitung, die der Suchlauf befolgt (liegt im Artifact als `anleitung.md`) |
| `suche/AUFGABE.md` | Vorlage für den Prompt der geplanten Aufgabe |
| `tools/score-node.js` | Score in Node rechnen (Push-Prüfung, Tests) |
| `tools/fahrzeit.js` | Fahrzeit ab Wohnort für Orte oder PLZ |
| `tools/build-plz.py` | Erzeugt `app/plz.js` aus dem amtlichen Ortschaftenverzeichnis |

Das Artifact enthält die Dateien flach: `index.html`, `katalog.js`, `plz.js`, `score.js`, `score-node.js`, `fahrzeit.js`, `anleitung.md`.

## Prüfen

```
node tools/score-node.js app <datenordner> 60   # Datenordner: vehicles/*.json, config/params.json, config/profile.json
node tools/fahrzeit.js app 4051 "Liestal BL" 8001
```

PLZ-Daten: Amtliches Ortschaftenverzeichnis der Schweiz, © swisstopo.
