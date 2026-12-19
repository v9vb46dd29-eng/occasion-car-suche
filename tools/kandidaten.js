#!/usr/bin/env node
/* Occasion-Suche: neue Kandidaten aus den Listen dieses Laufs auswählen, mit denselben Filtern wie das Dashboard.
   Aufruf: node kandidaten.js <app-ordner> <datenordner> <rows.json> [weitere rows.json …] [--max 20] [--pending 30]
   <datenordner>: vehicles/*.json, config/params.json, config/profile.json, marks/*.json (wie score-node.js).
   <rows.json>: Ausgabe von as24.js liste ({rows:[…]}) oder eigene Zeilen derselben Form
     {id, model, title, price, km, ez:"YYYY-MM", fuel, gear, zip, loc, kombi}.
   --max: neue Inserate, die in diesem Lauf noch geöffnet werden dürfen (20 minus bereits geöffnete).
   Ausgabe (stdout, JSON): {n, offen:[…] (jetzt öffnen: zuerst sichere nach Nähe, dann unsichere mit Feld `pruefen`),
     pendingOpen:[{id,url,model}] (nächster Lauf), unsicher:[…], wiederAktiv:[ids], verworfen:{Grund:Anzahl}}
   Bekannte Fahrzeuge sind keine Kandidaten; entfernte, die wieder in einer Liste stehen, kommen in `wiederAktiv`.
   Liest nur, schreibt nichts. */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var args = process.argv.slice(2), MAX = 20, PEND = 30, files = [];
for (var i = 0; i < args.length; i++) {
  if (args[i] === "--max") MAX = Number(args[++i]); else if (args[i] === "--pending") PEND = Number(args[++i]); else files.push(args[i]);
}
if (!(MAX >= 0) || !(PEND >= 0)) { console.error("--max/--pending: Zahl ab 0 erwartet"); process.exit(2); }
var appDir = files.shift(), dir = files.shift();
if (!appDir || !dir || !files.length) { console.error("Aufruf: node kandidaten.js <app-ordner> <datenordner> <rows.json> [weitere …] [--max 20] [--pending 30]"); process.exit(2); }
function readJson(p) { var o; try { o = JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) { console.error("Ungültiges JSON: " + p); process.exit(3); }
  return o && o.data && typeof o.data === "object" && !Array.isArray(o.data) && !("price" in o) ? o.data : o; }
function readDir(d) { var out = {}; if (!fs.existsSync(d)) return out;
  fs.readdirSync(d).filter(function (f) { return /\.json$/.test(f); }).forEach(function (f) { out[f.replace(/\.json$/, "")] = readJson(path.join(d, f)); }); return out; }
function opt(p) { return fs.existsSync(p) ? readJson(p) : null; }

var vehicles = readDir(path.join(dir, "vehicles")), marks = readDir(path.join(dir, "marks"));
var savedParams = opt(path.join(dir, "config", "params.json")), profile = opt(path.join(dir, "config", "profile.json"));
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

/* Varianten nach Titel: Länge bzw. Personenwagen-Version (siehe `find` im Katalog) */
var MUSS = {
  "caddy-maxi": /maxi/i, "berlingo-xl": /\bxl\b/i, "rifter-long": /\blong\b|\blang\b|\bl2\b/i, "combo-life-xl": /\bxl\b/i,
  "grand-kangoo": /grand\s*kangoo/i, "proace-city-verso-l": /\blong\b|\blang\b|\bl2\b|verso\s+l\b/i, "citan-tourer-lang": /\blang\b|\blong\b|\bxl\b/i,
  "grand-c-max": /grand/i, "grand-scenic": /grand/i, "grand-c4-spacetourer": /grand/i, "grand-tourneo-connect": /grand/i,
  "prius-plus": /prius\s*(\+|plus)/i, "e-nv200-evalia": /evalia|7[\s-]*(pl|sitz)/i
};
var NICHT = { "zafira-tourer": /\blife\b/i }; // Zafira C heisst ab 2016 nur «Zafira»; zu alte fallen über das Alter weg
var NUTZ = /kastenwagen|\bkasten\b|cargo|nutzfahrzeug|lieferwagen|\bexpress\b|\bpartner\b|transit connect|\bvan\b/i;
var KOMBI = /combi|variant|kombi|touring|sports? ?tourer|sportstourer|grand ?tour|\bsw\b|station ?wagon|sports?wagon|sportwagon|turnier|\bwagon\b|break|estate|\bst\b(?![ -]?line)/i; // wie as24.js
var IMMER_KOMBI = { v60: 1, v90: 1, outback: 1 };
var KLEIN_SUV_MAX = 60; // Kompakt-SUVs nur bis 60 Minuten ab Wohnort (ohne Wohnort: alle)

function num(x) { if (x == null || x === "") return null; var v = typeof x === "number" ? x : Number(String(x).replace(/['’\s]/g, "").replace(/[^\d.]/g, "")); return isFinite(v) && v > 0 ? v : null; }
function gearOf(g) { g = String(g || ""); return /automat|dsg|cvt|edc|eat/i.test(g) ? "automat" : /manuell|schalt/i.test(g) ? "manuell" : null; }
var IGNOR = /^(Sitzzahl unbestätigt|Antrieb unklar|Getriebe unklar)$/;
var known = {}; Object.keys(vehicles).forEach(function (id) { known[id] = vehicles[id] && vehicles[id].status || "aktiv"; });
var seen = {}, abgelehnt = {}, cand = [], unsicher = [], wiederAktiv = [], verworfen = {};
var EZ_OK = /^\d{4}-(0[1-9]|1[0-2])$/;

files.forEach(function (f) {
  var o = readJson(f), rows = Array.isArray(o) ? o : (o.rows || []);
  rows.forEach(function (r) {
    var id = String(r.id || ""); if (!id || seen[id]) return; // dasselbe Inserat kann unter mehreren Modellschlüsseln stehen
    function weg(grund) { if (!abgelehnt[id]) verworfen[grund] = (verworfen[grund] || 0) + 1; abgelehnt[id] = 1; }
    if (known[id]) { seen[id] = 1; if (known[id] === "entfernt") wiederAktiv.push(id); return weg("schon erfasst"); }
    var t = String(r.title || ""), key = r.model;
    if (key === "tourneo-connect" && /grand/i.test(t)) key = "grand-tourneo-connect";
    var cls = CLS[key];
    if (MUSS[key] && !MUSS[key].test(t)) return weg("Variante zu klein oder anders (Titel)");
    if (NICHT[key] && NICHT[key].test(t)) return weg("Variante zu klein oder anders (Titel)");
    if (cls === "van" && NUTZ.test(t)) return weg("Nutzfahrzeug-Version (Titel)");
    var istKombi = r.kombi != null ? r.kombi : !!(IMMER_KOMBI[key] || KOMBI.test(t));
    if (cls === "kombi" && istKombi === false) return weg("keine Kombi-Karosserie (Titel)");
    var price = num(r.price), km = num(r.km), ez = EZ_OK.test(String(r.ez || "")) ? r.ez : null;
    var v = { id: id, model: key, title: t, price: price, km: km, ez: ez, fuel: r.fuel, gear: gearOf(r.gear), zip: r.zip, location: r.loc || r.location,
      seats: 99, platform: id.split("-")[0] };
    var why = S.reasons(v, p, true).filter(function (w) { return !IGNOR.test(w) && !(p.gear !== "alle" && !v.gear && /Getriebe/.test(w)); });
    var dm = S.driveMinOf(v), out = { id: id, model: key, title: t.slice(0, 80), price: price, km: km, ez: ez, loc: v.location || null, driveMin: dm == null ? null : Math.round(dm), url: r.url || null };
    var hart = why.filter(function (w) { return w !== "Preis fehlt" && w !== "Fahrzeit unbekannt"; });
    if (hart.length) return weg(hart[0].replace(/\d[\d'’]*/g, "…"));
    if (cls === "suv-kompakt" && HOME && dm != null && dm > KLEIN_SUV_MAX) return weg("Kompakt-SUV über 60 min");
    if (!ez) why.push("EZ fehlt");
    if (cls === "suv-kompakt" && HOME && dm == null && why.indexOf("Fahrzeit unbekannt") < 0) why.push("Fahrzeit unbekannt");
    seen[id] = 1;
    if (why.length) { out.pruefen = why.join(", "); unsicher.push(out); return; }
    cand.push(out);
  });
});
/* Ein Sortierschlüssel (transitiv): Fahrzeit plus 10 min je Rangstufe; ein Van gilt 10 min näher als ein Kombi oder SUV */
var RANG = { van: 0, kombi: 1, suv: 1, "suv-kompakt": 2 };
function rang(m) { var r = RANG[CLS[m]]; return r == null ? 1 : r; }
function schluessel(c) { return (c.driveMin == null ? 999 : c.driveMin) + rang(c.model) * 10; }
function nachSchluessel(a, b) { return schluessel(a) - schluessel(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); }
cand.sort(nachSchluessel);
var unsicherOffen = unsicher.filter(function (x) { return CLS[x.model] !== "suv-kompakt"; }).sort(nachSchluessel);
var alle = cand.concat(unsicherOffen), offen = alle.slice(0, MAX);
var rest = alle.slice(MAX).concat(unsicher.filter(function (x) { return CLS[x.model] === "suv-kompakt"; }));
process.stdout.write(JSON.stringify({ n: cand.length, offen: offen,
  pendingOpen: rest.slice(0, PEND).map(function (x) { return { id: x.id, url: x.url, model: x.model }; }),
  unsicher: unsicher, wiederAktiv: wiederAktiv, verworfen: verworfen,
  regel: "neu, alle Filter erfüllt, Variante laut Titel passend; nahe zuerst (Van 10 min Vorsprung); danach unsichere Zeilen (Preis, Ort oder EZ fehlt)" }, null, 1) + "\n");
