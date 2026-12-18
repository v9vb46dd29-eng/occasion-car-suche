#!/usr/bin/env node
/* Fahrzeit ab Wohnort, gleich gerechnet wie im Dashboard (score.js: driveMinBetween, zipOf).
   Aufruf: node fahrzeit.js <app-ordner> <PLZ-Wohnort> "<Ort KT>" "<1234 Ort>" …
   Ausgabe je Zeile: Eingabe<TAB>PLZ<TAB>Minuten (leer, wenn der Ort nicht erkannt wird). */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var appDir = process.argv[2], home = process.argv[3], places = process.argv.slice(4);
if (!appDir || !home) { console.error("Aufruf: node fahrzeit.js <app-ordner> <PLZ-Wohnort> \"<Ort KT>\" …"); process.exit(2); }
var ctx = { console: console }; vm.createContext(ctx);
["katalog.js", "plz.js", "score.js"].forEach(function (f) {
  if (!fs.existsSync(path.join(appDir, f))) { console.error("Datei fehlt: " + path.join(appDir, f)); process.exit(3); }
  vm.runInContext(fs.readFileSync(path.join(appDir, f), "utf8"), ctx, { filename: f });
});
var F = vm.runInContext("({zipOf:zipOf,driveMinBetween:driveMinBetween,plzInfo:plzInfo})", ctx);
if (!F.plzInfo(home)) { console.error("Unbekannte PLZ: " + home); process.exit(3); }
places.forEach(function (p) {
  var z = /^\d{4}$/.test(p) ? (F.plzInfo(p) ? p : null) : F.zipOf({ location: p });
  var m = z ? F.driveMinBetween(home, z) : null;
  console.log(p + "\t" + (z || "") + "\t" + (m == null ? "" : m));
});
