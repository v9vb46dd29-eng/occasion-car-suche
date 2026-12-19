/* Bewertung der Occasion-Suche: reine Logik ohne Oberfläche.
   Wird vom Dashboard (index.html) und von tools/score-node.js gleich geladen, nach katalog.js und plz.js.
   Erwartet global: KATALOG (katalog.js). Stellt global bereit: state, score, reasons, normal, minTcoOf, tcoOf u.a. */
"use strict";
  function clone(o){return JSON.parse(JSON.stringify(o))}
  function isNum(n){return typeof n==="number"&&isFinite(n)}
  function chf(n){return isNum(n)?"CHF "+Math.round(n).toLocaleString("de-CH")+".–":"—"}
  function chfShort(n){return "CHF "+Math.round(n).toLocaleString("de-CH")}
  function num(n){return isNum(n)?Math.round(n).toLocaleString("de-CH"):"—"}
  function r1(n){return Math.round(n*10)/10}
  /* ---------- Katalog ---------- */
  var MODELS=KATALOG.map(function(m){return [m.key,m.label]});
  var MODEL_FULL={},MODEL_INFO={};KATALOG.forEach(function(m){MODEL_FULL[m.key]=m.name;MODEL_INFO[m.key]=m});
  var PLATFORMS=[["autoscout24","AutoScout24"],["autolina","autolina"],["carforyou","CARFORYOU"],["auto24","auto24"],["tutti","tutti"],["ricardo","ricardo"],["comparis","comparis"]];
  var DEFAULTS={maxPrice:14000,maxKm:100000,maxAgeYears:10,minSeats:5,fuel:"alle",/* drives fehlt absichtlich: drivesOf() leitet es aus fuel ab */gear:"alle",gearFuel:"neutral",maxDrive:0,weights:null,tco:null,rules:null,models:MODELS.map(function(m){return m[0]}),platforms:PLATFORMS.map(function(p){return p[0]})};
  var state={params:clone(DEFAULTS),saved:null,profile:null,favOnly:false,dealOnly:false,vehicles:[],marks:{},ctx:null};
  /* ---------- Scoring (Regeln fix vom Nutzer) ---------- */
  function ageYears(ez){
    var m=/^(\d{4})-(\d{1,2})$/.exec(String(ez||""));if(!m)return null;
    var d=new Date(Number(m[1]),Number(m[2])-1,15);return Math.max(0,(Date.now()-d.getTime())/(365.25*864e5))}
  function ezLabel(ez){var m=/^(\d{4})-(\d{1,2})$/.exec(String(ez||""));return m?(("0"+m[2]).slice(-2)+"."+m[1]):(ez?String(ez):"—")}
  /* Antriebsarten (01.11.2026: Hybrid und Elektro neu). Mild-Hybride zählen zu ihrem Grundmotor; Diesel erkennt auch Motorkürzel im Titel (z.B. «dCi Hybrid Assist»). */
  var DRIVES=[["benzin","Benzin"],["diesel","Diesel"],["hybrid","Hybrid"],["plugin","Plug-in-Hybrid"],["elektro","Elektro"],["gas","Erdgas"]];
  var DRIVE_LABEL={};DRIVES.forEach(function(d){DRIVE_LABEL[d[0]]=d[1]});
  var DIESEL_RX=/diesel|\b(dci|tdi|cdti|hdi|bluehdi|tdci|crdi|d-4d|jtd|multijet|cdi)\b/i;
  function driveCat(v){
    var f=String(v&&v.fuel||""),t=String(v&&v.title||""),hy=/hybrid|\bhev\b|mild|elektro\s*\/|\/\s*elektro/i.test(f);
    if(!f)return null;
    if(/plug-?in|\bphev\b/i.test(f)||(hy&&/plug-?in|\bphev\b|ehybrid/i.test(t)))return "plugin";
    if(DIESEL_RX.test(f)||(hy&&DIESEL_RX.test(t)))return "diesel";
    if(hy)return isMild(v)?"benzin":"hybrid";
    if(/elektr|electric|\bbev\b/i.test(f))return "elektro";
    if(/gas|cng|lpg/i.test(f))return "gas";
    if(/benzin|petrol/i.test(f))return "benzin";
    return null}
  function isMild(v){return /mild|mhev|48\s?v|hybrid assist/i.test(String(v&&v.fuel||"")+" "+String(v&&v.title||""))}
  function isEv(v){return driveCat(v)==="elektro"}
  function isFullHybrid(v){return driveCat(v)==="hybrid"}
  /* Gespeicherte Filter von vor dem 01.11.2026 (ohne drives) kennen die neuen Modelle nicht: sie gelten als ausgewählt, bis neu gespeichert wird */
  var MODELS_NEW_20261101=["e-nv200-evalia","prius-plus"];
  /* SUVs vom 02.11.2026: gelten in Filtern, die vorher gespeichert wurden, als ausgewählt (bis neu gespeichert; modelsRev = im Filter bearbeitet) */
  var MODELS_NEW_20261102=["xc60","outlander","kodiaq","peugeot-5008","x-trail","xc40","karoq","peugeot-3008","qashqai","sportage","tucson","kuga","tiguan"];
  function modelsOf(p){var m=(p&&p.models||[]).slice();if(p&&!Array.isArray(p.drives))MODELS_NEW_20261101.forEach(function(k){if(m.indexOf(k)<0)m.push(k)});
    if(p&&!(p.modelsRev>=2)&&String(p.updatedAt||"")<"2026-11-02")MODELS_NEW_20261102.forEach(function(k){if(m.indexOf(k)<0)m.push(k)});return m}
  function drivesOf(p){if(p&&Array.isArray(p.drives))return p.drives;var all=DRIVES.map(function(d){return d[0]});
    if(p&&p.fuel==="benzin")return ["benzin"];if(p&&p.fuel==="kein-diesel")return all.filter(function(k){return k!=="diesel"});return all}
  function neutralGF(){return state.params.gearFuel!=="bevorzugen"}
  var NEAR_MIN=60;
  function isNear(v){var d=driveMinOf(v);return isNum(d)&&d<=NEAR_MIN}
  /* Schnäppchen-Stern: die rund 10 % günstigsten Inserate ihrer Vergleichsgruppe (gemessen am km/Alter-korrigierten fairen Preis).
     Ab 10 Inseraten in der Gruppe zählt der Rang; bei 6–9 Inseraten gilt ersatzweise mind. 13 % unter fairem Preis; darunter kein Stern. */
  var DEAL_TOP2=0.05, DEAL_TOP1=0.10, DEAL_MIN_PCT=5, DEAL_FALLBACK2=18, DEAL_FALLBACK1=13, DEAL_MIN_GROUP=6, DEAL_RANK_GROUP=10, SUSPECT_PCT=35;
  function compsOf(v){return (v.comps||[]).filter(function(c){return isNum(c.price)&&isNum(c.km)&&ageYears(c.ez)!=null})}
  function fairCore(km,a0,list){ // list: [{price,km,age}]
    var n=list.length;if(n<3)return null;
    var mk=0,ma=0,my=0,i;for(i=0;i<n;i++){mk+=list[i].km;ma+=list[i].age;my+=list[i].price}mk/=n;ma/=n;my/=n;
    var skk=0,saa=0,ska=0,sky=0,say=0;
    for(i=0;i<n;i++){var dk=list[i].km-mk,da=list[i].age-ma,dy=list[i].price-my;skk+=dk*dk;saa+=da*da;ska+=dk*da;sky+=dk*dy;say+=da*dy}
    var det=skk*saa-ska*ska,b=0,g=0;
    if(n>=6&&det>1e-9){b=(sky*saa-say*ska)/det;g=(say*skk-sky*ska)/det}else if(skk>0){b=sky/skk}
    b=Math.min(0,b);g=Math.min(0,g);
    var adj=list.map(function(c){return c.price+b*(km-c.km)+g*(a0-c.age)}).sort(function(p,q){return p-q});
    var m=adj.length%2?adj[(adj.length-1)/2]:(adj[adj.length/2-1]+adj[adj.length/2])/2;
    return {fair:m,n:n,perTenK:b*10000,perYear:g};
  }
  var fairCache={};
  function fairPrice(v){
    var key=v.id+"|"+JSON.stringify(v.comps||[])+"|"+v.price+"|"+v.km+"|"+v.ez;if(fairCache[key]!==undefined)return fairCache[key];
    var res=null,a0=ageYears(v.ez),cs=compsOf(v);
    if(cs.length>=3&&isNum(v.km)&&a0!=null){
      var list=cs.map(function(c){return {price:c.price,km:c.km,age:ageYears(c.ez)}});
      res=fairCore(v.km,a0,list);
      if(res&&isNum(v.price)){
        res.pct=100*(res.fair-v.price)/res.fair;
        // Rang in der Gruppe: jedes Inserat gegen alle anderen (inkl. Kandidat) bewerten
        var all=list.concat([{price:v.price,km:v.km,age:a0,self:true}]),ds=[];
        all.forEach(function(t,i){var others=all.filter(function(_,j){return j!==i});var f=fairCore(t.km,t.age,others);if(f&&f.fair>0)ds.push({pct:100*(f.fair-t.price)/f.fair,self:!!t.self})});
        var valid=ds.filter(function(d){return d.pct<SUSPECT_PCT});
        valid.sort(function(x,y){return y.pct-x.pct});
        var rank=valid.findIndex(function(d){return d.self});
        res.groupN=all.length;res.rank=rank<0?null:rank+1;res.rankOf=valid.length;
        res.topShare=rank<0?null:(rank+1)/valid.length;
      }
    }
    fairCache[key]=res;return res;
  }
  function refPrice(v){var f=fairPrice(v);if(f)return {price:f.fair,n:f.n,adjusted:true};
    if(isNum(v.compMedian)&&v.compMedian>0&&v.compN>=3)return {price:v.compMedian,n:v.compN,adjusted:false};return null}
  function dealStars(v){ // 2 = Top 5 %, 1 = Top 10 % der Vergleichsgruppe, 0 = kein Stern
    if(v.status&&v.status!=="aktiv")return 0;
    var f=fairPrice(v);if(!isNum(v.price)||!f||!isNum(f.pct))return 0;
    if(f.pct>=SUSPECT_PCT||f.groupN<DEAL_MIN_GROUP||f.pct<DEAL_MIN_PCT)return 0;
    if(f.groupN>=DEAL_RANK_GROUP&&f.rank!=null){
      var t2=Math.max(1,Math.round(f.rankOf*DEAL_TOP2)),t1=Math.max(1,Math.round(f.rankOf*DEAL_TOP1));
      return f.rank<=t2?2:f.rank<=t1?1:0;
    }
    return f.pct>=DEAL_FALLBACK2?2:f.pct>=DEAL_FALLBACK1?1:0;
  }
  function starTxt(n){return n===2?"★★":n===1?"★":""}
  function dealPct(v){return dealStars(v)?fairPrice(v).pct:null}
  function suspectPct(v){ // so tief, dass eher Mängel, Betrug oder ein Datenfehler dahinterstecken
    if(v.status&&v.status!=="aktiv")return null;
    var f=fairPrice(v);if(!f||!isNum(f.pct)||f.n<5)return null;return f.pct>=SUSPECT_PCT?f.pct:null;
  }
  var W_DEF={preis:17,tco:18,platz:15,km:12,alter:12,hist:9,kurz:6,ausst:5,reifen:4,akku:8,verk:2,gf:5}; // akku: nur Elektroautos (01.11.2026), sonst fällt der Teil neutral weg
  var W_OLD={preis:20,tco:20,platz:15,km:15,alter:15,verk:7,gf:8}; // frühere Standardwerte: gespeichert = gilt als «Standard»
  /* Preis ohne genügend Vergleiche (< 3) und Bonus Anhängerkupplung: siehe R_DEF (preisNeutral, ahk) (01.11.2026) */
  var SOFT={hist:1,ausst:1,reifen:1,akku:1}; // fehlen Angaben, fällt der Teil neutral aus der Rechnung
  /* Regel-Parameter (04.11.2026: Modell muss nachvollziehbar und verstellbar sein). Werte = bisherige feste Regeln. */
  var R_DEF={preisFull:20,preisNeutral:50,tcoZero:40,platzMin:400,platzMax:850,schiebe:30,kmZero:100000,alterZero:10,kurzDiesel:15,verkPrivat:30,ahk:3};
  function normR(r){if(r&&(+r.platzMin>=2000||(+r.platzMin===400&&+r.platzMax===1000))){r=Object.assign({},r);delete r.platzMin;delete r.platzMax} // bis 12.2026 in mm (Länge), seither Liter (Kofferraum); 400–1000 l war kurz Standard, seither 400–850 (alle Werte bis Abdeckung)
    var o={};Object.keys(R_DEF).forEach(function(k){o[k]=r&&r[k]!=null&&isNum(+r[k])?+r[k]:R_DEF[k]});
    o.preisFull=Math.max(1,o.preisFull);o.tcoZero=Math.max(1,o.tcoZero);o.kmZero=Math.max(1000,o.kmZero);o.alterZero=Math.max(1,o.alterZero);
    if(o.platzMax<=o.platzMin)o.platzMax=o.platzMin+50;o.schiebe=Math.min(100,o.schiebe);return o}
  function rules(){return normR(state.params&&state.params.rules)}
  var T_DEF={kmYear:12000,years:5,benzin:1.85,diesel:1.95,strom:0.50,deprPct:12,deprPctEv:15,serviceYear:700,tireSet:900}; // strom: Mischpreis ohne eigene Lademöglichkeit (meist öffentlich); mit Laden zu Hause setzt das Profil 0.30
  function weights(){var w=Object.assign({},W_DEF,normW(state.params.weights)),sum=0;
    if(neutralGF())w.gf=0;
    Object.keys(W_DEF).forEach(function(k){w[k]=Math.max(0,Number(w[k])||0);sum+=w[k]});
    var f=sum>0?100/sum:0;var out={};Object.keys(W_DEF).forEach(function(k){out[k]=w[k]*f});return out}
  function tcoAss(){return Object.assign({},T_DEF,state.params.tco||{})}
  /* Modellwerte passend zum Antrieb: Elektro- bzw. Hybridversion überschreibt die Grundwerte */
  function infoOf(v){var mi=MODEL_INFO[v.model]||{},c=driveCat(v),x=c==="elektro"?mi.ev:(c==="hybrid"||c==="plugin")?mi.hyb:null;
    if(!x)return mi;var o=Object.assign({},mi,x);if(!("own" in x))o.own=false;return o}
  function tcoOf(v){ // 5-Jahres-Kosten (Schätzung): Wertverlust + Energie + Service + Wartungsreserve (+ Akkumiete)
    if(!isNum(v.price))return null;
    var a=tcoAss(),mi=infoOf(v),c=driveCat(v),ev=c==="elektro";
    var cons,consEst,fuelP;
    if(ev){ // kWh/100 km; ein grosser Wert in consumption ist bei Elektroautos sicher kWh
      cons=isNum(v.consumptionKwh)?v.consumptionKwh:(isNum(v.consumption)&&v.consumption>=10?v.consumption:(mi.kwh||22));
      consEst=!isNum(v.consumptionKwh)&&!(isNum(v.consumption)&&v.consumption>=10);fuelP=a.strom;
    }else{
      // Plug-in (22.11.2026): Prospektverbrauch aus dem Inserat (z.B. 1,4 l) gilt nur mit täglichem Laden; ohne Laden zu Hause zählt der Modellwert
      var useOwn=isNum(v.consumption)&&(c!=="plugin"||homeCharge());
      cons=useOwn?v.consumption:(mi.cons||6.5);consEst=!useOwn;
      fuelP=c==="diesel"?a.diesel:a.benzin;
      // Faktor nur auf Modellwerte von Verbrennern: Vollhybrid spart rund 15 %, Plug-in ohne eigene Lademöglichkeit rund 10 %
      if(consEst&&!mi.own){if(c==="hybrid")cons=cons*0.85;else if(c==="plugin")cons=cons*0.9}
    }
    var residual=v.price*Math.pow(1-(ev?a.deprPctEv:a.deprPct)/100,a.years);
    var fuel=cons/100*a.kmYear*a.years*fuelP;
    var wf=wearOf(v,a);
    var service=a.serviceYear*a.years*(ev?0.6:1)*wf; // Elektro: kein Öl, kaum Verschleiss am Antrieb
    var reserve=isNum(v.maintReserve)?v.maintReserve:(mi.reserve||1500)*wf; // Modellreserve (markenabhängig) × Alter/km
    var rent=isNum(v.batteryRentMonth)?v.batteryRentMonth*12*a.years:0;
    var tf=TIRE[tiresOf(v)],tires=tf?tf.cost*a.tireSet:a.tireSet*0.5;
    var total=(v.price-residual)+fuel+service+reserve+tires+rent;
    return {total:total,perYear:total/a.years,wear:wf,depr:v.price-residual,fuel:fuel,service:service,reserve:reserve,tires:tires,rent:rent,tiresEst:!tf,cons:cons,consEst:consEst,plugIgnored:c==="plugin"&&isNum(v.consumption)&&!homeCharge(),reserveEst:!isNum(v.maintReserve),ev:ev};
  }
  /* Verschleissfaktor für Service und Reparaturreserve (04.11.2026): Alter und km in der Mitte der Haltedauer.
     Etwa 0.8 bei 2 J./30'000 km, 1.1 bei 6 J./80'000 km, 1.3 bei 9 J./110'000 km; Grenzen 0.6–1.6 (Schätzung) */
  function wearOf(v,a){var age=ageYears(v.ez);if(age==null||!isNum(v.km))return 1;
    var am=age+a.years/2,km=v.km+a.kmYear*a.years/2;
    return Math.min(1.6,Math.max(0.6,0.4+0.05*am+0.0000025*km))}
  /* Neue Kriterien (Allgemeinwissen, Schätzungen) */
  var TIRE={"8fach":{f:1,cost:0,label:"8-fach auf Felgen"},"8fach-reifen":{f:0.7,cost:0.3,label:"2. Satz ohne Felgen"},"ganzjahr":{f:0.5,cost:0,label:"Ganzjahresreifen"},"4fach":{f:0,cost:1,label:"nur 1 Satz"}};
  /* Tolerant lesen (22.11.2026): Werte ausserhalb der erlaubten Listen (z.B. «8-fach») galten sonst als unbekannt */
  function tiresOf(v){var t=String(v&&v.tires||"").toLowerCase().trim();if(!t)return null;if(TIRE[t])return t;
    if(/möglich|optional|aufpreis/.test(t))return null;
    if(/ohne felgen|nur reifen/.test(t))return "8fach-reifen";
    if(/8.?fach/.test(t))return "8fach";
    if(/ganzjahr|allwetter/.test(t))return "ganzjahr";
    if(/4.?fach|nur ein(en)? satz/.test(t))return "4fach";
    return null}
  function serviceBookOf(v){var t=String(v&&v.serviceBook||"").toLowerCase().trim();if(!t)return null;
    if(t==="lückenlos"||t==="teilweise"||t==="fehlt")return t;
    if(/teilweise|lückenhaft|unvollständig/.test(t))return "teilweise";
    if(/fehlt|kein/.test(t))return "fehlt";
    if(/lückenlos|scheckheft|regelmässig|gepflegt|gewartet/.test(t))return "lückenlos";
    return null}
  function tradeInOf(v){var t=String(v&&v.tradeIn||"").toLowerCase();if(t==="konkret"||t==="generell")return t;return /^ja|möglich/.test(t)?"generell":null}
  function avgKnown(items){var s=0,w=0;items.forEach(function(it){if(it[0]!=null){s+=it[0]*it[1];w+=it[1]}});return w>0?s/w:null}
  function histF(v){
    var o=isNum(v.owners)?(v.owners<=1?1:v.owners===2?0.7:v.owners===3?0.4:0.1):null;
    var u={privat:1,gewerblich:0.4,flotte:0.4,miete:0.3,taxi:0}[v.usage];
    var sb={"lückenlos":1,teilweise:0.5,fehlt:0}[serviceBookOf(v)];
    return avgKnown([[o,1],[u==null?null:u,1],[sb==null?null:sb,1.2]]);
  }
  function wetBelt(v){return /im Öl/.test(infoOf(v).note||"")||/im Öl/.test(v.maintNote||"")}
  function kurzF(v){var c=driveCat(v); // Mild-Hybride laufen über ihren Grundmotor (driveCat)
    if(c==="elektro"||c==="hybrid"||c==="plugin")return 1;
    if(c==="diesel")return rules().kurzDiesel/100;
    if(c==="gas")return 0.8;
    if(c==="benzin")return wetBelt(v)?0.8:1;
    return null}
  /* Akku/Reichweite (nur Elektroautos): Akkuzustand zählt am meisten; ohne Zertifikat 0.4 statt neutral (Händlerregel: unbekannter SOH = Risiko) */
  function battKwhOf(v){return isNum(v.batteryKwh)?v.batteryKwh:(infoOf(v).battKwh||null)}
  function rangeOf(v){if(isNum(v.rangeKm))return v.rangeKm;var mi=infoOf(v);if(!mi.range)return null;
    return isNum(v.batteryKwh)&&mi.battKwh?Math.round(mi.range*v.batteryKwh/mi.battKwh):mi.range}
  function battWarrantyLeft(v){var mi=infoOf(v),age=ageYears(v.ez);if(!mi.battYears||age==null||!isNum(v.km))return null;
    return {years:mi.battYears-age,km:mi.battKm-v.km}}
  function plugOf(v){return v.chargePlug||infoOf(v).plug||null}
  function akkuF(v){
    if(!isEv(v))return null;
    function cl(x){return Math.min(1,Math.max(0,x))}
    var soh=isNum(v.batterySoh)?cl((v.batterySoh-70)/20):0.4;           // 70 % → 0, 90 % → 1
    var rg=rangeOf(v),r=isNum(rg)?cl((rg-150)/200):null;                // WLTP 150 km → 0, 350 km → 1
    var wl=battWarrantyLeft(v),g=wl?(wl.years>0&&wl.km>0?cl(Math.min(wl.years/3,wl.km/50000)):0):null; // ≥ 3 J. und 50'000 km Rest → 1
    var pl=plugOf(v),plug=pl?(/chademo/i.test(pl)?0:1):null;
    var e=v.equip||{},hp=e.waermepumpe===true?1:e.waermepumpe===false?0:null;
    return avgKnown([[soh,3],[r,2],[g,2],[plug,1],[hp,1]]);
  }
  var EQUIP=[["aeb","Notbremsassistent",3],["klima","Klima",2],["ahk","Anhängerkupplung",1],["tempomat","Tempomat",1.5],["standheizung","Standheizung",0],["dachreling","Dachreling",1],["frontscheibenheizung","Frontscheibenheizung",1],["sitzheizung","Sitzheizung",1]];
  function ausstF(v){var e=v.equip||{},items=EQUIP.map(function(q){return [e[q[0]]===true?1:e[q[0]]===false?0:null,q[2]]});
    items.push([isNum(v.isofix)?(v.isofix>=3?1:v.isofix===2?0.8:v.isofix===1?0.2:0):null,3]);
    items.push([isNum(v.powerKw)?(v.powerKw>=85?1:v.powerKw>=70?0.5:0):null,1.5]);
    return avgKnown(items)}
  function equipText(v){var e=v.equip||{},yes=[],no=[];EQUIP.forEach(function(q){if(e[q[0]]===true)yes.push(q[1]);else if(e[q[0]]===false)no.push(q[1])});
    if(!yes.length&&!no.length)return null;return (yes.length?"✓ "+yes.join(", "):"")+(no.length?(yes.length?" · ":"")+"✗ "+no.join(", "):"")}
  function lenOf(v){return isNum(v.lengthMm)?v.lengthMm:((MODEL_INFO[v.model]||{}).len||null)}
  /* Platz nach Kofferraum (Liter, 5 Sitze; 12.2026, vorher Aussenlänge): Inseratwert trunkL, sonst Modellwert (Hybrid-/Elektroversion eigener Wert) */
  function trunkOf(v){if(isNum(v.trunkL)&&v.trunkL>100)return v.trunkL;var i=infoOf(v);return isNum(i.trunk)?i.trunk:null}
  function score(v,ctx){
    var W=weights(),R=rules(),age=ageYears(v.ez),known=isNum(v.km)&&isNum(v.price)&&age!=null;
    var ref=refPrice(v),priceOk=!!ref&&isNum(v.price);
    var t=tcoOf(v),L=lenOf(v),PL=trunkOf(v);
    function cl(x){return Math.min(1,Math.max(0,x))}
    var f={
      preis:priceOk?cl((ref.price-v.price)/ref.price*100/R.preisFull):(isNum(v.price)?R.preisNeutral/100:null), // zu wenig Vergleiche: neutral
      tco:(t&&ctx&&ctx.minTco)?cl(1-(t.total/ctx.minTco-1)*100/R.tcoZero):null,
      platz:PL?cl((1-R.schiebe/100)*cl((PL-R.platzMin)/(R.platzMax-R.platzMin))+R.schiebe/100*(v.slidingDoors===true?1:v.slidingDoors===false?0:0.5)):null,
      km:isNum(v.km)?cl(1-v.km/R.kmZero):null,
      alter:age!=null?cl(1-age/R.alterZero):null,
      hist:histF(v),
      kurz:kurzF(v),
      ausst:ausstF(v),
      reifen:TIRE[tiresOf(v)]?TIRE[tiresOf(v)].f:null,
      akku:akkuF(v),
      verk:v.seller==="garage"?1:R.verkPrivat/100,
      gf:neutralGF()||isEv(v)||isFullHybrid(v)?1:(v.gear==="manuell"?1:v.gear==="unklar"?0.5:0) // E-Auto und Vollhybrid: kein Schaltgetriebe-Risiko
    };
    // Neutral: fehlende weiche Teile fallen weg, die übrigen werden auf 100 hochgerechnet
    var drop=0,keep=0;Object.keys(W).forEach(function(k){if(SOFT[k]&&f[k]==null)drop+=W[k];else keep+=W[k]});
    if(drop>0&&keep>0){var sc0=(keep+drop)/keep,W2={};Object.keys(W).forEach(function(k){W2[k]=SOFT[k]&&f[k]==null?0:W[k]*sc0});W=W2}
    var p={},base=0,max=0;
    Object.keys(W).forEach(function(k){if(!(W[k]>0)){p[k]=null;return}p[k]=f[k]==null?null:f[k]*W[k];base+=p[k]||0;max+=p[k]==null?W[k]:p[k]});
    var bonus=(v.equip&&v.equip.ahk===true)?R.ahk:0; // Zusatzpunkte für Anhängerkupplung (fehlt die Angabe: kein Abzug)
    base=r1(Math.min(100,base+bonus));max=r1(Math.min(100,max+bonus));
    var total=(p.preis==null||!known||p.tco==null||p.platz==null)?null:base;
    var stufe=!known?"inc":total==null?"na":total>=75?"vh":total>=60?"h":"lo";
    return {f:f,p:p,W:W,base:base,total:total,max:max,bonus:bonus,priceNeutral:!priceOk&&isNum(v.price),stufe:stufe,age:age,known:known,tco:t,len:L};
  }
  var STUFE={vh:"sehr hoch",h:"hoch",lo:"unter 60",na:"teils unbewertet",inc:"Angaben fehlen"};
  var PART_LABEL={preis:"Preis vs. Markt",tco:"TCO",platz:"Platz",km:"km",alter:"Alter",hist:"Historie",kurz:"Kurzstrecke",ausst:"Ausstattung",reifen:"Bereifung",akku:"Akku/Reichweite",verk:"Verkäufer",gf:"Getriebe"};
  function deductions(s){
    var d=Object.keys(s.W).filter(function(k){return s.p[k]!=null&&s.W[k]>0}).map(function(k){return [PART_LABEL[k],s.W[k]-s.p[k]]});
    return d.filter(function(x){return x[1]>=1}).sort(function(a,b){return b[1]-a[1]}).slice(0,3)
      .map(function(x){return x[0]+" −"+Math.round(x[1])}).join(" · ");
  }

  /* ---------- Filter ---------- */
  function reasons(v,p,core){ // core: ohne Ansicht «Gemerkt»/«Schnäppchen» (für minTco, damit der Score nicht von der Ansicht abhängt)
    var w=[];
    if(v.status&&v.status!=="aktiv"){w.push(v.status==="entfernt"?"Inserat entfernt":(v.excludeReason||"ausgeschlossen"));return w}
    var mk=(state.marks[v.id]||{}).state;
    if(mk==="verworfen"){w.push("von dir verworfen");return w}
    if(!core&&state.favOnly&&mk==="merken")return w;
    if(!isNum(v.price))w.push("Preis fehlt");else if(!(v.price<p.maxPrice))w.push("über "+chfShort(p.maxPrice));
    if(isNum(v.km)&&v.km>p.maxKm)w.push("über "+num(p.maxKm)+" km");
    var a=ageYears(v.ez);if(a!=null&&a>p.maxAgeYears)w.push("älter als "+p.maxAgeYears+" J.");
    if(!(v.seats>=p.minSeats))w.push(v.seats?("nur "+v.seats+" Plätze"):"Sitzzahl unbestätigt");
    if(modelsOf(p).indexOf(v.model)<0)w.push("Modell abgewählt");
    if(v.platform&&p.platforms.indexOf(v.platform)<0)w.push("Plattform abgewählt");
    var dc=driveCat(v),dsel=drivesOf(p);
    var dm=driveMinOf(v);
    if(p.maxDrive&&!isNum(dm)){if(homeZip())w.push("Fahrzeit unbekannt")} // ohne Wohnort kein Suchradius (wie in der Suchanleitung)
    else if(p.maxDrive&&dm>p.maxDrive)w.push("über "+driveLabel(p.maxDrive).replace("≈ ",""));
    if(dc&&dsel.indexOf(dc)<0)w.push(DRIVE_LABEL[dc]+" abgewählt");
    else if(!dc&&dsel.length<DRIVES.length)w.push("Antrieb unklar");
    if(p.gear!=="alle"&&v.gear!==p.gear)w.push(v.gear==="unklar"?"Getriebe unklar":"anderes Getriebe");
    if(!core&&state.favOnly&&mk!=="merken")w.push("nicht gemerkt");
    if(!core&&state.dealOnly&&!dealPct(v))w.push("kein Schnäppchen");
    return w;
  }
  /* Referenz für die TCO-Punkte: günstigstes passendes Auto, immer über alle Ansichten (22.11.2026) */
  function minTcoOf(vs,p){var m=null;vs.forEach(function(v){if(reasons(v,p,true).length)return;var t=tcoOf(v);if(t&&(m==null||t.total<m))m=t.total});return m}
  function normal(p){var c=clone(p||DEFAULTS);
    return {maxPrice:+c.maxPrice,maxKm:+c.maxKm,maxAgeYears:+c.maxAgeYears,minSeats:+c.minSeats,drives:drivesOf(c).slice().sort(),gear:c.gear||"alle",gearFuel:c.gearFuel==="bevorzugen"?"bevorzugen":"neutral",maxDrive:+(c.maxDrive||0),weights:normW(c.weights),tco:normT(c.tco),rules:normR(c.rules),models:modelsOf(c).sort(),platforms:(c.platforms||[]).slice().sort()}}
  function normW(w){if(w&&Object.keys(W_OLD).every(function(k){return +w[k]===W_OLD[k]})&&!("hist" in w))w=null;var o={};Object.keys(W_DEF).forEach(function(k){o[k]=w&&isNum(+w[k])&&w[k]!==null?+w[k]:W_DEF[k]});return o}
  function normT(t){var o={};Object.keys(T_DEF).forEach(function(k){o[k]=t&&t[k]!=null&&isNum(+t[k])?+t[k]:T_DEF[k]});return o}
  function isDirty(){return !!state.saved&&JSON.stringify(normal(state.saved))!==JSON.stringify(normal(state.params))}
  function driveLabel(m,short){m=Math.round(m);var t=m<60?("≈ "+m+" min"):("≈ "+Math.floor(m/60)+" h"+(m%60?" "+("0"+(m%60)).slice(-2):""));var h=homeName();return short||!h?t:t+" ab "+h}

  /* ---------- Wohnort und Fahrzeit (12.2026) ----------
     Fahrzeit = 5 Min. + 0.9 Min. pro km Luftlinie zwischen den PLZ-Mittelpunkten bis 50 km, darüber 0.8 Min. pro km (längere Strecken meist Autobahn),
     plus 30 Min. über die Alpen (TI, GR, VS auf genau einer Seite oder in verschiedenen dieser Kantone).
     Geeicht an 270 geschätzten Fahrzeiten einer bestehenden Instanz (12.2026): mittlere Abweichung auf der Testhälfte 6.3 Min. (vorher 7.1). */
  var PLZ_T=null,PLZ_N=null,PLZ_U=null,ALPS={TI:1,GR:1,VS:1};
  function nameKey(s){s=String(s||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\bsaint\b|\bsankt\b/g,"st").replace(/\s+\(?[a-z]{2}\)?$/,"");return s.replace(/[^a-z]/g,"")}
  function plzLoad(){if(PLZ_T)return;PLZ_T=Object.create(null);PLZ_N=Object.create(null);PLZ_U=Object.create(null);if(typeof PLZ_RAW!=="string")return;
    function put(name,kt,z){var k=nameKey(name);if(!k)return;if(!PLZ_N[k+"|"+kt])PLZ_N[k+"|"+kt]=z;
      var u=PLZ_U[k];PLZ_U[k]=u===undefined||u===z?z:(u&&plzInfo(u)&&plzInfo(u).k===kt?u:null)} // PLZ_U: Name ohne Kanton, nur wenn eindeutig
    PLZ_RAW.split("\n").forEach(function(l){var f=l.split("|");if(f.length<5)return;PLZ_T[f[0]]={n:f[1],k:f[2],la:+f[3],lo:+f[4]};
      put(f[1],f[2],f[0]);put(f[1].replace(/\s+\d+$/,""),f[2],f[0]);
      if(/\//.test(f[1]))f[1].split("/").forEach(function(p){put(p,f[2],f[0])})}); // zweisprachig, z.B. «Fribourg/Freiburg»
    if(typeof PLZ_ALIAS_RAW==="string")PLZ_ALIAS_RAW.split("\n").forEach(function(l){var f=l.split("|");if(f.length<3)return;put(f[0],f[1],f[2])});
    [["Hatswil","TG","8580"],["St-Légier","VD","1806"]].forEach(function(a){put(a[0],a[1],a[2])})} // Weiler ohne eigene PLZ
  function plzInfo(z){plzLoad();return PLZ_T[String(z||"")]||null}
  /* PLZ eines Inserats: Feld zip, sonst «1234 Ort» oder «Ort KT» aus location */
  function zipOf(v){plzLoad();var z=String(v&&v.zip||"");if(PLZ_T[z])return z;var loc=String(v&&v.location||"").trim();
    var m=/^(\d{4})\b/.exec(loc)||/\b(\d{4})\b/.exec(loc);if(m&&PLZ_T[m[1]])return m[1];
    m=/^(.*?)[\s,]+\(?([A-Z]{2})\)?$/.exec(loc);if(!m){var u=PLZ_U[nameKey(loc)];return u||null} // ohne Kanton: nur eindeutige Namen
    /* ganzer Name, sonst Teile von Doppelnamen wie «Hausen bei Brugg», «Klus-Balsthal», «Courtepin/Wallenried» */
    var parts=[m[1]].concat(m[1].split(/\s*\/\s*|\s+bei\s+|-/));
    for(var i=0;i<parts.length;i++){var k=PLZ_N[nameKey(parts[i])+"|"+m[2]];if(k)return k}
    return null}
  function distKm(a,b){var R=6371,r=Math.PI/180,p1=a.la*r,p2=b.la*r,dp=p2-p1,dl=(b.lo-a.lo)*r;
    var h=Math.sin(dp/2)*Math.sin(dp/2)+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)*Math.sin(dl/2);return 2*R*Math.asin(Math.sqrt(h))}
  function driveMinBetween(z1,z2){var a=plzInfo(z1),b=plzInfo(z2);if(!a||!b)return null;
    var d=distKm(a,b),alp=(ALPS[a.k]||ALPS[b.k])&&a.k!==b.k?30:0;return Math.round(5+0.9*Math.min(d,50)+0.8*Math.max(0,d-50)+alp)}
  function homeZip(){return state.profile&&plzInfo(state.profile.zip)?String(state.profile.zip):null}
  function homeName(){var z=homeZip();if(!z)return "";return plzInfo(z).n}
  /* Mit Wohnort im Profil: aus PLZ berechnet. Ohne Profil (ältere Instanzen): gespeicherter Wert driveMin. */
  function driveMinOf(v){var h=homeZip();if(!h)return isNum(v&&v.driveMin)?v.driveMin:null;var z=zipOf(v);return z?driveMinBetween(h,z):null}

  /* ---------- Profil (12.2026): Nutzung bestimmt Standardgewichte, Regeln und Annahmen; die Regler bleiben verstellbar ---------- */
  var PROFILE_DEF={zip:"",place:"",classes:["van","suv","suv-kompakt","kombi"],kurz:"gemischt",laden:"keine",lang:false,platz:"gross",kinder:false,seats7:false,kmYear:12000,budget:500};
  var BASE_W=clone(W_DEF),BASE_R=clone(R_DEF),BASE_T=clone(T_DEF),BASE_D=clone(DEFAULTS);
  function normProfile(p){var o=Object.assign(clone(PROFILE_DEF),p||{});o.zip=String(o.zip||"").trim();
    o.classes=(Array.isArray(o.classes)?o.classes:PROFILE_DEF.classes).filter(function(c){return CLASSES.some(function(x){return x[0]===c})});if(!o.classes.length)o.classes=PROFILE_DEF.classes.slice();
    if(["oft","gemischt","selten"].indexOf(o.kurz)<0)o.kurz="gemischt";if(o.laden!=="zuhause")o.laden="keine";
    if(["klein","mittel","gross"].indexOf(o.platz)<0)o.platz="gross";o.lang=!!o.lang;o.kinder=!!o.kinder;o.seats7=!!o.seats7;
    o.kmYear=Math.max(1000,+o.kmYear||12000);o.budget=Math.max(0,+o.budget||0);return o}
  function homeCharge(){return !!(state.profile&&state.profile.laden==="zuhause")}
  function modelsOfClasses(cls){return KATALOG.filter(function(m){return cls.indexOf(m.cls)>=0}).map(function(m){return m.key})}
  /* Setzt W_DEF, R_DEF, T_DEF und DEFAULTS aus dem Profil (in place, weil der übrige Code sie direkt liest). Ohne Profil: bisherige Standardwerte. */
  function applyProfile(raw){
    var pr=raw?normProfile(raw):null;state.profile=pr;
    var w=clone(BASE_W),r=clone(BASE_R),t=clone(BASE_T),d=clone(BASE_D);
    if(pr){
      w.kurz={oft:6,gemischt:4,selten:2}[pr.kurz];r.kurzDiesel={oft:15,gemischt:50,selten:85}[pr.kurz];
      w.platz={gross:15,mittel:12,klein:8}[pr.platz];r.platzMin={gross:400,mittel:400,klein:350}[pr.platz];r.platzMax={gross:850,mittel:750,klein:650}[pr.platz];
      r.schiebe=pr.kinder&&pr.classes.indexOf("van")>=0?30:0;
      w.akku=pr.lang?8:5;
      t.kmYear=pr.kmYear;t.strom=pr.laden==="zuhause"?0.30:0.50;
      d.models=modelsOfClasses(pr.classes);d.modelsRev=2;d.drives=DRIVES.map(function(x){return x[0]});d.minSeats=pr.seats7?7:5; // drives und modelsRev: keine Nachträge alter Modelllisten (modelsOf)
    }
    [[W_DEF,w],[R_DEF,r],[T_DEF,t],[DEFAULTS,d]].forEach(function(x){Object.keys(x[0]).forEach(function(k){delete x[0][k]});Object.assign(x[0],x[1])});
    return pr}
