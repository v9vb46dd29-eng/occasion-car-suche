# Occasion-Suche

Vorlage für persönliche Occasion-Suchen (Dashboard als Artifact plus wöchentlicher Suchlauf). Einstieg: `SPEC.md`.

- Öffentliches Repo: keine persönlichen Angaben (Namen, Wohnorte, Artifact-Links, Aufgaben-IDs, E-Mail). Vor jedem Push prüfen.
- Deutsch, Schweizer Rechtschreibung (kein ß), kurz.
- Eine Score-Logik für Dashboard und Suchlauf. Der Suchlauf schreibt nur Rohdaten.
- Firecrawl: Budget aus dem Profil, kein json-Format, keine Stealth-Proxys, kein Bezahlplan.
- Die Sammlung `marks` einer Instanz nie schreiben oder löschen. Bestehende Instanzen nur mit Freigabe ändern.
- Code-Review am Schluss mit dem Subagenten `code-improver`; seinen Memory-Block in `.claude/agent-memory/code-improver/` speichern und committen.
