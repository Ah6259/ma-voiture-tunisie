/* Barre de recherche de l'accueil (03/12/2026, demande d'Ahmed « comme Mon agent immobilier ») : une phrase d'exemple s'écrit toute
   seule dans la barre vide, pour montrer qu'on peut chercher une voiture, une pièce, une moto, un utilitaire… (pas seulement un modèle).
   S'arrête dès que le visiteur touche la barre ou écrit ; respecte « réduire les animations » (alors un exemple fixe). */
(function () {
  var q = document.getElementById("q");
  if (!q) return;
  var ar = document.documentElement.lang === "ar";
  // exemples vérifiés sur les annonces du 03/12/2026 (chacun donne au moins 15 annonces)
  var EX = [
    ["Clio 2018 diesel", "Clio 2018 ديزل"],
    ["Moteur", "محرك"],
    ["Moto Yamaha", "دراجة Yamaha"],
    ["Partner utilitaire", "Partner نفعية"],
    ["Phare", "ضوء أمامي"],
    ["Scooter Vespa", "سكوتر Vespa"],
    ["Jante", "جنوط"],
    ["Tracteur", "جرار"],
    ["Golf 7 diesel", "Golf 7 ديزل"]
  ];
  var FIXE = ar ? "مثال: Clio 2018، ضوء أمامي، دراجة…" : "Ex. Clio 2018, phare, moto Yamaha…";
  var REPOS = ar ? "سيارة، قطعة غيار، دراجة، نفعية…" : "Voiture, pièce, moto, utilitaire…";
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { q.setAttribute("placeholder", FIXE); return; }
  var k = 0, i = 0, sens = 1;
  setInterval(function () {
    if (q.value || document.activeElement === q) { q.setAttribute("placeholder", REPOS); return; }
    var s = EX[k][ar ? 1 : 0];
    i += sens;
    if (i > s.length + 18) sens = -2;
    if (i <= 0) { sens = 1; i = 0; k = (k + 1) % EX.length; }
    q.setAttribute("placeholder", s.slice(0, Math.max(0, Math.min(i, s.length))) + (i % 2 ? "▍" : ""));
  }, 70);
})();
