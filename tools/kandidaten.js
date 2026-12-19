#!/usr/bin/env node
/* Occasion-Suche: neue Kandidaten aus den Listen dieses Laufs auswählen, mit denselben Filtern wie das Dashboard.
   Aufruf: node kandidaten.js <app-ordner> <datenordner> <rows.json> [weitere rows.json …] [--max 20] [--pending 30]
   <datenordner>: vehicles/*.json, config/params.json, config/profile.json, marks/*.json (wie score-node.js).
   <rows.json>: Ausgabe von as24.js liste ({rows:[…]}) oder eigene Zeilen derselben Form
     {id, model, title, price, km, ez:"YYYY-MM", fuel, gear, zip, loc, kombi}.
   Ausgabe (stdout, JSON): {offen:[…] (jetzt öffnen, nahe zuerst), pendingOpen:[ids] (nächster Lauf), unsicher:[…], verworfen:{Grund:Anzahl}, n}
   Bereits bekannte Fahrzeuge (jeder Status) sind keine Kandidaten. Liest nur, schreibt nichts. */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var args = process.argv.slice(2), MAX = 20, PEND = 30, files = [];
for (var i = 0; i < args.length; i++) {
  if (args[i] === "--max") MAX = Number(args[++i]); else if (args[i] === "--pending") PEND = Number(args[++i]); else files.push(args[i]);
}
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
var S = vm.runInContext("({reasons:reasons,state:state,DEFAULTS:DEFAULTS,applyProfile:applyProfile,driveMinOf:driveMinOf,KATALOG:KATALOG})", ctx);
S.applyProfile(profile);
var p = Object.assign(JSON.parse(JSON.stringify(S.DEFAULTS)), savedParams || {});
if (!p.platforms) p.platforms = ["autoscout24", "comparis", "tutti", "ricardo", "autolina", "auto24", "carforyou"];
S.state.params = p; S.state.marks = marks;
var CLS = {}; S.KATALOG.forEach(function (m) { CLS[m.key] = m.cls; });

/* Varianten nach Titel: Länge bzw. Personenwagen-Version (siehe `find` im Katalog) */
var MUSS = {
  "caddy-maxi": /maxi/i, "berlingo-xl": /\bxl\b/i, "rifter-long": /long|\blang\b|\bl2\b/i, "combo-life-xl": /\bxl\b/i,
  "grand-kangoo": /grand/i, "proace-city-verso-l": /long|\blang\b|\bl2?\b/i, "citan-tourer-lang": /lang|long|\bxl\b/i,
  "grand-c-max": /grand/i, "grand-scenic": /grand/i, "grand-c4-spacetourer": /grand/i, "grand-tourneo-connect": /grand/i,
  "prius-plus": /prius\s*(\+|plus)/i, "zafira-tourer": /tourer/i, "e-nv200-evalia": /evalia/i
};
var NICHT = { "zafira-tourer": /\blife\b/i, "tourneo-connect": /grand/i };
var NUTZ = /kastenwagen|\bkasten\b|cargo|nutzfahrzeug|lieferwagen|\bexpress\b|\bpartner\b|transit connect|\bvan\b/i;
var KLEIN_SUV_MAX = 60; // Kompakt-SUVs nur bis 60 Minuten ab Wohnort (ohne Wohnort: alle)

function gearOf(g) { g = String(g || ""); return /automat|dsg|cvt|edc|eat/i.test(g) ? "automat" : /manuell|schalt/i.test(g) ? "manuell" : null; }
var IGNOR = /^(Sitzzahl unbestätigt|Antrieb unklar|Getriebe unklar)$/;
var known = {}; Object.keys(vehicles).forEach(function (id) { known[id] = 1; });
var seen = {}, cand = [], unsicher = [], verworfen = {};
function weg(grund) { verworfen[grund] = (verworfen[grund] || 0) + 1; }

files.forEach(function (f) {
  var o = readJson(f), rows = Array.isArray(o) ? o : (o.rows || []);
  rows.forEach(function (r) {
    var id = String(r.id || ""); if (!id || seen[id]) return; seen[id] = 1;
    if (known[id]) return weg("schon erfasst");
    var t = String(r.title || ""), key = r.model;
    if (key === "tourneo-connect" && /grand/i.test(t)) key = "grand-tourneo-connect";
    var cls = CLS[key];
    if (MUSS[key] && !MUSS[key].test(t)) return weg("Variante zu klein oder anders (Titel)");
    if (NICHT[key] && NICHT[key].test(t)) return weg("Variante zu klein oder anders (Titel)");
    if (cls !== "suv" && cls !== "suv-kompakt" && NUTZ.test(t)) return weg("Nutzfahrzeug-Version (Titel)");
    if (cls === "kombi" && r.kombi === false) return weg("keine Kombi-Karosserie (Titel)");
    var v = { id: id, model: key, title: t, price: r.price, km: r.km, ez: r.ez, fuel: r.fuel, gear: gearOf(r.gear), zip: r.zip, location: r.loc || r.location,
      seats: 99, platform: id.split("-")[0] };
    var why = S.reasons(v, p, true).filter(function (w) { return !IGNOR.test(w) && !(p.gear !== "alle" && !v.gear && /Getriebe/.test(w)); });
    var dm = S.driveMinOf(v), out = { id: id, model: key, title: t.slice(0, 80), price: r.price, km: r.km, ez: r.ez, loc: v.location || null, driveMin: dm == null ? null : Math.round(dm), url: r.url || null };
    var hart = why.filter(function (w) { return w !== "Preis fehlt" && w !== "Fahrzeit unbekannt"; });
    if (hart.length) return weg(hart[0].replace(/\d[\d'’]*/g, "…"));
    if (cls === "suv-kompakt" && profile && dm != null && dm > KLEIN_SUV_MAX) return weg("Kompakt-SUV über 60 min");
    if (why.length) { out.offen = why.join(", "); unsicher.push(out); return; }
    cand.push(out);
  });
});
var RANG = { van: 0, kombi: 1, suv: 1, "suv-kompakt": 2 };
cand.sort(function (a, b) { var da = a.driveMin == null ? 999 : a.driveMin, db = b.driveMin == null ? 999 : b.driveMin;
  return Math.abs(da - db) > 10 ? da - db : ((RANG[CLS[a.model]] || 1) - (RANG[CLS[b.model]] || 1)) || da - db; });
var offen = cand.slice(0, MAX), rest = cand.slice(MAX).concat(unsicher);
process.stdout.write(JSON.stringify({ n: cand.length, offen: offen, pendingOpen: rest.slice(0, PEND).map(function (x) { return x.id; }),
  unsicher: unsicher, verworfen: verworfen, regel: "neu, alle Filter erfüllt, Variante laut Titel passend; nahe zuerst, Vans vor SUVs bei ähnlicher Fahrzeit" }, null, 1) + "\n");
