/* Page « Voitures neuves » (03/12/2026) : une marque à la fois (toucher un logo), recherche + budget + énergie.
   Sans ce script, tout reste lisible (toutes les marques l'une après l'autre). */
(function () {
  var fiches = document.getElementById("fiches-marques");
  if (!fiches) return;
  document.documentElement.classList.add("js-neuf");
  var q = document.getElementById("neuf-q"), bud = document.getElementById("neuf-budget"), en = document.getElementById("neuf-en");
  var nEl = document.getElementById("neuf-n"), ar = document.documentElement.lang === "ar";
  var sections = [].slice.call(fiches.querySelectorAll(".fiche-marque"));
  function norm(t) { return (t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim(); }
  function choisir(slug, defiler) {
    sections.forEach(function (s) { s.classList.toggle("vue", s.id === "marque-" + slug); });
    document.querySelectorAll(".tuile,.mini").forEach(function (t) { t.classList.toggle("choisie", t.dataset.marque === slug); });
    var s = document.getElementById("marque-" + slug);
    if (s && defiler) s.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function filtrer() {
    var t = norm(q.value), b = +bud.value || 0, e = en.value, actif = t || b || e, n = 0;
    sections.forEach(function (s) {
      var vus = 0;
      s.querySelectorAll(".modele-neuf").forEach(function (c) {
        var ok = (!t || norm(c.dataset.q).indexOf(t) >= 0) && (!b || +c.dataset.min <= b) && (!e || (" " + c.dataset.en + " ").indexOf(" " + e + " ") >= 0);
        c.classList.toggle("cache", !!actif && !ok); if (ok) vus++;
      });
      if (actif) s.classList.toggle("vue", vus > 0);
      n += vus;
    });
    if (!actif) { sections.forEach(function (s) { s.classList.remove("vue"); }); nEl.textContent = ""; var h = location.hash.replace("#marque-", ""); if (h) choisir(h); return; }
    nEl.textContent = n ? (ar ? n + " طراز" : n + (n > 1 ? " modèles trouvés" : " modèle trouvé")) : (ar ? "لا شيء: جرّب ميزانية أخرى" : "Aucun modèle : essayez un autre budget ou une autre énergie.");
  }
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[data-marque]");
    if (!a) return;
    ev.preventDefault();
    q.value = ""; bud.value = ""; en.value = ""; nEl.textContent = "";
    history.replaceState(null, "", "#marque-" + a.dataset.marque);
    choisir(a.dataset.marque, true);
  });
  [q, bud, en].forEach(function (x) { x.addEventListener("input", filtrer); x.addEventListener("change", filtrer); });
  if (location.hash.indexOf("#marque-") === 0) choisir(location.hash.slice(8), true);
})();
