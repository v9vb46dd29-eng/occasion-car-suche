# Occasion-Suche einrichten

Du bekommst ein eigenes Dashboard in claude.ai, das jede Woche passende Occasionen sucht und bewertet: Vans, SUVs oder Kombis, mit Fahrzeit ab deinem Wohnort. Dauer: etwa 20 Minuten. Programmierkenntnisse brauchst du keine.

## Was du brauchst

- Ein Claude-Abo, das Claude Code und geplante Aufgaben enthält.
- Für Push-Mitteilungen: die Claude-App auf dem Handy, mit demselben Konto angemeldet.
- Ein Gratiskonto bei Firecrawl. Damit liest die Suche die Inserate. Der Gratisplan reicht: Er gibt 1'000 Credits pro Monat, die Suche braucht standardmässig höchstens 500 davon. Ein Credit entspricht etwa einer gelesenen Seite.

## 1. Firecrawl-Schlüssel holen (5 Minuten)

1. Auf firecrawl.dev ein Konto anlegen (Gratisplan, keine Kreditkarte).
2. Im Dashboard von Firecrawl unter «API Keys» den Schlüssel kopieren. Er beginnt mit `fc-`.
3. Den Schlüssel nirgends einfügen ausser in Schritt 3. Nicht in den Chat mit Claude.

## 2. Einrichtung starten (5 Minuten)

1. claude.ai öffnen, links «Code» wählen und eine neue Sitzung starten. Ein Repository brauchst du nicht.
2. Den ganzen Text unter der Linie in [PROMPT.md](PROMPT.md) kopieren und als erste Nachricht senden.
3. Claude legt das Dashboard und eine eigene Cloud-Umgebung «Occasion-Suche» an. Fragt die App, ob Claude das darf: zustimmen.

## 3. Schlüssel hinterlegen (3 Minuten)

Claude zeigt dir ein Formular oder diese Anleitung. Den Schlüssel gibst du nur dort ein, nie im Chat:

1. Oben in der Sitzung das Menü der Cloud-Umgebung öffnen, «Occasion-Suche» wählen, dann «Bearbeiten».
2. Unter **Network secrets** (die Beschriftungen sind englisch) einen Eintrag anlegen:

   | Feld | Eingabe |
   |---|---|
   | Host | `api.firecrawl.dev` |
   | Header | `Authorization` |
   | Prefix | `Bearer` |
   | Value | dein Schlüssel `fc-…` |

3. Speichern und Claude «erledigt» schreiben.

Der Schlüssel bleibt in deiner Umgebung. Claude sieht ihn nicht, und er landet in keiner Datei.

## 4. Profil anlegen (5 Minuten)

1. Den Link zum Dashboard öffnen, den Claude am Schluss nennt.
2. Im Tab «Filter» unter «Profil»: Postleitzahl, Fahrzeugklassen, Nutzung und «Firecrawl-Credits pro Monat» eintragen, dann «Profil anlegen».
3. Bei «Filter» Preis, Alter und km nach Wunsch einstellen und speichern.

## 5. Erste Suche

Im Tab «Suche» auf «Jetzt suchen» tippen oder bis Samstag warten. Ein Lauf dauert je nach Budget etwa 15 bis 60 Minuten. Danach stehen die Autos im Tab «Autos». Kommt ein neues Auto unter die besten 3 oder wird ein gemerktes Auto günstiger, erhältst du eine Push-Mitteilung der Claude-App auf dem Handy.

## Wenn etwas nicht klappt

| Meldung | Abhilfe |
|---|---|
| «Firecrawl-Schlüssel fehlt oder ist ungültig» | Schritt 3 prüfen (Host genau `api.firecrawl.dev`, Präfix `Bearer`). Dann eine neue Sitzung in der Umgebung «Occasion-Suche» starten und den Prompt nochmals einfügen. Er ergänzt nur, was fehlt. |
| «Firecrawl-Credits aufgebraucht» | Bis zum nächsten Monat warten oder im Profil weniger Credits pro Monat eintragen. |
| Im Tab «Suche» steht «nicht gefunden» | Die geplante Aufgabe wurde gelöscht. Prompt in einer neuen Sitzung nochmals einfügen. |
| Ein Lauf meldet «Monatsbudget erreicht» | Das Budget im Profil ist für diesen Monat verbraucht. Kein Fehler. |

Die Vorlage ändert sich mit der Zeit. Für die neuste Fassung den Prompt in einer neuen Sitzung nochmals einfügen: Er aktualisiert das Dashboard und lässt deine Daten stehen.
