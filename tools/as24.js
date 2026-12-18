#!/usr/bin/env node
/* Occasion-Suche: liest von fc.js gespeicherte AutoScout24-Seiten aus, damit der Suchlauf nicht ganze Seiten lesen muss.
   Aufruf:
     node as24.js liste <seite.json> <modellkey>   schreibt <seite>.rows.json und druckt eine kurze Tabelle
     node as24.js inserat <seite.json>             druckt die erfassungsrelevanten Angaben als kurzes JSON
   Liste: Zeilen aus dem JSON-LD der Seite (ID, Preis, km, Treibstoff, PS, Getriebe, Verkäufer, PLZ, Ort). Die EZ steht nur im
   Markdown und wird über das Paar Preis + km zugeordnet, nie über die Reihenfolge; ohne eindeutiges Paar bleibt sie leer.
   Spalte K: k = Titel nennt die Kombiversion (oder Modell ist immer Kombi), - = nicht erkennbar (bei Kombis nicht öffnen).
   Ohne JSON-LD: nur ID und Titel aus den Inseratlinks (Preis, km, EZ fehlen, weil sie sich nicht sicher zuordnen lassen), Exit 1. */
"use strict";
var fs = require("fs");
var KOMBI = /combi|variant|kombi|touring|sports? ?tourer|sportstourer|grand ?tour|\bsw\b|station ?wagon|sports?wagon|sportwagon|turnier|\bwagon\b|break|estate|\bst\b(?![ -]?line)/i;
var IMMER_KOMBI = { v60: 1, v90: 1, outback: 1 };

function load(p) { var o = JSON.parse(fs.readFileSync(p, "utf8")); return { md: String(o.markdown || "").replace(/\u00a0/g, " "), meta: o.metadata || {} }; }
function num(s) { var n = String(s == null ? "" : s).replace(/[’'\s]/g, ""); return n === "" || isNaN(+n) ? null : +n; }
function ldList(meta) {
  var items = [];
  (meta.jsonLd || []).forEach(function (ld) { try { items = items.concat(ld.mainEntity.offers.itemListElement || []); } catch (e) { } });
  return items;
}

function idOf(url) { return String(url || "").split(/[?#]/)[0].split("-").pop(); }
function linkRows(md, key) { // Ersatz ohne JSON-LD: Inseratlinks mit Titel, Werbelinks («CHF …») weglassen
  var seen = {}, rows = [], re = /\[([^\]]+)\]\((https:\/\/www\.autoscout24\.ch\/de\/d\/[^)\s]+)\)/g, m;
  while ((m = re.exec(md))) {
    var title = m[1].replace(/\\/g, "").trim(), id = idOf(m[2]);
    if (/^CHF /.test(title) || !/^\d+$/.test(id) || seen[id]) continue;
    seen[id] = 1;
    rows.push({ id: "autoscout24-" + id, model: key, title: title, url: m[2], price: null, km: null, ez: null, fuel: null, ps: null, gear: null,
      seller: null, dealer: null, zip: null, loc: null, kombi: !!(IMMER_KOMBI[key] || KOMBI.test(title)) });
  }
  return rows;
}

function liste(file, key) {
  var p = load(file), items = ldList(p.meta);
  var body = p.md.indexOf("TopCars") >= 0 ? p.md.split("TopCars").slice(1).join("TopCars") : p.md;
  var pairs = {}, re = /CHF ([\d']+)\.–\n\n•\n\n(?:(\d{2})\.)?(\d{4})\n\n[^\n]*\n\n([\d']+) km/g, m, nEz = 0;
  while ((m = re.exec(body))) {
    var k = num(m[1]) + "|" + num(m[4]);
    (pairs[k] = pairs[k] || []).push(m[3] + "-" + (m[2] || "00")); nEz++;
  }
  var rows = items.map(function (it) {
    var o = it.offers || {}, c = o.itemOffered || {}, s = o.seller || {}, a = s.address || {}, eng = c.vehicleEngine || {};
    var km = c.mileageFromOdometer ? c.mileageFromOdometer.value : null, k = o.price + "|" + km, list = pairs[k];
    var ez = list && list.length ? list.shift() : null;
    var title = it.name || c.name || "", name = String(s.name || "").trim();
    return { id: "autoscout24-" + idOf(o.url), model: key, title: title, url: o.url, price: o.price, km: km, ez: ez,
      fuel: eng.fuelType || null, ps: eng.enginePower ? eng.enginePower.value : null, gear: c.vehicleTransmission || null,
      seller: name, dealer: name.toLowerCase() !== "privatverkäufer", zip: a.postalCode || null, loc: a.addressLocality || null,
      kombi: !!(IMMER_KOMBI[key] || KOMBI.test(title)) };
  });
  if (!items.length) rows = linkRows(p.md, key);
  var outFile = file.replace(/\.json$/, "") + ".rows.json";
  fs.writeFileSync(outFile, JSON.stringify({ model: key, n: rows.length, nEz: nEz, jsonLd: items.length > 0, rows: rows }));
  console.log("# " + key + ": " + rows.length + " Inserate, EZ zugeordnet " + rows.filter(function (r) { return r.ez; }).length +
    (items.length ? "" : " (KEIN JSON-LD: nur ID und Titel aus den Links; Preis, km und EZ im Markdown oder auf der Inseratseite prüfen)") + " -> " + outFile);
  console.log("# K id preis km ez treibstoff plz ort verkäufer | titel");
  rows.forEach(function (r) {
    console.log([r.kombi ? "k" : "-", r.id.replace("autoscout24-", ""), r.price == null ? "?" : r.price, r.km == null ? "?" : r.km, r.ez || "?", (r.fuel || "").slice(0, 12), r.zip || "", (r.loc || "").slice(0, 20),
      r.dealer == null ? "?" : r.dealer ? "Garage" : "privat"].join(" ") + " | " + r.title.slice(0, 70));
  });
  if (!items.length) process.exitCode = 1;
}

function inserat(file) {
  var p = load(file), lines = p.md.split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
  function before(label) { var i = lines.indexOf(label); return i > 0 ? lines[i - 1] : null; } // Fahrzeugdaten: Wert steht vor der Bezeichnung
  function after(label) { var i = lines.indexOf(label); return i >= 0 && i + 1 < lines.length ? lines[i + 1] : null; } // MFK/Garantie: Wert danach
  var h1 = lines.findIndex(function (l) { return /^# /.test(l); });
  var priceLine = lines.find(function (l) { return /^CHF [\d']+\.–$/.test(l); });
  var car = null;
  (p.meta.jsonLd || []).forEach(function (ld) { try { car = car || ld.hasOfferCatalog.itemListElement.itemOffered; } catch (e) { } });
  var seller = car && car.offers && car.offers.seller ? car.offers.seller : {};
  function section(title, stop) { // Aufzählung unter einer ###-Überschrift
    var i = lines.indexOf("### " + title); if (i < 0) return [];
    var r = []; for (var j = i + 1; j < lines.length && !/^#/.test(lines[j]); j++) if (/^- /.test(lines[j])) r.push(lines[j].slice(2)); return r;
  }
  var gar = lines.indexOf("Garantie"), garDetail = null, desc = [];
  if (gar >= 0) {
    if (lines[gar + 1] === "Ja" && lines[gar + 2] && !/^##/.test(lines[gar + 2])) garDetail = lines[gar + 2];
    for (var j = gar + (garDetail ? 3 : 2); j < lines.length && !/^## /.test(lines[j]) && !/^(NSA Garantie|Quality1)$/.test(lines[j]); j++) desc.push(lines[j]);
  }
  var unfall = after("Unfallfahrzeug");
  var o = {
    titel: h1 >= 0 ? lines[h1].slice(2) : (p.meta.title || null),
    untertitel: h1 >= 0 && lines[h1 + 1] && !/^CHF /.test(lines[h1 + 1]) ? lines[h1 + 1] : null,
    preis: priceLine ? num(priceLine.slice(4, -2)) : null,
    ez: before("Erstzulassung / Baujahr"), km: before("Kilometerstand"), getriebe: before("Getriebe"), antrieb: before("Antrieb"),
    treibstoff: before("Treibstoff"), leistung: before("Leistung"), verbrauch: before("Verbrauch Total"), aufbau: before("Aufbauart"),
    bodyType: car ? car.bodyType || null : null, laenge: before("Länge"), sitze: before("Sitze"), sitzeLd: car ? car.vehicleSeatingCapacity || null : null,
    import: before("Direkt- / Parallelimport"), neupreis: before("Neupreis"),
    abMfk: after("Ab MFK"), letzteMfk: after("Letzte MFK"), unfall: unfall, garantie: after("Garantie"), garantieText: garDetail,
    privat: lines.indexOf("Privatverkäufer") >= 0 || String(seller.name || "").toLowerCase() === "privatverkäufer",
    verkaeufer: seller.name || null, plz: seller.address ? seller.address.postalCode || null : null, ort: seller.address ? seller.address.addressLocality || null : null,
    nichtVerfuegbar: /nicht mehr verfügbar|nicht gefunden|deaktiviert/i.test(p.md.slice(0, 2000)) || (p.meta.statusCode >= 400),
    ausstattungOptional: section("Optionale Ausstattung"), ausstattungSerie: section("Serienmässige Ausstattung"), extras: section("Extras"),
    beschreibung: desc.join(" ").slice(0, 900)
  };
  if (o.ez === null && o.titel === null) o.hinweis = "Inseratseite nicht erkannt: Markdown selbst lesen";
  process.stdout.write(JSON.stringify(o) + "\n");
}

var cmd = process.argv[2], file = process.argv[3];
if (!file || !fs.existsSync(file)) { console.error("Aufruf: node as24.js liste <seite.json> <modellkey> | node as24.js inserat <seite.json>"); process.exit(2); }
if (cmd === "liste" && process.argv[4]) liste(file, process.argv[4]);
else if (cmd === "inserat") inserat(file);
else { console.error("Aufruf: node as24.js liste <seite.json> <modellkey> | node as24.js inserat <seite.json>"); process.exit(2); }
