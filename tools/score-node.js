#!/usr/bin/env node
/* Occasion-Suche: rechnet die Dashboard-Scores ausserhalb des Browsers nach.
   Lädt dieselben Dateien wie das Dashboard (app/katalog.js, app/plz.js, app/score.js), damit Lauf und Dashboard gleich rechnen.
   Aufruf: node tools/score-node.js <app-ordner> <datenordner> [schwelle] [neu-seit JJJJ-MM-TT]
   Datenordner wie von ArtifactData out_dir: vehicles/*.json, config/params.json, config/profile.json (optional), marks/*.json (optional).
   Ausgabe (JSON): {passing, threshold, hits:[{id,title,model,price,km,ez,location,driveMin,score,url,firstSeen}], top:[...], push:[...]}
   push = Fahrzeuge unter den besten 3 (angezeigter Score, Gleichstand mit Platz 3 zählt mit), deren firstSeen ab neu-seit liegt.
   priceDrops = gemerkte, aktive Fahrzeuge, deren Preis seit neu-seit gesunken ist (letzter Eintrag in priceHistory), mit alt, neu und Score.
   Ohne neu-seit sind push und priceDrops leer. Die Regel ist relativ, damit sie für jedes Profil und Budget gleich funktioniert. */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var appDir = process.argv[2], dir = process.argv[3], threshold = Number(process.argv[4] || 60), since = process.argv[5] || "", TOP = 3;
if (since && !/^\d{4}-\d{2}-\d{2}$/.test(since)) { console.error("neu-seit muss JJJJ-MM-TT sein: " + since); process.exit(2); }
if (!appDir || !dir) { console.error("Aufruf: node tools/score-node.js <app-ordner> <datenordner> [schwelle]"); process.exit(2); }
function readJson(p) { var o = JSON.parse(fs.readFileSync(p, "utf8")); return o && o.data && typeof o.data === "object" && !Array.isArray(o.data) && !("price" in o) ? o.data : o; }
function readDir(d) { var out = {}; if (!fs.existsSync(d)) return out;
  fs.readdirSync(d).filter(function (f) { return /\.json$/.test(f); }).forEach(function (f) { out[f.replace(/\.json$/, "")] = readJson(path.join(d, f)); }); return out; }
function opt(p) { return fs.existsSync(p) ? readJson(p) : null; }
if (!fs.existsSync(path.join(dir, "vehicles"))) { console.error("Ordner fehlt: " + path.join(dir, "vehicles")); process.exit(3); }
var vehicles = readDir(path.join(dir, "vehicles")), marks = readDir(path.join(dir, "marks"));
var savedParams = opt(path.join(dir, "config", "params.json")), profile = opt(path.join(dir, "config", "profile.json"));

var ctx = vm.createContext({ console: console });
["katalog.js", "plz.js", "score.js"].forEach(function (f) {
  var file = path.join(appDir, f);
  if (!fs.existsSync(file)) { console.error("Datei fehlt: " + file); process.exit(3); }
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: f });
});
var S = vm.runInContext("({score:score,reasons:reasons,minTcoOf:minTcoOf,state:state,DEFAULTS:DEFAULTS,applyProfile:applyProfile,driveMinOf:driveMinOf})", ctx);
S.applyProfile(profile);
var p = Object.assign(JSON.parse(JSON.stringify(S.DEFAULTS)), savedParams || {}); // DEFAULTS nach dem Profil
var vs = Object.keys(vehicles).map(function (id) { var v = Object.assign({}, vehicles[id]); v.id = id; return v; });
if (!savedParams || !savedParams.models) p.models = p.models || Array.from(new Set(vs.map(function (v) { return v.model; })));
if (!savedParams || !savedParams.platforms) p.platforms = p.platforms || Array.from(new Set(vs.map(function (v) { return v.platform; })));
S.state.params = p; S.state.marks = marks;
var minTco = S.minTcoOf(vs, p); // gleiche Referenz wie das Dashboard (unabhängig von der Ansicht)
var list = vs.filter(function (v) { return !S.reasons(v, p).length; }).map(function (v) {
  var s = S.score(v, { minTco: minTco });
  return { id: v.id, title: v.title, model: v.model, price: v.price, km: v.km, ez: v.ez, location: v.location, driveMin: S.driveMinOf(v), url: v.url, firstSeen: v.firstSeen || null,
    score: s.total == null ? null : Math.round(s.total * 10) / 10, shown: s.total == null ? null : Math.round(s.total), range: s.total == null ? [Math.round(s.base), Math.round(s.max)] : null };
}).sort(function (x, y) { return (y.score == null ? -1 : y.score) - (x.score == null ? -1 : x.score); });
var hits = list.filter(function (x) { return x.shown != null && x.shown >= threshold; });
var scored = list.filter(function (x) { return x.shown != null; });
var cut = scored.length ? scored[Math.min(TOP, scored.length) - 1].shown : null;
var push = since ? scored.filter(function (x) { return x.shown >= cut && String(x.firstSeen || "") >= since; }) : [];
var byId = {}; list.forEach(function (x) { byId[x.id] = x; });
var priceDrops = !since ? [] : vs.filter(function (v) {
  var m = marks[v.id]; if (!m || m.state !== "merken" || (v.status && v.status !== "aktiv")) return false;
  var h = Array.isArray(v.priceHistory) ? v.priceHistory : []; if (h.length < 2) return false;
  var last = h[h.length - 1], prev = h[h.length - 2];
  return String(last.at || "") >= since && +last.price < +prev.price && +last.price === +v.price;
}).map(function (v) { var h = v.priceHistory, x = byId[v.id];
  return { id: v.id, title: v.title, model: v.model, alt: +h[h.length - 2].price, neu: +v.price, location: v.location, url: v.url, score: x ? x.shown : null, passt: !!x };
}).sort(function (a, b) { return (b.alt - b.neu) - (a.alt - a.neu); });
process.stdout.write(JSON.stringify({ passing: list.length, threshold: threshold, rule: "angezeigter Score (gerundet) >= " + threshold, hits: hits, top: list.slice(0, 5),
  pushRule: since ? "neu seit " + since + " und unter den besten " + TOP + " (ab " + cut + " Punkten)" : "neu-seit fehlt, keine Push-Auswertung", push: push, priceDrops: priceDrops, all: list }, null, 1) + "\n");
