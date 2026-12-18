#!/usr/bin/env python3
"""Erzeugt app/plz.js aus dem amtlichen Ortschaftenverzeichnis (swisstopo, WGS84-CSV).
Quelle: https://data.geo.admin.ch/ch.swisstopo-vd.ortschaftenverzeichnis_plz/ortschaftenverzeichnis_plz/ortschaftenverzeichnis_plz_4326.csv.zip
Aufruf: python3 tools/build-plz.py <AMTOVZ_CSV_WGS84.csv> app/plz.js
Pro PLZ: Ortsname (grösster Adressanteil), Kanton, Mittelpunkt (gewichtet nach Adressanteil)."""
import csv, sys, collections, datetime, json
src, out = sys.argv[1], sys.argv[2]
acc = collections.defaultdict(lambda: {"w": 0.0, "lat": 0.0, "lon": 0.0, "best": (-1, "", ""), "names": set()})
with open(src, encoding="utf-8-sig") as f:
    for r in csv.DictReader(f, delimiter=";"):
        plz = r["PLZ4"]
        try:
            w = float(r["Adressenanteil"].replace("%", "").strip() or 0) or 1.0
            lon, lat = float(r["E"]), float(r["N"])
        except ValueError:
            continue
        a = acc[plz]
        a["w"] += w; a["lat"] += lat * w; a["lon"] += lon * w
        if w > a["best"][0]:
            a["best"] = (w, r["Ortschaftsname"], r["Kantonskürzel"])
        a["names"].add(r["Ortschaftsname"]); a["names"].add(r["Gemeindename"])
rows, alias = [], {}
for plz in sorted(acc):
    a = acc[plz]
    name, kt = a["best"][1], a["best"][2]
    rows.append("%s|%s|%s|%.4f|%.4f" % (plz, name, kt, a["lat"] / a["w"], a["lon"] / a["w"]))
    for n in a["names"]:
        k = (n + "|" + kt)
        if n != name and k not in alias:
            alias[k] = plz
lines = [
    "/* Postleitzahlen der Schweiz: PLZ|Ort|Kanton|Breite|Länge, dazu Zusatznamen (Ortschaft oder Gemeinde) als Name|Kanton|PLZ.",
    "   Quelle: swisstopo, amtliches Ortschaftenverzeichnis (WGS84), erzeugt mit tools/build-plz.py am %s. */" % datetime.date.today().isoformat(),
    "var PLZ_RAW=" + json.dumps("\n".join(rows), ensure_ascii=False) + ";",
    "var PLZ_ALIAS_RAW=" + json.dumps("\n".join("%s|%s" % (k, v) for k, v in sorted(alias.items())), ensure_ascii=False) + ";",
]
open(out, "w", encoding="utf-8").write("\n".join(lines) + "\n")
print(len(rows), "PLZ,", len(alias), "Zusatznamen")
