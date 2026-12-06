/* Page « Voitures neuves » (03/12/2026, demandes d'Ahmed) : une marque à la fois (toucher un logo) ; MÊMES filtres que les annonces
   (« pourquoi ce n'est pas le même filtre que les voitures d'occasion ? », puis « pourquoi le filtre ouvre une nouvelle fenêtre ? ») :
   barre de recherche, filtres essentiels visibles (marque, modèle, prix) + « + Plus de filtres » SUR PLACE (comme l'Immobilier), bouton
   « Voir les N versions » en dessous, « Trier » au-dessus des résultats, puces des filtres actifs retirables, « Tout effacer ».
   Bloc écrit par tools/blocs_vo.py (coquille_filtres + bloc_filtres_neuf) : un choix n'existe que si au moins une version l'a.
   Chaque version et sa fiche technique (faits écrits par la source seulement) ; photo du modèle si donnees/neuf.json en donne une
   (champ « photo », crédit « photo_credit »), sinon le logo de la marque.
   Règle § 60 : la page ne contient qu'UNE ligne par modèle ; versions, fiches et photos sont écrites ici depuis donnees/neuf.json
   au premier geste (toucher un logo, le bloc des filtres, la recherche). Sans ce script, les lignes des modèles restent lisibles. */
(function () {
  var fiches = document.getElementById("fiches-marques");
  if (!fiches) return;
  var $ = function (id) { return document.getElementById(id); };
  var q = $("neuf-q"), nEl = $("neuf-n"), tri = $("neuf-tri"), res = $("neuf-resultats"), acc = $("neuf-accueil");
  var panneau = $("panneau"), puces = $("puces"), voir = $("voir-n");
  var html = document.documentElement, ar = html.lang === "ar", racine = html.dataset.racine || "";
  html.classList.add("js-neuf");
  var sections = [].slice.call(fiches.querySelectorAll(".fiche-marque"));
  var cartes = [], chargement = null, pret = false, applique = [], tout = false;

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


  // libellés des équipements : ceux des cases du bloc des filtres (dans la langue de la page, une seule liste : tools/blocs_vo.py EQ_NEUF)
  var EQ = {};
  [].forEach.call(document.querySelectorAll("input[data-eq]"), function (c) { var l = c.closest("label"); EQ[c.dataset.eq] = l ? l.textContent.trim() : c.dataset.eq; });
  // modèles de chaque marque, lus dans la page (liste « Modèle » utilisable avant le chargement des données)
  var MODELES = {};
  sections.forEach(function (s) { MODELES[s.id.replace("marque-", "")] = [].map.call(s.querySelectorAll(".resume-mq li[data-mo]"), function (li) { return li.dataset.mo; }); });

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
    var eq = (f.eq || []).filter(function (c) { return EQ[c]; }).map(function (c) { return EQ[c]; });
    if (eq.length) { var d = el("div", "large"); d.appendChild(el("dt", null, T("Équipements", "التجهيزات"))); d.appendChild(el("dd", null, eq.join(ar ? "، " : ", "))); dl.appendChild(d); }
    return dl.children.length ? dl : null;
  }

  // photo du modèle (03/12/2026, Ahmed : « les voitures neuves auront des photos ») : champ « photo » d'une version du modèle (lien de
  // l'image, jamais copiée), crédit « photo_credit » (texte, ou {auteur, licence, lien}) ; image qui ne charge pas -> logo de la marque
  function photoModele(vs, logo) {
    var v = vs.filter(function (x) { return x.photo; })[0];
    var fig = el("figure", "ph-neuf");
    if (!v) { fig.classList.add("sans-photo"); if (logo) fig.appendChild(logo.cloneNode(true)); return fig; }
    var img = el("img");
    [["alt", ""], ["loading", "lazy"], ["decoding", "async"], ["referrerpolicy", "no-referrer"], ["width", "320"], ["height", "180"]].forEach(function (a) { img.setAttribute(a[0], a[1]); });
    img.addEventListener("error", function () { img.remove(); fig.classList.add("sans-photo"); if (logo) fig.insertBefore(logo.cloneNode(true), fig.firstChild); });
    img.src = v.photo;
    fig.appendChild(img);
    var c = v.photo_credit;
    if (c) {
      var cap = el("figcaption", "credit-ph");
      if (typeof c === "string") cap.textContent = T("Photo : ", "الصورة: ") + c;
      else {
        cap.appendChild(document.createTextNode(T("Photo : ", "الصورة: ") + [c.auteur, c.licence].filter(Boolean).join(", ")));
        if (c.lien) { var a = el("a", null, T(" (source)", " (المصدر)")); a.href = c.lien; a.target = "_blank"; a.rel = "noopener nofollow"; cap.appendChild(a); }
      }
      fig.appendChild(cap);
    }
    return fig;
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
        var nom = vs[0].marque || nomMq;   // 03/12 : nom de la marque depuis les données (le 1er <span> du titre est la pastille « B » des marques sans logo)
        var c = el("article", "modele-neuf"); c.dataset.q = (nom + " " + m).toLowerCase();
        c.appendChild(photoModele(vs, logo));
        var pm = el("p", "mq-carte"); if (logo) pm.appendChild(logo.cloneNode(true)); pm.appendChild(document.createTextNode(nom)); c.appendChild(pm);
        c.appendChild(el("h3", null, m));
        var pp = el("p", "des-prix"); pp.appendChild(document.createTextNode(T("à partir de ", "ابتداءً من "))); pp.appendChild(el("b", null, dt(vs[0].prix)));
        pp.appendChild(el("small", null, " · " + vs.length + " " + (vs.length > 1 ? T("versions", "نسخ") : T("version", "نسخة")))); c.appendChild(pp);
        var liste = el("ul", "versions");
        vs.forEach(function (v) {
          var f = v.fiche || {}, l = el("li"), D = l.dataset;
          D.p = v.prix; D.en = energie(v); D.ca = carro(v, li.dataset.ca); D.bo = boite(v); D.mq = mq; D.mo = m;
          D.pl = f.places || ""; D.po = f.portes || ""; D.cv = f.cv || v.cv || ""; D.ch = f.ch || ""; D.co = f.conso || ""; D.au = f.autonomie || ""; D.ga = f.gar_ans || "";
          D.tr = f.transmission === "traction" ? "t" : f.transmission === "propulsion" ? "p" : /int[ée]grale|4x4/.test(f.transmission || "") ? "i" : "";
          D.eq = (f.eq || []).join(" ");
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
        .then(function (d) { construire(d); nEl.textContent = ""; majBouton(); })
        .catch(function () { nEl.textContent = T("Versions indisponibles pour le moment : réessayez.", "النسخ غير متاحة حالياً: أعد المحاولة."); chargement = null; });
    }
    return chargement;
  }

  // ---- filtres : chaque contrôle « n-… » du bloc a son test sur les données d'une version (li.dataset)
  var TESTS = {
    "n-marque": function (d, v) { return d.mq === v; }, "n-modele": function (d, v) { return d.mo === v; },
    "n-pmin": function (d, v) { return +d.p >= +v; }, "n-pmax": function (d, v) { return +d.p <= +v; },
    "n-energie": function (d, v) { return d.en === v; }, "n-carro": function (d, v) { return d.ca === v; },
    "n-boite": function (d, v) { return d.bo === v; }, "n-tr": function (d, v) { return d.tr === v; },
    "n-places": function (d, v) { return !!d.pl && (+v >= 9 ? +d.pl >= 9 : +d.pl === +v); },
    "n-portes": function (d, v) { return +d.po === +v; },
    "n-cv": function (d, v) { var c = +d.cv; return !!c && (+v <= 4 ? c <= 4 : +v >= 10 ? c >= 10 : c === +v); },
    "n-ch": function (d, v) { return +d.ch >= +v; }, "n-conso": function (d, v) { return !!d.co && +d.co <= +v; },
    "n-auto": function (d, v) { return +d.au >= +v; }, "n-gar": function (d, v) { return +d.ga >= +v; }
  };
  [].forEach.call(document.querySelectorAll("input[data-eq]"), function (c) {
    TESTS[c.id] = function (d) { return (" " + d.eq + " ").indexOf(" " + c.dataset.eq + " ") >= 0; };
  });
  function F(id) { var x = $(id); return !x ? "" : x.type === "checkbox" ? (x.checked ? "1" : "") : x.value; }
  function vider(x) { if (x.type === "checkbox") x.checked = false; else if (x.tagName === "SELECT") x.selectedIndex = 0; else x.value = ""; }
  // filtres choisis dans le bloc : [id, valeur]
  function choisis() { return Object.keys(TESTS).filter(function (id) { return $(id) && F(id) !== ""; }).map(function (id) { return [id, F(id)]; }); }
  function versionOk(li, liste) { return liste.every(function (x) { return TESTS[x[0]](li.dataset, x[1]); }); }
  function carteOk(c, liste) {
    var t = norm(q.value);
    if (t && norm(c.dataset.q).indexOf(t) < 0) return false;
    return [].some.call(c.querySelectorAll(".versions li"), function (li) { return versionOk(li, liste); });
  }
  function compterVersions(liste) {
    var n = 0, t = norm(q.value);
    cartes.forEach(function (c) {
      if (t && norm(c.dataset.q).indexOf(t) < 0) return;
      [].forEach.call(c.querySelectorAll(".versions li"), function (li) { if (versionOk(li, liste)) n++; });
    });
    return n;
  }
  // nombre sur « + Plus de filtres » (choix faits DANS ce repli) et sur « Voir les N versions » (à chaque choix)
  function majBouton() {
    var plus = $("plus-filtres"), nf = $("nf");
    var k = plus ? [].filter.call(plus.querySelectorAll("select,input"), function (x) { return TESTS[x.id] && F(x.id) !== ""; }).length : 0;
    if (nf) { nf.textContent = k ? String(k) : ""; nf.hidden = !k; }
    if (!pret || !voir) return;
    var n = compterVersions(choisis());
    voir.textContent = n ? (ar ? "عرض " + n + " نسخة" : "Voir " + nb(n) + (n > 1 ? " versions" : " version")) : T("Aucune version : retirez un filtre", "لا توجد نسخة: احذف تصفية");
  }
  function libelle(id) {
    var x = $(id), l = x && x.closest("label");
    if (!l) return id;
    if (x.type === "checkbox") return l.textContent.trim();
    var s = l.firstElementChild && l.firstElementChild.tagName === "SPAN" ? l.firstElementChild.textContent.trim() : "";
    var v = x.tagName === "SELECT" ? x.options[x.selectedIndex].textContent.replace(/ \(\d+\)$/, "").trim() : (ar ? x.value : nb(x.value));
    return s ? s + T(" : ", ": ") + v : v;
  }
  function majPuces() {
    var p = [];
    if (norm(q.value)) p.push(["q", "« " + q.value.trim() + " »"]);
    applique.forEach(function (x) { if ($(x[0])) p.push([x[0], libelle(x[0])]); });
    puces.innerHTML = "";
    p.forEach(function (x) {
      var b = el("button", "puce", x[1]); b.type = "button"; b.dataset.retire = x[0];
      b.setAttribute("aria-label", T("Retirer le filtre ", "حذف التصفية ") + x[1]);
      var s = el("span", null, "×"); s.setAttribute("aria-hidden", "true"); b.appendChild(s); puces.appendChild(b);
    });
    if (p.length > 1) { var t = el("button", "puce tout-effacer", T("Tout effacer", "مسح الكل")); t.type = "button"; t.dataset.retire = "*"; puces.appendChild(t); }
    puces.hidden = !p.length;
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
  function actif() { return tout || !!norm(q.value) || applique.length > 0; }
  function filtrer() {
    if (!pret) return;
    cartes.forEach(function (c) { c._chez.appendChild(c); c.querySelectorAll(".versions li").forEach(function (li) { li.hidden = false; }); majPrix(c); });
    var on = actif();
    res.hidden = !on; acc.hidden = on;
    majPuces(); majBouton();
    sections.forEach(function (s) { s.classList.remove("vue"); });
    if (!on) {
      nEl.textContent = "";
      if (location.hash.indexOf("#marque-") === 0) choisir(location.hash.slice(8));
      return;
    }
    var ok = cartes.filter(function (c) { return carteOk(c, applique); }), nv = 0;
    ok.forEach(function (c) { c.querySelectorAll(".versions li").forEach(function (li) { li.hidden = !versionOk(li, applique); if (!li.hidden) nv++; }); majPrix(c); });
    ok.sort(function (a, b) { return valeurTri(a) - valeurTri(b); }).forEach(function (c) { res.appendChild(c); });
    nEl.textContent = ok.length ? (ar ? nv + " نسخة · " + ok.length + " طراز" : nb(nv) + (nv > 1 ? " versions" : " version") + " · " + nb(ok.length) + (ok.length > 1 ? " modèles" : " modèle"))
      : T("Aucune voiture neuve ne correspond : retirez un filtre.", "لا توجد سيارة مطابقة: احذف تصفية.");
  }
  function versResultats() { var t = $("neuf-titre"); if (t && t.scrollIntoView) setTimeout(function () { t.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60); }
  function choisir(s, defiler) {
    sections.forEach(function (x) { x.classList.toggle("vue", x.id === "marque-" + s); });
    document.querySelectorAll(".tuile,.mini").forEach(function (t) { t.classList.toggle("choisie", t.dataset.marque === s); });
    var x = $("marque-" + s);
    if (x && defiler) x.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function remplirModeles() {
    var s = $("n-modele"), m = F("n-marque"), avant = s.value;
    s.length = 1;
    (MODELES[m] || []).slice().sort().forEach(function (x) { var o = el("option", null, x); o.value = x; s.appendChild(o); });
    s.value = (MODELES[m] || []).indexOf(avant) >= 0 ? avant : "";
  }
  function toutEffacer() {
    q.value = ""; tout = false; applique = [];
    if (panneau) [].forEach.call(panneau.querySelectorAll("select,input"), vider);
    remplirModeles();
  }
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[data-marque]");
    if (!a) return;
    ev.preventDefault(); toutEffacer();
    history.replaceState(null, "", "#marque-" + a.dataset.marque);
    choisir(a.dataset.marque, true);
    charger().then(filtrer);
  });
  if (panneau) {
    var premier = function () { charger(); };
    panneau.addEventListener("focusin", premier);
    panneau.addEventListener("pointerdown", premier);
    $("plus-filtres").addEventListener("toggle", premier);
    panneau.addEventListener("change", function (ev) { if (ev.target.id === "n-marque") remplirModeles(); majBouton(); });
    panneau.addEventListener("input", majBouton);
    $("effacer").addEventListener("click", function () { [].forEach.call(panneau.querySelectorAll("select,input"), vider); remplirModeles(); majBouton(); });
    voir.addEventListener("click", function () {
      charger().then(function () { applique = choisis(); tout = true; filtrer(); versResultats(); });
    });
  }
  puces.addEventListener("click", function (ev) {
    var b = ev.target.closest("button[data-retire]");
    if (!b) return;
    var id = b.dataset.retire;
    if (id === "*") toutEffacer();
    else if (id === "q") q.value = "";
    else { if ($(id)) vider($(id)); if (id === "n-marque") remplirModeles(); applique = choisis(); }
    if (!applique.length && !norm(q.value)) tout = false;
    filtrer();
  });
  $("neuf-cherche").addEventListener("submit", function (ev) { ev.preventDefault(); charger().then(function () { filtrer(); versResultats(); }); });
  q.addEventListener("focus", charger);
  q.addEventListener("input", function () { charger().then(filtrer); });
  tri.addEventListener("change", function () { tout = true; charger().then(filtrer); });
  // 06/12/2026 (Ahmed : « Neuf » des annonces = MÊME résultat que cette page) : l'adresse peut porter la recherche et les filtres
  // (?q=X1&marque=bmw&modele=X1&pmin=&pmax=&energie=&carro=&boite=, écrits par assets/annonces.js) ; valeur inconnue = ignorée
  var demande = false;
  try {
    var P = new URLSearchParams(location.search);
    if (P.get("q")) { q.value = P.get("q").slice(0, 80); demande = true; }
    var poser = function (id, v) {
      var x = $(id); if (!x || !v) return;
      if (x.tagName === "SELECT") { if (![].some.call(x.options, function (o) { return o.value === v; })) return; }
      else if (!/^\d{1,9}$/.test(v)) return;
      x.value = v; demande = true;
    };
    // marque des annonces écrite plus court que celle du catalogue (« mercedes » = « mercedes-benz ») : une seule marque qui commence pareil
    var mqv = P.get("marque");
    if (mqv && $("n-marque") && ![].some.call($("n-marque").options, function (o) { return o.value === mqv; })) {
      var proches = [].filter.call($("n-marque").options, function (o) { return o.value && (o.value.indexOf(mqv + "-") === 0 || mqv.indexOf(o.value + "-") === 0); });
      if (proches.length === 1) mqv = proches[0].value;
    }
    poser("n-marque", mqv); if ($("n-modele")) remplirModeles();
    var mo = P.get("modele");
    if (mo && $("n-modele")) {
      if ([].some.call($("n-modele").options, function (o) { return o.value === mo; })) { $("n-modele").value = mo; demande = true; }
      else if (!q.value) { q.value = mo.slice(0, 80); demande = true; }   // modèle des annonces absent du catalogue : cherché comme texte
    }
    ["pmin", "pmax", "energie", "carro", "boite"].forEach(function (k) { poser("n-" + k, P.get(k)); });
  } catch (e) { demande = false; }
  if (demande) charger().then(function () { applique = choisis(); tout = true; filtrer(); versResultats(); });
  else if (location.hash.indexOf("#marque-") === 0) { choisir(location.hash.slice(8), true); charger().then(filtrer); }
  window.chargerNeuf = charger; // crochet des tests
})();
