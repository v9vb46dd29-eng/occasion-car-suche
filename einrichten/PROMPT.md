# Einrichtungs-Prompt

Diesen Text als erste Nachricht in eine neue Sitzung von Claude Code auf claude.ai einfügen (Anleitung für Menschen: [LIESMICH.md](LIESMICH.md)). Der Prompt ist wiederholbar: Läuft er ein zweites Mal, ergänzt er nur, was fehlt.

---

Richte für mich eine persönliche Occasion-Suche nach der Vorlage https://github.com/v9vb46dd29-eng/occasion-car-suche ein: ein Dashboard als Artifact mit Datenspeicher und eine wöchentliche geplante Aufgabe, die Inserate sucht. Arbeite die Schritte der Reihe nach ab. Antworte auf Deutsch mit Schweizer Rechtschreibung, kurz und ohne Fachjargon. Frag nur dort nach, wo ein Schritt es verlangt. Heisst ein genanntes Tool bei dir anders oder ist es nicht geladen, such es mit der Tool-Suche.

Regeln: Nie nach meinem Firecrawl-Schlüssel im Chat fragen und ihn nie in eine Datei, ein Artifact oder eine Umgebungsvariable schreiben. Nichts ins Vorlagen-Repo schreiben. Die Sammlung `marks` im Datenspeicher nie schreiben oder löschen. Für das Artifact «erstellt» oder «aktualisiert» sagen, nicht «veröffentlicht»; es bleibt privat.

1. **Vorlage holen.** Im Arbeitsordner der Sitzung (nicht in /tmp, sonst kann das Hochladen in Schritt 2 scheitern): `git clone --depth 1 --branch main https://github.com/v9vb46dd29-eng/occasion-car-suche os-vorlage` (gibt es den Ordner schon: `git -C os-vorlage pull`). Unten steht `<V>` für den absoluten Pfad dieses Ordners. Ohne Netz zu github.com: abbrechen und sagen, dass die Sitzung keinen Zugang zu GitHub hat.

2. **Dashboard.** Mit `list_artifacts` (query «Occasion-Suche») prüfen, ob ich schon eines habe. Wenn ja: dieses nehmen und mit `publish_files` (mode patch) auf die neuen Dateien aktualisieren. Vorher einmal `guide` mit topic «pages» lesen. Wenn nein: neu erstellen, Titel «Occasion-Suche», Icon «car». Die Dateien flach hochladen:

   | `as` | `path` |
   |---|---|
   | `index.html` | `<V>/app/index.html` |
   | `katalog.js` | `<V>/app/katalog.js` |
   | `plz.js` | `<V>/app/plz.js` |
   | `score.js` | `<V>/app/score.js` |
   | `score-node.js` | `<V>/tools/score-node.js` |
   | `fahrzeit.js` | `<V>/tools/fahrzeit.js` |
   | `fc.js` | `<V>/tools/fc.js` |
   | `as24.js` | `<V>/tools/as24.js` |
   | `kandidaten.js` | `<V>/tools/kandidaten.js` |
   | `anleitung.md` | `<V>/suche/ANLEITUNG.md` |

   Dann die Fähigkeiten setzen (`declare_capabilities`): `db` (leer), `user` (leer) und `mcp` mit dem Server «Claude Code Remote» und nur den Tools `list_triggers`, `update_trigger`, `fire_trigger`. Slug und Link des Dashboards merken.

3. **Cloud-Umgebung.** Mit `get_environment` die aktuelle Umgebung ansehen und mit `list_environments` prüfen, ob es schon eine Umgebung «Occasion-Suche» gibt. Wenn ja und sie erlaubt `api.firecrawl.dev`: dorthin wechseln, falls diese Sitzung nicht schon darin läuft (`switch_environment`). Sonst mit `create_environment` eine persönliche Umgebung «Occasion-Suche» anlegen: `allowed_hosts` `["api.firecrawl.dev", "github.com"]` (github.com, damit ein späterer Durchgang dieses Prompts die Vorlage holen kann), Paketquellen und MCP-Server erlaubt, kein Setup-Skript, `switch_session` «network_only». Die ID der Umgebung merken.

4. **Firecrawl-Schlüssel.** `node <V>/tools/fc.js credits` ausführen.
   - Exit 0: weiter mit Schritt 5.
   - Exit 3 (Schlüssel fehlt): `request_credential` für den Host `api.firecrawl.dev` aufrufen (Typ bearer, Anzeigename «Firecrawl»). Geht das nicht, mir genau das sagen: «Oben das Menü der Cloud-Umgebung öffnen, ‹Occasion-Suche› wählen, dann ‹Bearbeiten›. Unter Network secrets einen Eintrag anlegen: Host `api.firecrawl.dev`, Header `Authorization`, Präfix `Bearer`, Wert: dein Firecrawl-Schlüssel (beginnt mit `fc-`). Danach hier ‹erledigt› schreiben.» Dann warten. Nach meiner Antwort den Test wiederholen, bei Exit 3 nach einer Minute ein letztes Mal; schlägt er dann noch fehl, sagen, dass ich eine neue Sitzung in der Umgebung «Occasion-Suche» starten und diesen Prompt nochmals einfügen soll.
   - Anderer Fehler: die Meldung von `fc.js` in einem Satz weitergeben und hier anhalten.

5. **Wöchentliche Aufgabe.** Mit `list_triggers` prüfen, ob es schon eine Aufgabe «Occasion-Suche» gibt. Wenn ja: keine zweite anlegen, ihre ID nehmen und mit `update_trigger` nur den `prompt` auf den Text unten setzen (Zeitplan und ein/aus so lassen). Sonst mit `create_trigger` anlegen:
   - `name` «Occasion-Suche», `initiation` «human_request», `create_new_session_on_fire` true, `environment_id` die Umgebung aus Schritt 3, `notifications` `{"push": true}`, `connectors` [].
   - `cron_expression` `CRON_TZ=Europe/Zurich 47 5 * * 6` (samstags 05:47). Will ich einen anderen Tag, nur dann ändern.
   - `prompt`: der Text unter der Linie in `<V>/suche/AUFGABE.md`, mit `<ARTIFACT-URL>` ersetzt durch den Link aus Schritt 2.

6. **Verknüpfen.** Im Datenspeicher des Dashboards `config/automation` lesen. Fehlt es oder steht dort eine andere `triggerId`: `{"triggerId": "<ID aus Schritt 5>", "enabled": true}` schreiben. Sonst nichts ändern. Nichts weiter schreiben; das Profil lege ich im Dashboard selbst an.

7. **Abschluss.** Mir in höchstens fünf Zeilen sagen: Link zum Dashboard, wann die Suche läuft, und dass ich jetzt im Dashboard im Tab «Filter» unter «Profil» Postleitzahl, Fahrzeugklassen, Nutzung und «Firecrawl-Credits pro Monat» eintragen und speichern soll. Den ersten Lauf nicht selbst starten: Er kostet Credits. Ich starte ihn nach dem Profil im Tab «Suche» mit «Jetzt suchen» oder warte auf Samstag.
