/* Page « Voitures neuves » (03/12/2026, demandes d'Ahmed) : une marque à la fois (toucher un logo) ; recherche + filtres en boutons
   (budget, énergie, carrosserie, boîte, places, transmission, équipements) avec le nombre de modèles sur chaque bouton ; tri ;
   chaque version et sa fiche technique (faits écrits par la source seulement).
   Règle § 60 : la page ne contient qu'UNE ligne par modèle ; versions et fiches sont écrites ici depuis donnees/neuf.json
   au premier geste (toucher un logo, un bouton, la recherche). Sans ce script, les lignes des modèles restent lisibles. */
(function () {
  var fiches = document.getElementById("fiches-marques");
  if (!fiches) return;
  var $ = function (id) { return document.getElementById(id); };
  var q = $("neuf-q"), nEl = $("neuf-n"), tri = $("neuf-tri"), eff = $("neuf-effacer"), res = $("neuf-resultats"), acc = $("neuf-accueil");
  var html = document.documentElement, ar = html.lang === "ar", racine = html.dataset.racine || "";
  html.classList.add("js-neuf");
  var sections = [].slice.call(fiches.querySelectorAll(".fiche-marque"));
  var cartes = [], choix = {}, chargement = null, pret = false;

  function T(fr, a) { return ar ? a : fr; }
  function nb(n) { return ar ? String(n) : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }
  function dt(n) { return ar ? n + " د" : nb(n) + " DT"; }
  function dec(x) { return String(x).replace(".", ","); }
  function norm(t) { return (t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim(); }
  function slug(t) { return norm(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function el(tag, cls, txt) { var x = document.createElement(tag); if (cls) x.className = cls; if (txt != null) x.textContent = txt; return x; }

  function energie(v) {
    var t = (((v.fiche || {}).energie) || v.energie || "").toLowerCase();
    if (t.indexOf("électrique") >= 0 && t.indexOf("hybride") < 0 && t.indexOf("reev") < 0) return "el";
    if (t.indexOf("hybride") >= 0 || t.indexOf("reev") >= 0) return "hy";
    return t.indexOf("diesel") >= 0 ? "di" : t.indexOf("essence") >= 0 ? "es" : "";
  }
  var MOTIFS_CA = [["pu", /pick/], ["ut", /utilitaire|fourgon/], ["mo", /monospace|ludospace|minivan/], ["br", /break/],
    ["co", /coupé|coupe|cabrio|roadster/], ["su", /suv|crossover|4x4|tout-terrain/], ["be", /berline|sedan/], ["cp", /compacte|hatch/], ["ci", /citadine|mini/]];
  function carro(v, parDefaut) {
    var t = (((v.fiche || {}).carrosserie) || "").toLowerCase();
    for (var i = 0; i < MOTIFS_CA.length; i++) if (MOTIFS_CA[i][1].test(t)) return MOTIFS_CA[i][0];
    return parDefaut || "";
  }
  function boite(v) { var t = (((v.fiche || {}).boite) || v.boite || "").toLowerCase(); return t.indexOf("auto") >= 0 ? "a" : t.indexOf("manu") >= 0 ? "m" : ""; }

  var EQ = { camera: ["Caméra de recul", "كاميرا خلفية"], camera360: ["Caméra 360°", "كاميرا 360°"], carplay: ["Apple CarPlay", "Apple CarPlay"],
    android_auto: ["Android Auto", "Android Auto"], gps: ["GPS", "GPS"], clim: ["Climatisation", "مكيف"], clim_auto: ["Clim automatique", "مكيف أوتوماتيكي"],
    regulateur: ["Régulateur de vitesse", "مثبت السرعة"], regulateur_adaptatif: ["Régulateur adaptatif", "مثبت سرعة تكيفي"], limiteur: ["Limiteur", "محدد السرعة"],
    toit_pano: ["Toit panoramique", "سقف بانورامي"], toit_ouvrant: ["Toit ouvrant", "سقف متحرك"], cuir: ["Sièges cuir", "مقاعد جلد"],
    sieges_chauffants: ["Sièges chauffants", "مقاعد مدفأة"], sans_cle: ["Démarrage sans clé", "تشغيل بدون مفتاح"], freinage_auto: ["Freinage d’urgence auto", "فرملة طوارئ آلية"],
    angle_mort: ["Angle mort", "مراقبة النقطة العمياء"], maintien_voie: ["Maintien de voie", "المحافظة على المسار"], radar_ar: ["Radar de recul", "رادار خلفي"],
    radar_av: ["Radar avant", "رادار أمامي"], phares_led: ["Phares LED", "أضواء LED"], jantes_alu: ["Jantes alu", "جنوط ألمنيوم"], bluetooth: ["Bluetooth", "Bluetooth"],
    ecran: ["Écran tactile", "شاشة لمس"], isofix: ["Isofix", "Isofix"], abs: ["ABS", "ABS"], esp: ["ESP", "ESP"], start_stop: ["Start & Stop", "Start & Stop"],
    frein_elec: ["Frein de parking électrique", "فرامل يد كهربائية"], compteur_num: ["Compteur numérique", "عداد رقمي"], vitres_elec: ["Vitres électriques", "نوافذ كهربائية"],
    retro_elec: ["Rétros électriques", "مرايا كهربائية"] };

  function ficheHtml(f) {
    var dl = el("dl", "fiche-v");
    function ajoute(t, v) { var d = el("div"); d.appendChild(el("dt", null, t)); d.appendChild(el("dd", null, v)); dl.appendChild(d); }
    if (f.ch) ajoute(T("Puissance", "القوة"), f.ch + T(" ch", " حصان") + (f.nm ? " · " + f.nm + " Nm" : ""));
    if (f.cv) ajoute(T("Puissance fiscale", "القوة الجبائية"), f.cv + T(" CV", " خيول"));
    if (f.cm3) ajoute(T("Cylindrée", "سعة المحرك"), nb(f.cm3) + T(" cm³", " سم³"));
    if (f.boite) ajoute(T("Boîte", "علبة السرعة"), (f.boite.indexOf("auto") >= 0 ? T("Automatique", "أوتوماتيكية") : T("Manuelle", "يدوية")) + (f.rapports ? T(" (" + f.rapports + " rapports)", " (" + f.rapports + " سرعات)") : ""));
    var tr = { traction: T("Traction (avant)", "دفع أمامي"), propulsion: T("Propulsion (arrière)", "دفع خلفي"), integrale: T("Intégrale", "دفع رباعي"), "intégrale": T("Intégrale", "دفع رباعي"), "4x4": "4x4" }[f.transmission];
    if (tr) ajoute(T("Transmission", "نظام الدفع"), tr);
    if (f.conso) ajoute(T("Consommation", "الاستهلاك"), dec(f.conso) + T(" L/100 km", " ل/100 كم"));
    if (f.kwh100) ajoute(T("Consommation", "الاستهلاك"), dec(f.kwh100) + " kWh/100 km");
    if (f.autonomie) ajoute(T("Autonomie électrique", "المدى الكهربائي"), nb(f.autonomie) + T(" km", " كم") + (f.batt ? " · " + dec(f.batt) + " kWh" : ""));
    if (f.places || f.portes) ajoute(T("Places / portes", "المقاعد / الأبواب"), (f.places || "—") + " / " + (f.portes || "—"));
    if (f.coffre) ajoute(T("Coffre", "صندوق الأمتعة"), nb(f.coffre) + T(" L", " ل"));
    if (f.long) ajoute(T("Dimensions (L × l × h)", "الأبعاد (ط × ع × ا)"), [f.long, f.larg, f.haut].filter(Boolean).join(" × ") + T(" mm", " مم"));
    if (f.reservoir) ajoute(T("Réservoir", "خزان الوقود"), f.reservoir + T(" L", " ل"));
    if (f.vmax || f.acc) ajoute(T("Vitesse maxi / 0-100", "السرعة القصوى / 0-100"), (f.vmax ? f.vmax + T(" km/h", " كم/س") : "—") + " / " + (f.acc ? dec(f.acc) + T(" s", " ث") : "—"));
    if (f.co2) ajoute("CO₂", f.co2 + T(" g/km", " غ/كم"));
    if (f.jantes_po) ajoute(T("Jantes", "الجنوط"), f.jantes_po + T(" pouces", " بوصة"));
    if (f.ecran_po) ajoute(T("Écran central", "الشاشة المركزية"), dec(f.ecran_po) + T(" pouces", " بوصة"));
    if (f.gar_ans) ajoute(T("Garantie", "الضمان"), f.gar_ans + T(" ans", " سنوات") + (f.gar_km ? T(" ou ", " أو ") + nb(f.gar_km) + T(" km", " كم") : ""));
    if (f.gar_bat_ans) ajoute(T("Garantie batterie", "ضمان البطارية"), f.gar_bat_ans + T(" ans", " سنوات") + (f.gar_bat_km ? T(" ou ", " أو ") + nb(f.gar_bat_km) + T(" km", " كم") : ""));
    var eq = (f.eq || []).filter(function (c) { return EQ[c]; }).map(function (c) { return EQ[c][ar ? 1 : 0]; });
    if (eq.length) { var d = el("div", "large"); d.appendChild(el("dt", null, T("Équipements", "التجهيزات"))); d.appendChild(el("dd", null, eq.join(ar ? "، " : ", "))); dl.appendChild(d); }
    return dl.children.length ? dl : null;
  }

  function construire(d) {
    var par = {};
    (d.versions || []).forEach(function (v) { var k = slug(v.marque); (par[k] = par[k] || {}); (par[k][v.modele] = par[k][v.modele] || []).push(v); });
    sections.forEach(function (s) {
      var mq = s.id.replace("marque-", ""), ul = s.querySelector(".resume-mq"), logo = s.querySelector("h2 .logo-mq"), nomMq = s.querySelector("h2 > span").textContent;
      if (!ul || !par[mq]) return;
      var zone = s.querySelector(".cartes-neuf");
      [].forEach.call(ul.querySelectorAll("li"), function (li) {
        var m = li.dataset.mo, vs = (par[mq][m] || []).slice().sort(function (a, b) { return a.prix - b.prix; });
        if (!vs.length) return;
        var c = el("article", "modele-neuf"); c.dataset.q = (nomMq + " " + m).toLowerCase();
        var pm = el("p", "mq-carte"); if (logo) pm.appendChild(logo.cloneNode(true)); pm.appendChild(document.createTextNode(nomMq)); c.appendChild(pm);
        c.appendChild(el("h3", null, m));
        var pp = el("p", "des-prix"); pp.appendChild(document.createTextNode(T("à partir de ", "ابتداءً من "))); pp.appendChild(el("b", null, dt(vs[0].prix)));
        pp.appendChild(el("small", null, " · " + vs.length + " " + (vs.length > 1 ? T("versions", "نسخ") : T("version", "نسخة")))); c.appendChild(pp);
        var liste = el("ul", "versions");
        vs.forEach(function (v) {
          var f = v.fiche || {}, l = el("li");
          l.dataset.p = v.prix; l.dataset.en = energie(v); l.dataset.ca = carro(v, li.dataset.ca); l.dataset.bo = boite(v);
          l.dataset.pl = f.places || ""; l.dataset.tr = /int[ée]grale|4x4/.test(f.transmission || "") ? "4" : ""; l.dataset.eq = (f.eq || []).join(" ");
          l.dataset.ch = f.ch || ""; l.dataset.co = f.conso || "";
          var nom = v.version && v.version.indexOf("à partir de") !== 0 ? v.version : T("version d’entrée", "النسخة الأساسية");
          var fh = ficheHtml(f), tete = el("span", null, nom);
          var court = [f.ch ? f.ch + T(" ch", " حصان") : "", f.boite ? (f.boite.indexOf("auto") >= 0 ? T("auto", "أوتوماتيك") : T("manuelle", "يدوية")) : "",
            f.conso ? dec(f.conso) + T(" L/100", " ل/100") : ""].filter(Boolean).join(" · ");
          if (court) tete.appendChild(el("small", null, court));
          if (fh) {
            var det = el("details"), sm = el("summary"); sm.appendChild(tete); sm.appendChild(el("b", null, dt(v.prix)));
            det.appendChild(sm); det.appendChild(fh); l.appendChild(det);
          } else { var dv = el("div", "v-sans"); dv.appendChild(tete); dv.appendChild(el("b", null, dt(v.prix))); l.appendChild(dv); }
          liste.appendChild(l);
        });
        c.appendChild(liste); c._chez = zone; zone.appendChild(c); cartes.push(c);
      });
      ul.remove();
    });
    pret = true;
  }
  function charger() {
    if (!chargement) {
      nEl.textContent = T("Chargement des versions…", "تحميل النسخ…");
      chargement = fetch(racine + "donnees/neuf.json", { cache: "no-cache" }).then(function (r) { return r.json(); })
        .then(function (d) { construire(d); nEl.textContent = ""; })
        .catch(function () { nEl.textContent = T("Versions indisponibles pour le moment : réessayez.", "النسخ غير متاحة حالياً: أعد المحاولة."); chargement = null; });
    }
    return chargement;
  }

  function versionOk(li) {
    var d = li.dataset;
    for (var g in choix) {
      var vals = choix[g]; if (!vals || !vals.length) continue;
      var ok;
      if (g === "eq") ok = vals.every(function (v) { return (" " + d.eq + " ").indexOf(" " + v + " ") >= 0; });
      else ok = vals.some(function (v) {
        if (g === "budget") { var b = v.split("-"), p = +d.p; return p >= +b[0] && (!+b[1] || p <= +b[1]); }
        if (g === "pl") { var r = v.split("-"), n = +d.pl; return !!n && n >= +r[0] && n <= +(r[1] || r[0]); }
        return d[g] === v;
      });
      if (!ok) return false;
    }
    return true;
  }
  function carteOk(c) {
    var t = norm(q.value);
    if (t && norm(c.dataset.q).indexOf(t) < 0) return false;
    return [].some.call(c.querySelectorAll(".versions li"), versionOk);
  }
  function actif() { return !!norm(q.value) || Object.keys(choix).some(function (g) { return choix[g].length; }); }
  function compter() {
    if (!pret) return;
    document.querySelectorAll("#outils-neuf .choix").forEach(function (bloc) {
      var g = bloc.dataset.f;
      bloc.querySelectorAll("button").forEach(function (bt) {
        var sauve = choix[g]; choix[g] = [bt.dataset.v];
        var n = cartes.filter(carteOk).length;
        if (sauve) choix[g] = sauve; else delete choix[g];
        bt.querySelector(".cpt").textContent = nb(n);
        bt.disabled = !n && bt.getAttribute("aria-pressed") !== "true";
      });
    });
  }
  function valeurTri(c) {
    var lis = [].filter.call(c.querySelectorAll(".versions li"), function (li) { return !li.hidden; }), k = tri.value;
    if (k === "ch") return -Math.max.apply(null, lis.map(function (li) { return +li.dataset.ch || 0; }));
    if (k === "conso") return Math.min.apply(null, lis.map(function (li) { return +li.dataset.co || 99; }));
    var p = Math.min.apply(null, lis.map(function (li) { return +li.dataset.p; }));
    return k === "prix-" ? -p : p;
  }
  function majPrix(c) {
    var lis = [].filter.call(c.querySelectorAll(".versions li"), function (li) { return !li.hidden; });
    c.querySelector(".des-prix b").textContent = dt(Math.min.apply(null, lis.map(function (li) { return +li.dataset.p; })));
  }
  function filtrer() {
    if (!pret) return;
    cartes.forEach(function (c) { c._chez.appendChild(c); c.querySelectorAll(".versions li").forEach(function (li) { li.hidden = false; }); majPrix(c); });
    var on = actif();
    res.hidden = !on; acc.hidden = on; tri.hidden = !on; eff.hidden = !on;
    var nplus = ["bo", "pl", "tr", "eq"].reduce(function (s, g) { return s + ((choix[g] || []).length); }, 0);
    $("neuf-nplus").textContent = nplus || ""; $("neuf-nplus").hidden = !nplus;
    compter();
    sections.forEach(function (s) { s.classList.remove("vue"); });
    if (!on) {
      nEl.textContent = "";
      if (location.hash.indexOf("#marque-") === 0) choisir(location.hash.slice(8));
      return;
    }
    var ok = cartes.filter(carteOk);
    ok.forEach(function (c) { c.querySelectorAll(".versions li").forEach(function (li) { li.hidden = !versionOk(li); }); majPrix(c); });
    ok.sort(function (a, b) { return valeurTri(a) - valeurTri(b); }).forEach(function (c) { res.appendChild(c); });
    nEl.textContent = ok.length ? (ar ? ok.length + " طراز" : nb(ok.length) + (ok.length > 1 ? " modèles" : " modèle")) : T("Aucun modèle : retirez un critère.", "لا شيء: احذف معياراً");
  }
  function choisir(s, defiler) {
    sections.forEach(function (x) { x.classList.toggle("vue", x.id === "marque-" + s); });
    document.querySelectorAll(".tuile,.mini").forEach(function (t) { t.classList.toggle("choisie", t.dataset.marque === s); });
    var x = $("marque-" + s);
    if (x && defiler) x.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function toutEffacer() {
    choix = {}; q.value = "";
    document.querySelectorAll("#outils-neuf .choix button").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
  }
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[data-marque]");
    if (a) {
      ev.preventDefault(); toutEffacer();
      history.replaceState(null, "", "#marque-" + a.dataset.marque);
      choisir(a.dataset.marque, true);
      charger().then(filtrer); return;
    }
    var bt = ev.target.closest && ev.target.closest("#outils-neuf .choix button");
    if (bt) {
      var bloc = bt.parentNode, g = bloc.dataset.f, v = bt.dataset.v, l = choix[g] || [], deja = l.indexOf(v) >= 0;
      if (bloc.hasAttribute("data-multi")) l = deja ? l.filter(function (x) { return x !== v; }) : l.concat([v]);
      else l = deja ? [] : [v];
      choix[g] = l;
      bloc.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", l.indexOf(b.dataset.v) >= 0 ? "true" : "false"); });
      charger().then(filtrer);
    }
  });
  eff.addEventListener("click", function () { toutEffacer(); filtrer(); });
  q.addEventListener("focus", charger);
  q.addEventListener("input", function () { charger().then(filtrer); });
  tri.addEventListener("change", filtrer);
  document.querySelector(".plus-f") && document.querySelector(".plus-f").addEventListener("toggle", charger);
  if (location.hash.indexOf("#marque-") === 0) { choisir(location.hash.slice(8), true); charger().then(filtrer); }
  window.chargerNeuf = charger; // crochet des tests
})();
