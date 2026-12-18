#!/usr/bin/env node
/* Occasion-Suche: Firecrawl ohne Connector, direkt über die API (api.firecrawl.dev).
   Der Schlüssel liegt als Netzwerk-Secret in der Cloud-Umgebung (Host api.firecrawl.dev, Header Authorization, Bearer);
   der Proxy setzt ihn ein, dieses Skript sendet nur einen Platzhalter. Alternativ Umgebungsvariable FIRECRAWL_API_KEY.
   Die Regeln der Anleitung sind hier fest eingebaut: nur markdown, proxy "basic", maxAge 0, kein json-Format, keine Stealth-Proxys.

   Aufruf:
     node fc.js credits                         verbleibende Credits des Firecrawl-Kontos
     node fc.js <art> <url> <ausgabe.json>      eine Seite laden und als JSON speichern (1 Credit)
   Arten:
     liste     AutoScout24-Liste (schlank: h2, Inseratlinks, p, span)
     inserat   Inseratseite (ohne Links und Bilder)
     h1        Verfügbarkeitsprüfung (nur h1)
     comparis  comparis-Liste oder -Inserat
     tutti     tutti-Liste (h1–h3)
   Ausgabe auf stdout: eine Zeile JSON {ok, art, status, credits, bytes, datei} bzw. {ok:false, fehler}.
   Antwortet die Zielseite mit Status 400 oder höher (z.B. 404, Inserat weg), wird die Datei trotzdem geschrieben, aber ok:false und Exit 1.
   Exit 0 = ok, 1 = Fehler der Seite, des Netzes oder von Firecrawl, 2 = Aufruf falsch, 3 = Schlüssel fehlt oder ungültig, 4 = Credits aufgebraucht. */
"use strict";
var fs = require("fs"), cp = require("child_process"), os = require("os"), path = require("path");
var API = "https://api.firecrawl.dev/v2";
var NO_MEDIA = ["img", "picture", "svg", "nav", "footer", "button"];
var ARTEN = {
  liste:    { onlyMainContent: true, includeTags: ["h2", "a[href*='/de/d/']", "p", "span"], excludeTags: NO_MEDIA },
  inserat:  { onlyMainContent: true, excludeTags: NO_MEDIA.concat(["a"]) },
  h1:       { onlyMainContent: true, includeTags: ["h1"] },
  comparis: { onlyMainContent: true, excludeTags: NO_MEDIA },
  tutti:    { onlyMainContent: true, includeTags: ["h1", "h2", "h3"], excludeTags: NO_MEDIA.concat(["aside"]) }
};

function out(o, code) { process.stdout.write(JSON.stringify(o) + "\n"); process.exit(code); }
function curl(method, url, body) {
  var key = process.env.FIRECRAWL_API_KEY || "fc-platzhalter-proxy-setzt-den-schluessel";
  // Kopfzeile über eine Datei (Rechte 600), damit ein echter Schlüssel nicht in der Prozessliste steht
  var hdr = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "fc-")), "h");
  fs.writeFileSync(hdr, "Authorization: Bearer " + key + "\n", { mode: 0o600 });
  var args = ["-sS", "-X", method, url, "-H", "@" + hdr, "-H", "Content-Type: application/json",
    "--max-time", "120", "-w", "\n%{http_code}"];
  if (body) args.push("--data-binary", "@-");
  var r = cp.spawnSync("curl", args, { input: body ? JSON.stringify(body) : undefined, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  try { fs.rmSync(path.dirname(hdr), { recursive: true, force: true }); } catch (e) { /* egal */ }
  if (r.error) out({ ok: false, fehler: "curl nicht ausführbar: " + r.error.message }, 1);
  var text = r.stdout || "", i = text.lastIndexOf("\n"), http = Number(text.slice(i + 1)), raw = text.slice(0, i);
  if (!http) out({ ok: false, fehler: "keine Antwort von Firecrawl (Netz/Proxy): " + String(r.stderr || "").trim().slice(0, 300) }, 1);
  var json = null; try { json = JSON.parse(raw); } catch (e) { /* unten behandelt */ }
  var fcAuth = json && /unauthori[sz]ed|invalid (api )?(key|token)|api key/i.test(String(json.error || json.message || ""));
  if (http === 403 && !json) out({ ok: false, http: 403, fehler: "Zugriff verweigert, vermutlich vom Netz-Proxy: api.firecrawl.dev ist in dieser Cloud-Umgebung nicht erlaubt. " + raw.slice(0, 200) }, 1);
  if (http === 401 || (http === 403 && fcAuth)) out({ ok: false, http: http, fehler: "Firecrawl-Schlüssel fehlt oder ist ungültig. In der Cloud-Umgebung unter Network secrets für den Host api.firecrawl.dev eintragen (Header Authorization, Bearer) und eine neue Sitzung starten." }, 3);
  if (http === 402) out({ ok: false, http: http, fehler: "Firecrawl-Credits aufgebraucht (402)." }, 4);
  if (!json) out({ ok: false, http: http, fehler: "Antwort ist kein JSON: " + raw.slice(0, 300) }, 1);
  if (http >= 400 || json.success === false) out({ ok: false, http: http, fehler: String(json.error || json.message || "Fehler " + http).slice(0, 300) }, /credit|payment|upgrade/i.test(String(json.error || "")) ? 4 : 1);
  return json;
}

var art = process.argv[2];
if (art === "credits") {
  var c = curl("GET", API + "/team/credit-usage");
  var d = c.data || c;
  if (d.remainingCredits == null && d.remaining_credits == null) out({ ok: false, fehler: "Antwort ohne Restcredits: " + JSON.stringify(d).slice(0, 200) }, 1);
  out({ ok: true, credits: d.remainingCredits != null ? d.remainingCredits : d.remaining_credits, planCredits: d.planCredits != null ? d.planCredits : null, periodEnd: d.billingPeriodEnd || null }, 0);
}
var url = process.argv[3], datei = process.argv[4];
if (!ARTEN[art] || !/^https:\/\//.test(url || "") || !datei) {
  console.error("Aufruf: node fc.js credits | node fc.js <" + Object.keys(ARTEN).join("|") + "> <https-url> <ausgabe.json>");
  process.exit(2);
}
var body = Object.assign({ url: url, formats: ["markdown"], maxAge: 0, proxy: "basic" }, ARTEN[art]);
var res = curl("POST", API + "/scrape", body);
var data = res.data || {};
fs.writeFileSync(datei, JSON.stringify({ markdown: data.markdown || "", metadata: data.metadata || {} }));
var meta = data.metadata || {};
var bad = Number(meta.statusCode) >= 400;
out({ ok: !bad, art: art, status: meta.statusCode || null, credits: meta.creditsUsed != null ? meta.creditsUsed : 1, bytes: (data.markdown || "").length, datei: datei }, bad ? 1 : 0);
