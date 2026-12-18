#!/usr/bin/env node
/* Occasion-Suche: rechnet die Dashboard-Scores ausserhalb des Browsers nach.
   Lädt dieselben Dateien wie das Dashboard (app/katalog.js, app/plz.js, app/score.js), damit Lauf und Dashboard gleich rechnen.
   Aufruf: node tools/score-node.js <app-ordner> <datenordner> [schwelle]
   Datenordner wie von ArtifactData out_dir: vehicles/*.json, config/params.json, config/profile.json (optional), marks/*.json (optional).
   Ausgabe (JSON): {passing, threshold, hits:[{id,title,model,price,km,ez,location,driveMin,score,url}], top:[...]} */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var appDir = process.argv[2], dir = process.argv[3], threshold = Number(process.argv[4] || 60);
if (!appDir || !dir) { console.error("Aufruf: node tools/score-node.js <app-ordner> <datenordner> [schwelle]"); process.exit(2); }
function readJson(p) { var o = JSON.parse(fs.readFileSync(p, "utf8")); return o && o.data && typeof o.data === "object" && !Array.isArray(o.data) && !("price" in o) ? o.data : o; }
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
var S = vm.runInContext("({score:score,reasons:reasons,minTcoOf:minTcoOf,state:state,DEFAULTS:DEFAULTS,applyProfile:typeof applyProfile==='function'?applyProfile:null,driveMinOf:typeof driveMinOf==='function'?driveMinOf:function(v){return v.driveMin}})", ctx);
if (S.applyProfile) S.applyProfile(profile);
var p = Object.assign(JSON.parse(JSON.stringify(S.DEFAULTS)), savedParams || {}); // DEFAULTS nach dem Profil
if (profile) savedParams = Object.assign({ models: p.models, platforms: p.platforms }, savedParams || {});
var vs = Object.keys(vehicles).map(function (id) { var v = Object.assign({}, vehicles[id]); v.id = id; return v; });
if (!savedParams || !savedParams.models) p.models = p.models || Array.from(new Set(vs.map(function (v) { return v.model; })));
if (!savedParams || !savedParams.platforms) p.platforms = p.platforms || Array.from(new Set(vs.map(function (v) { return v.platform; })));
S.state.params = p; S.state.marks = marks;
var minTco = S.minTcoOf(vs, p); // gleiche Referenz wie das Dashboard (unabhängig von der Ansicht)
var list = vs.filter(function (v) { return !S.reasons(v, p).length; }).map(function (v) {
  var s = S.score(v, { minTco: minTco });
  return { id: v.id, title: v.title, model: v.model, price: v.price, km: v.km, ez: v.ez, location: v.location, driveMin: S.driveMinOf(v), url: v.url,
    score: s.total == null ? null : Math.round(s.total * 10) / 10, shown: s.total == null ? null : Math.round(s.total), range: s.total == null ? [Math.round(s.base), Math.round(s.max)] : null };
}).sort(function (x, y) { return (y.score == null ? -1 : y.score) - (x.score == null ? -1 : x.score); });
var hits = list.filter(function (x) { return x.shown != null && x.shown >= threshold; });
process.stdout.write(JSON.stringify({ passing: list.length, threshold: threshold, rule: "angezeigter Score (gerundet) >= " + threshold, hits: hits, top: list.slice(0, 5), all: list }, null, 1) + "\n");
