#!/usr/bin/env node
/* Occasion-Suche: neue Kandidaten aus den Listen dieses Laufs auswählen, mit denselben Filtern wie das Dashboard.
   Aufruf: node kandidaten.js <app-ordner> <datenordner> <rows.json> [weitere rows.json …] [--max 20] [--pending 30] [--skip id1,id2]
   <datenordner>: vehicles/*.json, config/params.json, config/profile.json, marks/*.json (wie score-node.js).
   <rows.json>: Ausgabe von as24.js liste ({rows:[…]}) oder eigene Zeilen derselben Form
     {id, model, title, price, km, ez:"YYYY-MM", fuel, gear, zip, loc, kombi}.
   --max: neue Inserate, die in diesem Lauf noch geöffnet werden dürfen (20 minus bereits geöffnete).
   --skip: IDs, die in diesem Lauf schon geöffnet wurden (komma-getrennt); sie erscheinen nirgends.
   Exit: 0 ok, 2 Aufruf falsch (auch: Zeilendatei fehlt), 3 Datenordner oder App-Datei fehlt bzw. ungültiges JSON.
   Ausgabe (stdout, JSON): {n, offen:[…] (jetzt öffnen: zuerst sichere nach Nähe, dann unsichere mit Feld `pruefen`),
     pendingOpen:[{id,url,model[,spaet]}] (später), unsicher:[…], wiederAktiv:[ids], verworfen:{Grund:Anzahl}, params:"gespeichert"|"Standard"}
   Bekannte Fahrzeuge sind keine Kandidaten; entfernte, die wieder in einer Liste stehen, kommen in `wiederAktiv`.
   Liest nur, schreibt nichts. */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var args = process.argv.slice(2), MAX = 20, PEND = 30, files = [], SKIP = {};
for (var i = 0; i < args.length; i++) {
  var a = args[i], m = /^(--max|--pending|--skip)=(.*)$/.exec(a), val = m ? m[2] : null; if (m) a = m[1];
  if (a === "--max" || a === "--pending" || a === "--skip") { if (val == null) val = args[++i];
    if (val == null || /^-/.test(val) || /\.json$/i.test(val)) { console.error(a + ": Wert fehlt (z.B. " + a + " 20 bzw. --skip id1,id2)"); process.exit(2); }
    if (a === "--skip") String(val || "").split(",").forEach(function (x) { if (x.trim()) SKIP[x.trim()] = 1; });
    else { var n = /^\d+$/.test(String(val)) ? Number(val) : NaN; if (a === "--max") MAX = n; else PEND = n; } }
  else if (/^-/.test(a)) { console.error("Unbekannte Option: " + a + " (erlaubt: --max, --pending, --skip)"); process.exit(2); }
  else files.push(args[i]);
}
if (!(MAX >= 0) || !(PEND >= 0)) { console.error("--max/--pending: ganze Zahl ab 0 erwartet"); process.exit(2); }
var appDir = files.shift(), dir = files.shift();
if (!appDir || !dir || !files.length) { console.error("Aufruf: node kandidaten.js <app-ordner> <datenordner> <rows.json> [weitere …] [--max 20] [--pending 30] [--skip id1,id2]"); process.exit(2); }
files.forEach(function (f) { if (!fs.existsSync(f)) { console.error("Zeilendatei fehlt: " + f); process.exit(2); } });
function readJson(p) { var o; try { o = JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) { console.error("Ungültiges JSON: " + p); process.exit(3); }
  return o && o.data && typeof o.data === "object" && !Array.isArray(o.data) && !("price" in o) ? o.data : o; }
function readDir(d) { var out = {}; if (!fs.existsSync(d)) return out;
  fs.readdirSync(d).filter(function (f) { return /\.json$/.test(f); }).forEach(function (f) { out[f.replace(/\.json$/, "")] = readJson(path.join(d, f)); }); return out; }
function opt(p) { return fs.existsSync(p) ? readJson(p) : null; }

if (!fs.existsSync(path.join(dir, "vehicles")) && !fs.existsSync(path.join(dir, "config", "profile.json"))) {
  console.error("Datenordner unvollständig (weder vehicles/ noch config/profile.json): " + dir); process.exit(3); }
var vehicles = readDir(path.join(dir, "vehicles")), marks = readDir(path.join(dir, "marks"));
var savedParams = opt(path.join(dir, "config", "params.json")), profile = opt(path.join(dir, "config", "profile.json"));
if (!savedParams) console.error("Warnung: config/params.json fehlt, es gelten die Standardfilter. Prüfen, ob config/params wirklich fehlt.");
var ctx = vm.createContext({ console: console });
["katalog.js", "plz.js", "score.js"].forEach(function (f) {
  var file = path.join(appDir, f);
  if (!fs.existsSync(file)) { console.error("Datei fehlt: " + file); process.exit(3); }
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: f });
});
var S = vm.runInContext("({reasons:reasons,state:state,DEFAULTS:DEFAULTS,applyProfile:applyProfile,driveMinOf:driveMinOf,homeZip:homeZip,KATALOG:KATALOG})", ctx);
S.applyProfile(profile);
var p = Object.assign(JSON.parse(JSON.stringify(S.DEFAULTS)), savedParams || {});
if (!p.platforms) p.platforms = ["autoscout24", "comparis", "tutti", "ricardo", "autolina", "auto24", "carforyou"];
S.state.params = p; S.state.marks = marks;
var HOME = !!S.homeZip();
var CLS = {}; S.KATALOG.forEach(function (m) { CLS[m.key] = m.cls; });

/* Varianten nach Titel (siehe `find` im Katalog). Mehrere Schlüssel teilen sich eine AutoScout24-Liste (z.B. caddy und caddy-maxi).
   Nennt der Titel das Modell, fehlt aber das Variantenwort: verwerfen. Nennt er das Modell nicht (z.B. «VW 1.4 TSI Family») oder fehlt er: unsicher.
   grand-c-max und grand-scenic haben eigene Listen, dort genügt die Liste. */
var VARIANTE = {
  "caddy-maxi": [/caddy/i, /maxi/i],
  "berlingo-xl": [/berlingo/i, /\bxl\b/i],
  "rifter-long": [/rifter/i, /\blong\b|\blang\b|\bl2\b/i],
  "combo-life-xl": [/combo/i, /\bxl\b/i],
  "grand-kangoo": [/kangoo/i, /\b(grand|gr\.?|gd)[\s.-]*kangoo/i],
  /* Funktionen geben true (passt), false (verwerfen) oder null (unklar, prüfen) zurück */
  "proace-city-verso-l": [/proace/i, function (t) { if (!/verso/i.test(t) || /\bl1\b/i.test(t)) return false;
    if (/\b(l2|long|lang|lwb)\b/i.test(t) || /(?<![\d.,]\s?)\bL\b/.test(t)) return true; return /\bL\b/i.test(t) ? null : false; }],
  "citan-tourer-lang": [/citan/i, function (t) { if (!/tourer|kombi/i.test(t)) return false;
    if (/extralang|\bel\b|long|\bxl\b/i.test(t)) return true; return /lang/i.test(t) ? null : false; }],
  "grand-c4-spacetourer": [/c4/i, /\bgr(and|d|\.)/i],
  "grand-tourneo-connect": [/tourneo/i, /\bgr(and|d|\.)/i],
  "prius-plus": [/prius/i, /prius[\s-]*(\+|plus)/i],
  "e-nv200-evalia": [/nv\s?200/i, /evalia|7[\s-]*(pl|sitz)/i]
};
var NICHT = { "zafira-tourer": /\blife\b/i }; // Zafira C heisst ab 2016 nur «Zafira»; zu alte fallen über das Alter weg
var NUTZ = /kastenwagen|\bkasten\b|cargo|nutzfahrzeug|lieferwagen/i;
/* «Van», «Express», «Partner», «Transit Connect» heissen nur bei Modellen mit Nutzfahrzeug-Version die Kastenwagen (Touran … Van ist ein Personenwagen) */
var NUTZ_MODELL = /caddy|berlingo|rifter|combo|kangoo|proace|citan|tourneo|nv200/, NUTZ_NAME = /\bexpress\b|\bpartner\b|transit connect|\bvan\b/i;
var KOMBI = /combi|variant|kombi|touring|sports? ?tourer|sportstourer|grand ?tour|\bsw\b|station ?wagon|sports?wagon|sportwagon|turnier|\bwagon\b|break|estate|\bst\b(?![ -]?line)/i; // wie as24.js
var IMMER_KOMBI = { v60: 1, v90: 1, outback: 1 };
var KLEIN_SUV_MAX = 60; // Kompakt-SUVs nur bis 60 Minuten ab Wohnort (ohne Wohnort: alle)

/* Zahlen aus Text: «19'900», «24.900», «180 000», «CHF 19'900.–»; Trenner nur vor genau drei Ziffern */
function num(x) { if (x == null || x === "") return null; if (typeof x === "number") return isFinite(x) && x > 0 ? x : null;
  var mm = String(x).match(/\d[\d.'’\s,]*/); if (!mm) return null; // erste Zahl, Präfix wie «Fr.» oder «ca.» ignorieren
  var t = mm[0].trim().replace(/[.'’\s,](?=\d{3}(?!\d))/g, "").replace(",", ".").replace(/[^\d.]/g, "").replace(/\.$/, "");
  var v = Number(t); return t && isFinite(v) && v > 0 ? v : null; }
function gearOf(g) { g = String(g || ""); return /automat|dsg|cvt|edc|eat/i.test(g) ? "automat" : /manuell|manual|schalt/i.test(g) ? "manuell" : null; }
function test(r, t) { return typeof r === "function" ? r(t) : r.test(t); }
function ohneAkzent(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
/* Modellwort aus dem AutoScout24-Pfad (octavia, 308, 6 → «Mazda 6»), für die Kombi-Regel */
var MODELLWORT = {}; S.KATALOG.forEach(function (m) { if (!m.as24) return; var w = String(m.as24[1]).replace(/-/g, "[\\s-]?");
  MODELLWORT[m.key] = new RegExp(/^\d+$/.test(w) ? m.as24[0] + "[\\s-]?" + w + "\\b" : "(^|[^a-z0-9])" + w + "($|[^a-z0-9])", "i"); });
var IGNOR = /^(Sitzzahl unbestätigt|Antrieb unklar|Getriebe unklar)$/;
var JAHR = new Date().getFullYear();
var known = {}, JETZT = Date.now();
Object.keys(vehicles).forEach(function (id) { var v = vehicles[id] || {}, st = v.status || "aktiv";
  if (st === "entfernt" && v.removedAt && JETZT - Date.parse(v.removedAt) > 60 * 864e5) return; // lange entfernt: wie neu
  known[id] = st; });
var seen = {}, abgelehnt = {}, cand = [], unsicher = [], wiederAktiv = [], verworfen = {};

files.forEach(function (f) {
  var o = readJson(f), rows = Array.isArray(o) ? o : (o && o.rows) || [];
  if (!rows.length) console.error("Warnung: keine Zeilen in " + f + " (erwartet {rows:[…]} von as24.js liste)");
  rows.forEach(function (r) {
    if (!r || typeof r !== "object") return;
    var id = String(r.id || ""); if (!id || seen[id] || SKIP[id]) return; // dasselbe Inserat kann unter mehreren Modellschlüsseln stehen
    function weg(grund) { if (!abgelehnt[id]) { verworfen[grund] = (verworfen[grund] || 0) + 1; abgelehnt[id] = grund; } }
    if (known[id]) { seen[id] = 1; if (known[id] === "entfernt") wiederAktiv.push(id); return weg("schon erfasst"); }
    var t = String(r.title || ""), key = r.model, pruef = [];
    if (key === "tourneo-connect" && /\bgr(and|d|\.)/i.test(t)) key = "grand-tourneo-connect";
    var cls = CLS[key], vr = VARIANTE[key];
    if (vr) { var vt = !t || !vr[0].test(t) ? null : test(vr[1], t);
      if (vt === false) return weg("Variante zu klein oder anders (Titel)"); if (vt == null) pruef.push("Variante laut Titel unklar"); }
    if (NICHT[key] && NICHT[key].test(t)) return weg("Variante zu klein oder anders (Titel)");
    if (cls === "van" && (NUTZ.test(t) || NUTZ_MODELL.test(key) && NUTZ_NAME.test(t))) return weg("Nutzfahrzeug-Version (Titel)");
    var istKombi = r.kombi != null ? r.kombi : !!(IMMER_KOMBI[key] || KOMBI.test(t));
    if (cls === "kombi" && istKombi === false) { var mw = MODELLWORT[key];
      if (t && mw && mw.test(ohneAkzent(t))) return weg("keine Kombi-Karosserie (Titel)"); pruef.push("Karosserie laut Titel unklar"); }
    var price = num(r.price), km = num(r.km), ezs = String(r.ez || "").trim().replace(/^(\d{1,2})[.\/](\d{4})$/, "$2-$1"), em = /^(\d{4})-(\d{1,2})$/.exec(ezs), ez = null;
    if (em && +em[2] >= 1 && +em[2] <= 12) ez = em[1] + "-" + ("0" + +em[2]).slice(-2);
    else if (em || /^\d{4}$/.test(ezs)) { // nur das Jahr bekannt
      var jahr = +ezs.slice(0, 4); if (p.maxAgeYears && JAHR - jahr - 1 > p.maxAgeYears) return weg("älter als … J.");
      pruef.push("EZ-Monat fehlt"); }
    else pruef.push("EZ fehlt");
    var v = { id: id, model: key, title: t, price: price, km: km, ez: ez, fuel: r.fuel, gear: gearOf(r.gear), zip: r.zip, location: r.loc || r.location,
      seats: 99, platform: id.split("-")[0] };
    var why = S.reasons(v, p, true).filter(function (w) { return !IGNOR.test(w) && !(p.gear !== "alle" && !v.gear && /Getriebe/.test(w)); });
    var dm = S.driveMinOf(v), out = { id: id, model: key, title: t.slice(0, 80), price: price, km: km, ez: ez, loc: v.location || null, driveMin: dm == null ? null : Math.round(dm), url: r.url || null };
    var hart = why.filter(function (w) { return w !== "Preis fehlt" && w !== "Fahrzeit unbekannt"; });
    if (hart.length) return weg(hart[0].replace(/ ab .*$/, "").replace(/\d[\d'’]*/g, "…"));
    if (cls === "suv-kompakt" && HOME && dm != null && dm > KLEIN_SUV_MAX) return weg("Kompakt-SUV über 60 min");
    if (HOME && dm == null && why.indexOf("Fahrzeit unbekannt") < 0) why.push("Ort fehlt");
    why = why.concat(pruef);
    seen[id] = 1;
    if (abgelehnt[id]) { var g = abgelehnt[id]; if (!--verworfen[g]) delete verworfen[g]; delete abgelehnt[id]; }
    if (why.length) { out.pruefen = why.join(", "); unsicher.push(out); return; }
    cand.push(out);
  });
});
/* Ein Sortierschlüssel (transitiv): Fahrzeit plus 10 min je Rangstufe; ein Van gilt 10 min näher als ein Kombi oder SUV */
var RANG = { van: 0, kombi: 1, suv: 1, "suv-kompakt": 2 };
function rang(m) { var r = RANG[CLS[m]]; return r == null ? 1 : r; }
function schluessel(c) { return (c.driveMin == null ? 999 : c.driveMin) + rang(c.model) * 10; }
function nachSchluessel(a, b) { return schluessel(a) - schluessel(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); }
/* Kompakt-SUVs ohne bekannte Fahrzeit nicht jetzt öffnen (Regel: nur bis 60 min), sondern spät vormerken */
function spaet(x) { return HOME && CLS[x.model] === "suv-kompakt" && x.driveMin == null; }
cand.sort(nachSchluessel); unsicher.sort(nachSchluessel);
var alle = cand.concat(unsicher.filter(function (x) { return !spaet(x); })), offen = alle.slice(0, MAX);
var rest = alle.slice(MAX).concat(unsicher.filter(spaet));
process.stdout.write(JSON.stringify({ n: cand.length, offen: offen,
  pendingOpen: rest.slice(0, PEND).map(function (x) { var e = { id: x.id, url: x.url, model: x.model }; if (spaet(x)) e.spaet = true; return e; }),
  unsicher: unsicher, wiederAktiv: wiederAktiv, verworfen: verworfen, params: savedParams ? "gespeichert" : "Standard",
  regel: "neu, alle Filter erfüllt, Variante laut Titel passend; nahe zuerst (Van 10 min vor Kombi und SUV, 20 min vor Kompakt-SUV); danach unsichere Zeilen (Preis, Ort, EZ, Variante oder Karosserie unklar)" }, null, 1) + "\n");
