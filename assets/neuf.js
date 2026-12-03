/* Page « Voitures neuves » (03/12/2026, demandes d'Ahmed) : une marque à la fois (toucher un logo) ; recherche + filtres en boutons
   (budget, énergie, carrosserie, boîte, places, transmission, équipements) avec le nombre de modèles sur chaque bouton ; tri.
   Un modèle est montré si AU MOINS UNE de ses versions répond à tous les critères ; ses autres versions sont cachées.
   Sans ce script, tout reste lisible (toutes les marques l'une après l'autre). */
(function () {
  var fiches = document.getElementById("fiches-marques");
  if (!fiches) return;
  document.documentElement.classList.add("js-neuf");
  var $ = function (id) { return document.getElementById(id); };
  var q = $("neuf-q"), nEl = $("neuf-n"), tri = $("neuf-tri"), eff = $("neuf-effacer"), res = $("neuf-resultats"), acc = $("neuf-accueil");
  var ar = document.documentElement.lang === "ar";
  var sections = [].slice.call(fiches.querySelectorAll(".fiche-marque"));
  var cartes = [].slice.call(fiches.querySelectorAll(".modele-neuf"));
  // place d'origine de chaque carte (pour la remettre dans sa marque)
  cartes.forEach(function (c) { c._chez = c.parentNode; c._apres = null; });
  var choix = {}; // groupe -> [valeurs]
  function norm(t) { return (t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim(); }
  function nb(n) { return ar ? String(n) : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }

  function versionOk(li, sauf) {
    var d = li.dataset;
    for (var g in choix) {
      if (g === sauf || !choix[g].length) continue;
      var vals = choix[g], ok = false;
      for (var i = 0; i < vals.length && !ok; i++) {
        var v = vals[i];
        if (g === "budget") { var b = v.split("-"), p = +d.p; ok = p >= +b[0] && (!+b[1] || p <= +b[1]); }
        else if (g === "pl") { var r = v.split("-"), n = +d.pl; ok = !!n && n >= +r[0] && n <= +(r[1] || r[0]); }
        else if (g === "eq") { ok = (" " + d.eq + " ").indexOf(" " + v + " ") >= 0; }
        else ok = d[g] === v;
      }
      // équipements : TOUS ceux cochés ; autres groupes multiples : l'un OU l'autre
      if (g === "eq") ok = vals.every(function (v) { return (" " + d.eq + " ").indexOf(" " + v + " ") >= 0; });
      if (!ok) return false;
    }
    return true;
  }
  function carteOk(c, sauf) {
    var t = norm(q.value);
    if (t && norm(c.dataset.q).indexOf(t) < 0) return false;
    return [].some.call(c.querySelectorAll(".versions li"), function (li) { return versionOk(li, sauf); });
  }
  function actif() { return !!norm(q.value) || Object.keys(choix).some(function (g) { return choix[g].length; }); }
  function compter() {
    document.querySelectorAll("#outils-neuf .choix").forEach(function (bloc) {
      var g = bloc.dataset.f;
      bloc.querySelectorAll("button").forEach(function (bt) {
        var sauve = choix[g]; choix[g] = [bt.dataset.v];
        var n = cartes.filter(function (c) { return carteOk(c); }).length;
        choix[g] = sauve; if (!sauve) delete choix[g];
        bt.querySelector(".cpt").textContent = nb(n);
        bt.disabled = !n && bt.getAttribute("aria-pressed") !== "true";
      });
    });
  }
  function valeurTri(c) {
    var lis = [].filter.call(c.querySelectorAll(".versions li"), function (li) { return !li.hidden; });
    var k = tri.value;
    if (k === "ch") return -Math.max.apply(null, lis.map(function (li) { return +li.dataset.ch || 0; }));
    if (k === "conso") { var x = lis.map(function (li) { return +li.dataset.co || 99; }); return Math.min.apply(null, x); }
    var p = Math.min.apply(null, lis.map(function (li) { return +li.dataset.p; }));
    return k === "prix-" ? -p : p;
  }
  function majPrix(c) {
    var lis = [].filter.call(c.querySelectorAll(".versions li"), function (li) { return !li.hidden; });
    var p = Math.min.apply(null, lis.map(function (li) { return +li.dataset.p; }));
    var b = c.querySelector(".des-prix b");
    if (b) b.textContent = ar ? p + " د" : nb(p) + " DT";
  }
  function remettre() {
    cartes.forEach(function (c) {
      c.hidden = false; c._chez.appendChild(c);
      c.querySelectorAll(".versions li").forEach(function (li) { li.hidden = false; });
      majPrix(c);
    });
  }
  function filtrer() {
    remettre();
    var on = actif();
    res.hidden = !on; acc.hidden = on; tri.hidden = !on; eff.hidden = !on;
    var nplus = ["bo", "pl", "tr", "eq"].reduce(function (s, g) { return s + ((choix[g] || []).length); }, 0);
    $("neuf-nplus").textContent = nplus || ""; $("neuf-nplus").hidden = !nplus;
    compter();
    if (!on) {
      sections.forEach(function (s) { s.classList.remove("vue"); });
      nEl.textContent = "";
      var h = location.hash.replace("#marque-", ""); if (h && h !== "#") choisir(h);
      return;
    }
    sections.forEach(function (s) { s.classList.remove("vue"); });
    var ok = cartes.filter(function (c) { return carteOk(c); });
    ok.forEach(function (c) { c.querySelectorAll(".versions li").forEach(function (li) { li.hidden = !versionOk(li); }); majPrix(c); });
    ok.sort(function (a, b) { return valeurTri(a) - valeurTri(b); }).forEach(function (c) { res.appendChild(c); });
    nEl.textContent = ok.length ? (ar ? ok.length + " طراز" : nb(ok.length) + (ok.length > 1 ? " modèles" : " modèle"))
      : (ar ? "لا شيء: احذف معياراً" : "Aucun modèle : retirez un critère.");
  }
  function choisir(slug, defiler) {
    sections.forEach(function (s) { s.classList.toggle("vue", s.id === "marque-" + slug); });
    document.querySelectorAll(".tuile,.mini").forEach(function (t) { t.classList.toggle("choisie", t.dataset.marque === slug); });
    var s = $("marque-" + slug);
    if (s && defiler) s.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function toutEffacer() {
    choix = {}; q.value = "";
    document.querySelectorAll("#outils-neuf .choix button").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
  }
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[data-marque]");
    if (a) {
      ev.preventDefault(); toutEffacer(); filtrer();
      history.replaceState(null, "", "#marque-" + a.dataset.marque);
      choisir(a.dataset.marque, true); return;
    }
    var bt = ev.target.closest && ev.target.closest("#outils-neuf .choix button");
    if (bt) {
      var bloc = bt.parentNode, g = bloc.dataset.f, v = bt.dataset.v, l = choix[g] || [];
      var deja = l.indexOf(v) >= 0;
      if (bloc.hasAttribute("data-multi")) l = deja ? l.filter(function (x) { return x !== v; }) : l.concat([v]);
      else l = deja ? [] : [v];
      choix[g] = l;
      bloc.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", l.indexOf(b.dataset.v) >= 0 ? "true" : "false"); });
      filtrer();
    }
  });
  eff.addEventListener("click", function () { toutEffacer(); filtrer(); });
  q.addEventListener("input", filtrer);
  tri.addEventListener("change", filtrer);
  compter();
  if (location.hash.indexOf("#marque-") === 0) choisir(location.hash.slice(8), true);
})();
