#!/usr/bin/env node
/* Umstellung einer bestehenden Instanz auf die Vorlage (Stufe 3). Offline, schreibt nichts in die Datenbank.
   Aufruf: node tools/umstellen.js <app-ordner> <datenordner> <profil.json> [ausgabe.json]
   <datenordner>: Kopie der Datenbank (config/params.json, vehicles/*.json, marks/*.json, optional config/profile.json).
   <profil.json>: gewünschtes Profil, z.B. {"zip":"4051","classes":["kombi","suv"],"kurz":"gemischt","platz":"gross","kmYear":12000,"budget":500}.
   Ausgabe: Bericht (stdout) mit Rangliste ohne und mit Profil, und das Dokument für config/profile in [ausgabe.json].
   Geschrieben wird danach von Hand und nur config/profile. config/params bleibt (Gewichte, Kosten, Modellliste der Person).
   Die Sammlung marks wird nur gelesen, nie geschrieben. */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var appDir = process.argv[2], dir = process.argv[3], profFile = process.argv[4], outFile = process.argv[5] || "";
if (!appDir || !dir || !profFile) { console.error("Aufruf: node tools/umstellen.js <app-ordner> <datenordner> <profil.json> [ausgabe.json]"); process.exit(2); }
function readJson(p) { var o; try { o = JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) { console.error("Ungültiges JSON: " + p + " (" + e.message + ")"); process.exit(3); } return o && o.data && typeof o.data === "object" && !Array.isArray(o.data) && !("price" in o) ? o.data : o; }
function readDir(d) { var out = {}; if (!fs.existsSync(d)) return out;
  fs.readdirSync(d).filter(function (f) { return /\.json$/.test(f); }).forEach(function (f) { out[f.replace(/\.json$/, "")] = readJson(path.join(d, f)); }); return out; }
function opt(p) { return fs.existsSync(p) ? readJson(p) : null; }

var vehicles = readDir(path.join(dir, "vehicles")), marks = readDir(path.join(dir, "marks"));
var savedParams = opt(path.join(dir, "config", "params.json")), oldProfile = opt(path.join(dir, "config", "profile.json"));
if (outFile && path.resolve(outFile).startsWith(path.resolve(dir) + path.sep)) { console.error("Ausgabe nicht in den Datenordner schreiben: " + outFile); process.exit(2); }
var wanted = readJson(profFile);
if (!Object.keys(vehicles).length) { console.error("Keine Fahrzeuge in " + path.join(dir, "vehicles")); process.exit(3); }

function engine(profile) {
  var ctx = vm.createContext({ console: console });
  ["katalog.js", "plz.js", "score.js"].forEach(function (f) {
    var file = path.join(appDir, f);
    if (!fs.existsSync(file)) { console.error("Datei fehlt: " + file); process.exit(3); }
    vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: f });
  });
  var S = vm.runInContext("({score:score,reasons:reasons,minTcoOf:minTcoOf,state:state,DEFAULTS:DEFAULTS,applyProfile:applyProfile,driveMinOf:driveMinOf,normProfile:normProfile,plzInfo:plzInfo,zipOf:zipOf,KATALOG:KATALOG})", ctx);
  S.applyProfile(profile);
  return S;
}
function dmS(d) { return typeof d === "number" && isFinite(d) ? d : 999; } // wie dmSort im Dashboard: 0 Minuten ist gültig
/* Gleiche Zusammensetzung wie Dashboard und tools/score-node.js: DEFAULTS nach dem Profil, darüber die gespeicherten Filter */
function rank(S) {
  var p = Object.assign(JSON.parse(JSON.stringify(S.DEFAULTS)), savedParams || {});
  var vs = Object.keys(vehicles).map(function (id) { var v = Object.assign({}, vehicles[id]); v.id = id; return v; });
  if (!savedParams || !savedParams.models) p.models = p.models || Array.from(new Set(vs.map(function (v) { return v.model; })));
  if (!savedParams || !savedParams.platforms) p.platforms = p.platforms || Array.from(new Set(vs.map(function (v) { return v.platform; })));
  S.state.params = p; S.state.marks = marks;
  var minTco = S.minTcoOf(vs, p), out = {};
  vs.forEach(function (v) {
    var why = S.reasons(v, p), s = S.score(v, { minTco: minTco });
    out[v.id] = { why: why, pts: s.total != null ? s.total : ((s.base || 0) + (s.max || 0)) / 2, shown: s.total == null ? null : Math.round(s.total), dm: S.driveMinOf(v) };
  });
  var ok = Object.keys(out).filter(function (id) { return !out[id].why.length; })
    .sort(function (a, b) { var d = out[b].pts - out[a].pts; return Math.abs(d) > 0.001 ? d : (dmS(out[a].dm) - dmS(out[b].dm)); });
  ok.forEach(function (id, i) { out[id].rank = i + 1; });
  return { out: out, ok: ok, params: p };
}

var B = engine(wanted), prof = B.normProfile(wanted), info = B.plzInfo(prof.zip);
var fehler = [];
if (!prof.zip) fehler.push("Profil ohne PLZ: keine Fahrzeit.");
else if (!info) fehler.push("PLZ " + prof.zip + " ist nicht bekannt.");
if (fehler.length) { console.error(fehler.join("\n")); process.exit(4); }
prof.place = info.n;
var A = rank(engine(oldProfile)), N = rank(B);

function name(id) { var v = vehicles[id]; return (v.title || v.model || id).slice(0, 38) + " · " + (v.price != null ? "CHF " + v.price : "Preis ?") + " · " + (v.location || "Ort ?"); }
function pad(s, n) { s = String(s); return s.length >= n ? s : s + " ".repeat(n - s.length); }
var L = [];
L.push("Umstellung: Rangliste " + (oldProfile ? "mit bisherigem Profil" : "ohne Profil") + " (vorher) und mit neuem Profil (nachher)");
L.push("Profil: " + prof.zip + " " + prof.place + " · Klassen " + prof.classes.join(", ") + " · Kurzstrecken " + prof.kurz + " · Platz " + prof.platz +
  " · Kinder " + (prof.kinder ? "ja" : "nein") + " · lange Fahrten " + (prof.lang ? "ja" : "nein") + " · 7 Plätze " + (prof.seats7 ? "ja" : "nein") + " · " + prof.kmYear + " km/Jahr · Budget " + prof.budget + " Credits/Monat");
L.push("Filter (config/params) bleiben: " + (savedParams ? Object.keys(savedParams).filter(function (k) { return k !== "updatedAt"; }).join(", ") : "keine gespeichert"));
L.push("");
L.push("Passend: vorher " + A.ok.length + ", nachher " + N.ok.length);
var both = A.ok.filter(function (id) { return N.out[id].rank; });
var diffs = both.map(function (id) { return N.out[id].pts - A.out[id].pts; });
var mae = diffs.reduce(function (s, x) { return s + Math.abs(x); }, 0) / (diffs.length || 1);
var maxd = diffs.length ? Math.max.apply(null, diffs.map(Math.abs)) : 0;
function overlap(n) { var a = A.ok.slice(0, n), b = N.ok.slice(0, n); return a.filter(function (x) { return b.indexOf(x) >= 0; }).length + "/" + Math.min(n, a.length); }
L.push("Score-Abweichung (beide passend): Mittel " + mae.toFixed(1) + ", höchstens " + maxd.toFixed(1) + " Punkte · gleiche Autos in den Top 5: " + overlap(5) + ", Top 10: " + overlap(10) + ", Top 20: " + overlap(20));
L.push("");
L.push("Top 10 vorher | nachher");
for (var i = 0; i < 10; i++) {
  var a = A.ok[i], b = N.ok[i];
  L.push(pad((i + 1) + ".", 4) + pad(a ? (A.out[a].shown != null ? A.out[a].shown : "?") + " " + name(a) : "", 74) + "| " + (b ? (N.out[b].shown != null ? N.out[b].shown : "?") + " " + name(b) + (A.out[b].rank ? "" : "  (vorher nicht passend)") : ""));
}
var big = both.filter(function (id) { return Math.abs(N.out[id].pts - A.out[id].pts) >= 3; });
big.sort(function (x, y) { return Math.abs(N.out[y].pts - A.out[y].pts) - Math.abs(N.out[x].pts - A.out[x].pts); });
if (big.length) { L.push(""); L.push("Abweichung ab 3 Punkten (" + big.length + "):");
  big.slice(0, 15).forEach(function (id) { L.push("  " + A.out[id].pts.toFixed(1) + " → " + N.out[id].pts.toFixed(1) + "  " + name(id) + (N.out[id].dm != null ? " · " + Math.round(N.out[id].dm) + " min" : "")); }); }
var lost = A.ok.filter(function (id) { return !N.out[id].rank; }), gained = N.ok.filter(function (id) { return !A.out[id].rank; });
if (lost.length) { L.push(""); L.push("Fallen weg (" + lost.length + "):"); lost.forEach(function (id) { L.push("  " + name(id) + " · " + N.out[id].why.join(", ")); }); }
if (gained.length) { L.push(""); L.push("Kommen dazu (" + gained.length + "):"); gained.forEach(function (id) { L.push("  " + name(id) + " · vorher: " + A.out[id].why.join(", ")); }); }
var marked = Object.keys(marks).filter(function (id) { return marks[id] && marks[id].state === "merken" && vehicles[id] && vehicles[id].status !== "entfernt"; });
if (marked.length) { L.push(""); L.push("Gemerkte Autos, Rang vorher → nachher:");
  marked.forEach(function (id) { L.push("  " + (A.out[id].rank || "–") + " → " + (N.out[id].rank || "– (" + N.out[id].why.join(", ") + ")") + "  " + name(id)); }); }
var noZip = Object.keys(vehicles).filter(function (id) { return vehicles[id].status !== "entfernt" && !B.zipOf(vehicles[id]); });
if (noZip.length) { L.push(""); L.push("Ohne Fahrzeit, Ort nicht erkannt (" + noZip.length + "): " + noZip.slice(0, 10).map(function (id) { return (vehicles[id].location || "?") + " [" + id + "]"; }).join("; ") + (noZip.length > 10 ? " …" : "")); }
var keep = N.params.models || [], inCls = B.KATALOG.filter(function (m) { return prof.classes.indexOf(m.cls) >= 0; }).map(function (m) { return m.key; });
var miss = inCls.filter(function (k) { return keep.indexOf(k) < 0; });
if (miss.length) { L.push(""); L.push("Modelle der gewählten Klassen, die der Filter nicht sucht (" + miss.length + "), im Tab «Filter» zuschaltbar: " + miss.join(", ")); }
L.push("");
L.push("Zu schreiben: nur config/profile" + (outFile ? " (Inhalt in " + outFile + ")" : "") + ". Nicht schreiben: marks, config/params, vehicles.");
if (oldProfile) L.push("Achtung: config/profile besteht schon und würde ersetzt.");
console.log(L.join("\n"));
if (outFile) fs.writeFileSync(outFile, JSON.stringify(Object.assign({}, prof, { updatedAt: new Date().toISOString() }), null, 1) + "\n");
