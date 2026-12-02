/* Annonces de véhicules (VO.2, 02/12/2026) : recherche, catégories, neuf / occasion, près de chez moi, filtres plein écran, liste
   légère (30 annonces, puis 30 de plus) et estimation du prix avec les règles d'Ahmed (mêmes que robot/prix_ia.py).
   Règle § 60 : la page s'affiche avec les bonnes affaires écrites dans le HTML ; le fichier de TOUTES les annonces
   (donnees/annonces.json) n'est chargé qu'au premier geste (recherche, catégorie, filtre, « Voir toutes »). */
(function () {
  const main = document.querySelector("main.vo[data-mode]");
  if (!main) return;
  const AR = document.documentElement.lang === "ar";
  const T = (fr, ar) => (AR ? ar : fr);
  const racine = document.documentElement.dataset.racine || "";
  const MODE = main.dataset.mode;                       // « vente » (annonces/) ou « location » (location/)
  const $ = (id) => document.getElementById(id);
  const nb = (n) => AR ? String(n) : Number(n).toLocaleString("fr-FR").replace(/ |\s/g, " ");
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sans = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  const ICONES = {
    voiture: '<path d="M7 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M17 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M5 17h-2v-6l2 -5h9l4 5h1a2 2 0 0 1 2 2v4h-2m-4 0h-6m-6 -6h15m-6 0v-5"/>',
    moto: '<path d="M5 16m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"/><path d="M19 16m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"/><path d="M7.5 14h5l4 -4h-10.5m1.5 4l4 -4"/><path d="M13 6h2l1.5 3l2 4"/>',
    utilitaire: '<path d="M7 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M17 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M5 17h-2v-4m-1 -8h11v12m-4 0h6m4 0h2v-6h-8m0 -5h5l3 5"/><path d="M3 9l4 0"/>',
    camion: '<path d="M7 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M17 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M5 17h-2v-11a1 1 0 0 1 1 -1h9v12m-4 0h6m4 0h2v-6h-8m0 -5h5l3 5"/>',
    bus: '<path d="M6 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M18 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M4 17h-2v-11a1 1 0 0 1 1 -1h14a5 7 0 0 1 5 7v5h-2m-4 0h-8"/><path d="M16 5l1.5 7l4.5 0"/><path d="M2 10l15 0"/><path d="M7 5l0 5"/><path d="M12 5l0 5"/>',
    camping: '<path d="M7 18a2 2 0 1 0 4 0a2 2 0 0 0 -4 0"/><path d="M11 18h7a2 2 0 0 0 2 -2v-7a2 2 0 0 0 -2 -2h-9.5a5.5 5.5 0 0 0 -5.5 5.5v3.5a2 2 0 0 0 2 2h2"/><path d="M8 7l7 -3l1 3"/><path d="M20 16h2"/>',
    chantier: '<path d="M4 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M13 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M13 19l-9 0"/><path d="M4 15l9 0"/><path d="M8 12v-5h2a3 3 0 0 1 3 3v5"/><path d="M5 15v-2a1 1 0 0 1 1 -1h7"/><path d="M21.12 9.88l-3.12 -4.88l-5 5"/><path d="M21.12 9.88a3 3 0 0 1 -2.12 5.12a3 3 0 0 1 -2.12 -.88l4.24 -4.24z"/>',
    agricole: '<path d="M7 15m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/><path d="M19 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M10.5 17l6.5 0"/><path d="M20 15.2v-4.2a1 1 0 0 0 -1 -1h-6l-2 -5h-6v6.5"/><path d="M18 5h-1a1 1 0 0 0 -1 1v4"/>',
    chariot: '<path d="M5 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M14 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M7 17l5 0"/><path d="M3 17v-6h13v6"/><path d="M5 11v-4h4"/><path d="M9 11v-6h4l3 6"/><path d="M22 15h-3v-10"/><path d="M16 13l3 0"/>',
    piece: '<path d="M3 10v6"/><path d="M12 5v3"/><path d="M10 5h4"/><path d="M5 13h-2"/><path d="M6 10h2l2 -2h3.382a1 1 0 0 1 .894 .553l1.448 2.894a1 1 0 0 0 .894 .553h1.382v-2h2a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-2v-2h-3v2a1 1 0 0 1 -1 1h-3.465a1 1 0 0 1 -.832 -.445l-1.703 -2.555h-2v-6z"/>'
  };
  const CATS = [["voiture", "Voitures", "سيارات"], ["moto", "Motos", "دراجات نارية"], ["utilitaire", "Utilitaires", "نفعية"], ["camion", "Camions", "شاحنات"],
    ["bus", "Bus", "حافلات"], ["camping", "Camping-cars", "تخييم"], ["chantier", "Chantier", "أشغال"], ["agricole", "Agricole", "فلاحية"],
    ["chariot", "Chariots", "رافعات"], ["piece", "Pièces", "قطع غيار"]];
  const GOUV = [["tunis", "Tunis", "تونس"], ["ariana", "Ariana", "أريانة"], ["ben-arous", "Ben Arous", "بن عروس"], ["manouba", "Manouba", "منوبة"],
    ["nabeul", "Nabeul", "نابل"], ["zaghouan", "Zaghouan", "زغوان"], ["bizerte", "Bizerte", "بنزرت"], ["beja", "Béja", "باجة"], ["jendouba", "Jendouba", "جندوبة"],
    ["le-kef", "Le Kef", "الكاف"], ["siliana", "Siliana", "سليانة"], ["sousse", "Sousse", "سوسة"], ["monastir", "Monastir", "المنستير"], ["mahdia", "Mahdia", "المهدية"],
    ["sfax", "Sfax", "صفاقس"], ["kairouan", "Kairouan", "القيروان"], ["kasserine", "Kasserine", "القصرين"], ["sidi-bouzid", "Sidi Bouzid", "سيدي بوزيد"],
    ["gabes", "Gabès", "قابس"], ["medenine", "Médenine", "مدنين"], ["tataouine", "Tataouine", "تطاوين"], ["gafsa", "Gafsa", "قفصة"], ["tozeur", "Tozeur", "توزر"],
    ["kebili", "Kébili", "قبلي"]];
  const NOM_GOUV = Object.fromEntries(GOUV.map((g) => [g[0], T(g[1], g[2])]));
  const NIVEAUX = { 1: T("Excellente affaire", "صفقة ممتازة"), 2: T("Bonne affaire", "صفقة جيدة"), 3: T("Prix correct", "سعر معقول"), 4: T("Un peu cher", "غالٍ قليلاً"), 5: T("Trop cher", "غالٍ جداً") };
  const ENERGIE = { essence: T("Essence", "بنزين"), diesel: T("Diesel", "ديزل"), hybride: T("Hybride", "هجينة"), electrique: T("Électrique", "كهربائية"), "essence+gpl": T("Essence + GPL", "بنزين + غاز") };
  const BOITE = { automatique: T("Automatique", "أوتوماتيك"), manuelle: T("Manuelle", "يدوية") };
  const MEMOIRE = "mv-gouv-v1";
  const PAR_PAGE = 30;

  const etat = { cat: MODE === "location" ? "" : "voiture", etat: "", q: "", moi: "", montres: PAR_PAGE, actif: false };
  // 03/12/2026 (Ahmed) : un clic sur un modèle du classement (« ?modele=Volkswagen Golf ») ouvre ses annonces
  try { etat.nom = new URLSearchParams(location.search).get("modele") || ""; } catch (e) { etat.nom = ""; }
  if (etat.nom) etat.cat = "";
  try { const g = localStorage.getItem(MEMOIRE); if (GOUV.some((x) => x[0] === g)) etat.moi = g; } catch (e) { /* mémoire bloquée */ }
  let DONNEES = null, chargement = null;

  function charger() {
    if (DONNEES) return Promise.resolve(DONNEES);
    if (!chargement) {
      $("resume").textContent = T("Chargement des annonces…", "جارٍ تحميل الإعلانات…");
      chargement = fetch(racine + (MODE === "location" ? "donnees/annonces-location.json" : "donnees/annonces.json"), { cache: "no-cache" }).then((r) => r.json()).then((d) => {
        DONNEES = d.a.map((l) => Object.fromEntries(d.cols.map((c, i) => [c, l[i]]))).filter((a) => MODE === "location" ? a.tr === "location" : a.tr !== "location");
        remplirSelects();
        compterCats();
        return DONNEES;
      }).catch(() => { $("resume").textContent = T("Les annonces n'ont pas pu être chargées. Vérifiez la connexion.", "تعذّر تحميل الإعلانات. تحقق من الاتصال."); chargement = null; });
    }
    return chargement;
  }

  // ---- catégories, état, près de chez moi
  const cats = $("cats");
  if (cats) {
    cats.innerHTML = (MODE === "location" ? [["", "Tout", "الكل"]].concat(CATS.slice(0, 5)) : CATS).map((c) =>
      `<button type="button" data-cat="${c[0]}" aria-pressed="${c[0] === etat.cat}">${c[0] ? `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONES[c[0]]}</svg>` : `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>`}<span>${T(c[1], c[2])}</span><small data-compte></small></button>`).join("");
    cats.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-cat]");
      if (!b) return;
      etat.cat = b.dataset.cat;
      cats.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
      lancer();
    });
  }
  function compterCats() {
    if (!cats || !DONNEES) return;
    const n = {};
    DONNEES.forEach((a) => { n[a.cat] = (n[a.cat] || 0) + 1; });
    cats.querySelectorAll("button[data-cat]").forEach((b) => {
      const c = b.dataset.cat ? (n[b.dataset.cat] || 0) : DONNEES.length;
      b.querySelector("[data-compte]").textContent = nb(c);
    });
  }
  const boutonsEtat = $("etat");
  if (boutonsEtat) boutonsEtat.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-etat]");
    if (!b) return;
    etat.etat = b.dataset.etat;
    boutonsEtat.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    lancer();
  });
  const moi = $("moi");
  if (moi) {
    moi.insertAdjacentHTML("beforeend", GOUV.map((g) => `<option value="${g[0]}">${T(g[1], g[2])}</option>`).join(""));
    moi.value = etat.moi;
    moi.addEventListener("change", () => {
      etat.moi = moi.value;
      try { moi.value ? localStorage.setItem(MEMOIRE, moi.value) : localStorage.removeItem(MEMOIRE); } catch (e) { /* rien */ }
      lancer();
    });
  }
  const form = $("estimer");
  if (form) form.addEventListener("submit", (e) => { e.preventDefault(); etat.q = $("q").value.trim(); lancer(); });
  const voirTout = $("voir-tout");
  if (voirTout) voirTout.addEventListener("click", () => {
    if (!etat.actif) return lancer();
    etat.montres += PAR_PAGE; afficher();
  });

  // ---- filtres (panneau plein écran)
  const panneau = $("panneau");
  const F = (id) => $(id) ? $(id).value : "";
  function remplirSelects() {
    const mq = {}, mo = {};
    DONNEES.forEach((a) => { if (a.marque) { mq[a.marque] = (mq[a.marque] || 0) + 1; (mo[a.marque] = mo[a.marque] || {})[a.modele || ""] = 1; } });
    const tous = `<option value="">${T("Toutes", "الكل")}</option>`;
    $("f-marque").innerHTML = tous + Object.keys(mq).sort().map((m) => `<option value="${esc(m)}">${esc(m)} (${nb(mq[m])})</option>`).join("");
    const modeles = () => { const m = F("f-marque"); $("f-modele").innerHTML = tous + (m ? Object.keys(mo[m]).filter(Boolean).sort().map((x) => `<option>${esc(x)}</option>`).join("") : ""); };
    modeles();
    $("f-marque").addEventListener("change", modeles);
    $("f-gouv").innerHTML = tous + GOUV.map((g) => `<option value="${g[0]}">${T(g[1], g[2])}</option>`).join("");
  }
  function ouvrir() { charger().then(() => { panneau.hidden = false; document.body.style.overflow = "hidden"; const f = panneau.querySelector("button[data-ferme]"); if (f) f.focus(); }); }
  function fermer() { panneau.hidden = true; document.body.style.overflow = ""; lancer(); }
  if ($("ouvre-filtres")) $("ouvre-filtres").addEventListener("click", ouvrir);
  if (panneau) {
    panneau.addEventListener("click", (e) => { if (e.target.closest("[data-ferme]")) fermer(); });
    panneau.addEventListener("keydown", (e) => { if (e.key === "Escape") fermer(); });
    panneau.addEventListener("change", () => { if (DONNEES) $("voir-n").textContent = T(`Voir ${nb(filtrer().length)} annonces`, `عرض ${filtrer().length} إعلان`); });
    $("effacer").addEventListener("click", () => { panneau.querySelectorAll("select").forEach((s) => { s.selectedIndex = 0; }); panneau.querySelectorAll("input").forEach((i) => { i.type === "checkbox" ? i.checked = false : i.value = ""; }); });
  }

  // ---- recherche : « clio 2020 », « golf 7 diesel », « بيجو 208 »
  function lireRecherche(q) {
    const s = sans(q);
    const an = (s.match(/\b(19[89]\d|20[0-2]\d)\b/) || [])[1];
    const mots = s.replace(/\b(19[89]\d|20[0-2]\d)\b/g, " ").split(/\s+/).filter((m) => m.length > 0);
    return { an: an ? +an : null, mots };
  }
  function correspond(a, r) {
    if (!r.mots.length) return true;
    const texte = sans(`${a.marque || ""} ${a.modele || ""} ${a.titre} ${a.energie || ""} ${a.boite || ""}`);
    return r.mots.every((m) => texte.includes(m) || texte.replace(/\s/g, "").includes(m));
  }

  function filtrer() {
    const r = lireRecherche(etat.q);
    const v = { marque: F("f-marque"), modele: F("f-modele"), energie: F("f-energie"), boite: F("f-boite"), pmin: +F("f-pmin") || 0, pmax: +F("f-pmax") || 0,
      avis: +F("f-avis") || 0, amin: +F("f-amin") || 0, kmax: +F("f-kmax") || 0, gouv: F("f-gouv"), photo: $("f-photo") && $("f-photo").checked };
    const gouv = v.gouv || etat.moi;
    return (DONNEES || []).filter((a) => (!etat.nom || (a.marque && a.modele && a.marque + " " + a.modele === etat.nom)) && (!etat.cat || a.cat === etat.cat) && (!etat.etat || a.etat === etat.etat) && (!gouv || a.gouv === gouv)
      && (!r.an || (a.annee && Math.abs(a.annee - r.an) <= 2)) && correspond(a, r)
      && (!v.marque || a.marque === v.marque) && (!v.modele || a.modele === v.modele) && (!v.energie || a.energie === v.energie) && (!v.boite || a.boite === v.boite)
      && (!v.pmin || (a.prix && a.prix >= v.pmin)) && (!v.pmax || (a.prix && a.prix <= v.pmax)) && (!v.avis || (a.n && a.n <= v.avis))
      && (!v.amin || (a.annee && a.annee >= v.amin)) && (!v.kmax || (a.km != null && a.km <= v.kmax)) && (!v.photo || a.photo));
  }
  function trier(l) {
    const t = F("f-tri") || "date";
    const cle = { date: (a) => -(Date.parse(a.date) || 0), affaire: (a) => (a.n ? a.ec : 999), prix: (a) => a.prix || 1e12, "-prix": (a) => -(a.prix || 0), km: (a) => a.km == null ? 1e12 : a.km }[t];
    return l.slice().sort((x, y) => cle(x) - cle(y));
  }

  function carte(a) {
    const cles = [a.annee, a.km != null ? `${nb(a.km)} ${T("km", "كم")}` : null, ENERGIE[a.energie], BOITE[a.boite]].filter(Boolean).map((c) => `<li>${esc(c)}</li>`).join("");
    const photo = a.photo ? `<img src="${esc(a.photo)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="128" height="96">` : "";
    let jauge = "";
    if (a.n) {
      const d = Math.abs(a.prix - a.est);
      const sous = a.ec < 0 ? T(`${nb(d)} DT sous le prix habituel`, `${d} د تحت السعر المعتاد`) : a.ec > 0 ? T(`${nb(d)} DT au-dessus du prix habituel`, `${d} د فوق السعر المعتاد`) : T("au prix habituel", "بالسعر المعتاد");
      jauge = `<div class="jauge" data-n="${a.n}"><div class="barre"><i></i><i></i><i></i><i></i><i></i></div><p>${NIVEAUX[a.n]} <small>${sous} · ${T(`comparée à ${a.nc} annonces semblables`, `مقارنة بـ${a.nc} إعلانات مشابهة`)}</small></p></div>`;
    }
    const titre = a.marque && a.modele ? `${a.marque} ${a.modele}` : a.titre;
    const prix = a.prix ? `${nb(a.prix)} ${T("DT", "د")}${a.tr === "location" ? "" : ""}` : T("Prix non indiqué", "السعر غير مذكور");
    return `<article class="an"><a class="photo" href="${esc(a.url)}" target="_blank" rel="noopener nofollow" tabindex="-1" aria-hidden="true">${photo}</a><div><h3><a href="${esc(a.url)}" target="_blank" rel="noopener nofollow">${esc(titre)}</a></h3><div class="prix">${prix}</div><ul class="cles">${cles}</ul><div class="lieu">${esc(NOM_GOUV[a.gouv] || a.gouv)}${a.deleg ? ", " + esc(a.deleg) : ""}</div>${jauge}</div></article>`;
  }

  // ---- estimation : mêmes règles que l'IA (robot/prix_ia.py)
  function estimation(liste, r) {
    const box = $("estimation");
    if (box) box.remove();
    if (!r.an || !liste.length || MODE === "location") return;
    const modeles = {};
    liste.forEach((a) => { if (a.marque && a.modele) modeles[a.marque + "|" + a.modele] = (modeles[a.marque + "|" + a.modele] || 0) + 1; });
    const top = Object.entries(modeles).sort((x, y) => y[1] - x[1])[0];
    if (!top) return;
    const [marque, modele] = top[0].split("|");
    const km = +(sessionStorage.getItem("mv-km-estime") || 0) || null;
    const semblables = DONNEES.filter((a) => a.tr === "vente" && a.marque === marque && a.modele === modele && a.prix && a.annee && Math.abs(a.annee - r.an) <= 2
      && (etat.etat ? a.etat === etat.etat : a.etat === "occasion") && (km == null || (a.km != null && Math.abs(a.km - km) <= 29999)));
    const prix = semblables.map((a) => a.prix).sort((x, y) => x - y);
    const med = (p) => p.length % 2 ? p[(p.length - 1) / 2] : (p[p.length / 2 - 1] + p[p.length / 2]) / 2;
    let html;
    if (prix.length >= 3) {
      const m = med(prix), net = prix.filter((p) => p >= m / 2 && p <= m * 2), est = Math.round(med(net) / 100) * 100;
      html = `<p>${T("Prix habituel d'une", "السعر المعتاد لـ")} ${esc(marque)} ${esc(modele)} ${r.an}${km != null ? T(` avec ${nb(km)} km`, ` بـ${km} كم`) : ""} :</p><strong>${nb(est)} ${T("DT", "د")}</strong><p class="note">${T(`d'après ${net.length} annonces semblables (au plus deux ans d'écart${km != null ? ", moins de 30 000 km d'écart" : ""}).`, `حسب ${net.length} إعلانات مشابهة (فارق سنتين على الأكثر${km != null ? "، فارق أقل من 30000 كم" : ""}).`)}${km == null ? " " + T("Ajoutez le kilométrage pour une estimation plus juste.", "أضف الكيلومترات لتقدير أدق.") : ""}</p>`;
    } else {
      html = `<p>${T(`Pas assez d'annonces semblables pour estimer une ${esc(marque)} ${esc(modele)} ${r.an} (il en faut au moins 3, il y en a ${prix.length}).`, `لا توجد إعلانات مشابهة كافية لتقدير ${esc(marque)} ${esc(modele)} ${r.an} (يلزم 3 على الأقل، يوجد ${prix.length}).`)}</p>`;
    }
    html += `<div class="grille2"><label>${T("Kilométrage", "الكيلومترات")}<input id="km-estime" type="number" inputmode="numeric" min="0" step="1000" value="${km == null ? "" : km}"></label><button type="button" class="btn-principal" id="km-ok">${T("Estimer", "قدّر")}</button></div>`;
    $("resume").insertAdjacentHTML("beforebegin", `<div class="estimation" id="estimation" aria-live="polite">${html}</div>`);
    $("km-ok").addEventListener("click", () => { const v = $("km-estime").value; v ? sessionStorage.setItem("mv-km-estime", v) : sessionStorage.removeItem("mv-km-estime"); afficher(); });
  }

  // ---- « plus recherchés » (02/12/2026) : Google Trends ne publie aucun modèle de voiture pour la Tunisie (0 sur 696 tendances relevées) ;
  // on compte donc les recherches faites ICI : un événement GoatCounter « recherche/<marque>-<modèle> » par recherche tapée (le modèle le plus
  // présent dans les résultats), jamais le texte tapé lui-même. Rien si GoatCounter est bloqué.
  let derniereRecherche = "";
  function compterRecherche(liste) {
    if (!etat.q || etat.q === derniereRecherche) return;
    derniereRecherche = etat.q;
    const n = {};
    liste.forEach((a) => { if (a.marque && a.modele) n[a.marque + " " + a.modele] = (n[a.marque + " " + a.modele] || 0) + 1; });
    const top = Object.entries(n).sort((x, y) => y[1] - x[1])[0];
    if (!top) return;
    const cle = top[0].toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    try { if (window.goatcounter && typeof window.goatcounter.count === "function")
      window.goatcounter.count({ path: "/ma-voiture-tunisie/recherche/" + cle, title: "Recherche : " + top[0], event: true }); } catch (x) { /* rien */ }
  }

  function afficher() {
    const liste = trier(filtrer());
    const r = lireRecherche(etat.q);
    $("titre-liste").textContent = MODE === "location" ? T("Véhicules à louer", "عربات للكراء") : etat.q ? T(`Résultats pour « ${etat.q} »`, `نتائج «${etat.q}»`) : etat.nom ? T(`Annonces : ${etat.nom}`, `إعلانات: ${etat.nom}`) : T("Toutes les annonces", "كل الإعلانات");
    $("resume").textContent = liste.length ? T(`${nb(liste.length)} annonces`, `${liste.length} إعلان`) + (etat.moi ? T(` · ${NOM_GOUV[etat.moi]}`, ` · ${NOM_GOUV[etat.moi]}`) : "")
      : T("Aucune annonce ne correspond. Essayez moins de filtres ou toute la Tunisie.", "لا يوجد إعلان مطابق. جرّب تصفية أقل أو كل تونس.");
    estimation(liste, r);
    compterRecherche(liste);
    $("liste").innerHTML = liste.slice(0, etat.montres).map(carte).join("");
    voirTout.hidden = liste.length <= etat.montres;
    voirTout.textContent = T(`Voir ${Math.min(PAR_PAGE, liste.length - etat.montres)} annonces de plus`, `عرض ${Math.min(PAR_PAGE, liste.length - etat.montres)} إعلانات أخرى`);
  }
  function lancer() {
    etat.actif = true; etat.montres = PAR_PAGE;
    charger().then((d) => { if (d) afficher(); });
  }
  // page location : la liste (petit fichier donnees/annonces-location.json) se charge tout de suite
  if (MODE === "location") lancer();
  if (etat.nom && MODE !== "location") { lancer(); const t = $("titre-liste"); if (t && t.scrollIntoView) setTimeout(() => t.scrollIntoView({ block: "start" }), 50); }
  window.voAnnonces = { filtrer: () => filtrer(), lancer, etat };          // crochet des tests
})();
