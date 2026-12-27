/* Annonces de véhicules (VO.2, 02/12/2026) : recherche, catégories, neuf / occasion, près de chez moi, filtres plein écran, liste
   légère (30 annonces, puis 30 de plus) et estimation du prix avec les règles d'Ahmed (mêmes que robot/prix_ia.py).
   Règle § 60 : la page s'affiche avec les bonnes affaires écrites dans le HTML ; le fichier de TOUTES les annonces
   (donnees/annonces.json) n'est chargé qu'au premier geste (recherche, catégorie, filtre, « Voir toutes »).

   LISTE DE CONTRÔLE DU PANNEAU (03/12/2026, étude « meilleurs sites du monde » § 3 ; taux = annonces de vente du 03/12/2026 qui DISENT
   le fait : 6 063 annonces, dont 4 389 voitures, 394 utilitaires, 468 motos ; critères NON FAITS mesurés sur les 8 791 annonces des pages lues)
   Tableau de l'étude : nombre sur le bouton « Voir N annonces » à chaque choix FAIT ; puces des filtres actifs retirables FAIT ;
   critères sans objet masqués selon la catégorie et pour « Neuf » (km, année, vendeur) FAIT ; près de chez moi (gouvernorat) FAIT.
   Communs : catégorie FAIT (icônes) · neuf / occasion FAIT · marque FAIT · modèle FAIT · prix FAIT · type de prix fixe / à débattre FAIT (9,7 %)
   · avis de l'IA FAIT · année FAIT · km FAIT · énergie FAIT · boîte FAIT · gouvernorat FAIT · délégation FAIT (60,3 %, liste selon le gouvernorat)
   · type de vendeur FAIT (2,7 % : annonceurs « boutique » d'une source + « showroom », « particulier »… écrits) · couleur FAIT (9,9 %) · mots-clés FAIT (recherche)
   · avec photo FAIT (96,5 %) · date de l'annonce FAIT (100 %) · version / finition NON FAIT (écrite dans 9,9 % des voitures, 620 sur 6 256,
   noms propres à chaque marque : aucune liste sûre).
   Voitures : carrosserie FAIT (76,5 % des voitures, 30,2 % des utilitaires : mot du titre puis table des modèles courants) · puissance fiscale
   FAIT (21,1 %) · places FAIT (4,8 %) · portes FAIT (2,6 %) · transmission 4 roues motrices FAIT (case 4x4, 3,6 % ; « 2 roues motrices »
   presque jamais écrit) · voiture populaire FAIT (1,0 %) · équipements FAIT (24,9 % en citent au moins un : toit ouvrant 8,8 %, GPS 3,8 %,
   caméra 10,1 %, cuir 6,6 %, jantes alu 11,1 %, radar 10,2 %, régulateur 8,9 %, écran / Bluetooth 12,9 % ; climatisation 17,6 %)
   · première main FAIT (14,6 %) · régime FCR FAIT (0,2 %, demandé par Ahmed) · dédouanée NON FAIT (0,7 %, 53 sur 7 732 véhicules)
   · immatriculation RS NON FAIT (0,04 %, 3 sur 7 732).
   Motos : type FAIT (35,3 %) · cylindrée FAIT (40,4 %).
   Utilitaires / camions : poids total NON FAIT (1,1 %, 8 sur 717) · charge utile NON FAIT (1,0 %, 7 sur 717) · essieux NON FAIT (2,1 %,
   3 sur 141 camions) · cabine NON FAIT (2,9 %, 21 sur 717). Bus : places FAIT (3 bus sur 8).
   Camping-cars : couchages, longueur NON FAIT (aucun camping-car dans les annonces). Agricole / chantier : heures d'utilisation NON FAIT
   (8 annonces sur 80), puissance en ch NON FAIT (7 sur 76). */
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
  // 03/12/2026 (Ahmed) : un clic sur un modèle du classement (« ?modele=Volkswagen Golf ») ouvre ses annonces ;
  // un type de pièce (« ?piece=eclairage », colonne tp de donnees/annonces.json) ouvre les annonces de ce type ; « ?cat=moto » choisit la catégorie
  let PARAMS = null;
  try { PARAMS = new URLSearchParams(location.search); } catch (e) { PARAMS = null; }
  etat.nom = (PARAMS && PARAMS.get("modele")) || "";
  etat.piece = (PARAMS && PARAMS.get("piece")) || "";
  if (etat.nom) etat.cat = "";
  if (PARAMS && CATS.some((c) => c[0] === PARAMS.get("cat"))) etat.cat = PARAMS.get("cat");
  if (etat.piece) etat.cat = "piece";
  // libellé d'un type de pièce : celui du classement écrit dans la page (une seule langue par page)
  const nomPiece = (code) => { const a = document.querySelector(`a.tm[href$="piece=${code}"] .tm-nom`); return a ? a.textContent.trim() : code; };

  // 03/12/2026 (Ahmed) : « Les modèles qui ont le plus d'annonces », hausses et prix par gouvernorat : le bloc de la catégorie CHOISIE
  // (<div class="bloc-cat" data-cat> écrits par tools/blocs_vo.py) ; pièces : titres « Les pièces qui… » (data-pour)
  function blocsCat() {
    const c = etat.cat || "voiture";
    const blocs = document.querySelectorAll(".bloc-cat[data-cat]");
    const existe = [...blocs].some((b) => b.dataset.cat === c);
    blocs.forEach((b) => { b.hidden = b.dataset.cat !== (existe ? c : "voiture"); });
    document.querySelectorAll("[data-pour]").forEach((x) => { x.hidden = x.dataset.pour !== (c === "piece" ? "piece" : "vehicule"); });
  }
  try { const g = localStorage.getItem(MEMOIRE); if (GOUV.some((x) => x[0] === g)) etat.moi = g; } catch (e) { /* mémoire bloquée */ }
  let DONNEES = null, chargement = null, MAJ = "";

  // ---- annonces publiées CHEZ NOUS (deposer/, 27/12/2026) : lues en direct, visibles tout de suite ; service muet (4 s) = celles lues la nuit par le robot
  const NOTRES = "https://photos.clicvia.com/";
  function deposees() {
    return Promise.race([fetch(NOTRES + "annonces/voiture.json").then((r) => r.json()).then((d) => (Array.isArray(d.annonces) ? d.annonces : null)), new Promise((ok) => setTimeout(ok, 4000, null))]).catch(() => null);
  }
  function avecLesNotres(liste, n) {
    if (!n) return liste;
    const la = new Set(n.map((x) => "clicvia:" + x.code)), deja = new Set(liste.map((a) => a.id));
    const marques = {}; liste.forEach((a) => { if (a.marque) marques[sans(a.marque)] = a.marque; });
    const neuves = n.filter((x) => !deja.has("clicvia:" + x.code)).map((x) => ({ ...x, id: "clicvia:" + x.code, src: "clicvia", marque: marques[sans(x.marque)] || x.marque || null, photo: x.photos ? `${NOTRES}voiture/${x.code}/0.jpg` : null, vd: "i", fl: 0, eq: 0 }));
    return neuves.concat(liste.filter((a) => a.src !== "clicvia" || la.has(a.id)));        // retirée par son vendeur = disparaît tout de suite
  }
  const lien = (a) => a.src === "clicvia" ? `href="${window.racinePages ? window.racinePages() : racine}annonce/?id=${esc(a.id.split(":")[1])}"` : `href="${esc(a.url)}" target="_blank" rel="noopener nofollow"`;

  function charger() {
    if (DONNEES) return Promise.resolve(DONNEES);
    if (!chargement) {
      $("resume").textContent = T("Chargement des annonces…", "جارٍ تحميل الإعلانات…");
      chargement = Promise.all([fetch(racine + (MODE === "location" ? "donnees/annonces-location.json" : "donnees/annonces.json"), { cache: "no-cache" }).then((r) => r.json()), deposees()]).then(([d, chezNous]) => {
        DONNEES = avecLesNotres(d.a.map((l) => Object.fromEntries(d.cols.map((c, i) => [c, l[i]]))), chezNous).filter((a) => MODE === "location" ? a.tr === "location" : a.tr !== "location");
        MAJ = d.maj || "";
        remplirSelects();
        compterCats();
        return DONNEES;
      }).catch(() => { $("resume").textContent = T("Les annonces n'ont pas pu être chargées. Vérifiez la connexion.", "تعذّر تحميل الإعلانات. تحقق من الاتصال."); chargement = null; });
    }
    return chargement;
  }

  // ---- catégories, état, près de chez moi
  const cats = $("cats");
  // 03/12/2026 (Ahmed) : du plus d'annonces au moins d'annonces, de gauche à droite (ordre et nombres écrits à la construction : data-comptes)
  const COMPTES = {};
  if (cats && cats.dataset.comptes) cats.dataset.comptes.split(",").forEach((x) => { const p = x.split(":"); if (p[0]) COMPTES[p[0]] = +p[1] || 0; });
  if (Object.keys(COMPTES).length) CATS.sort((a, b) => (COMPTES[b[0]] || 0) - (COMPTES[a[0]] || 0));
  if (cats) {
    cats.innerHTML = (MODE === "location" ? [["", "Tout", "الكل"]].concat(CATS.slice(0, 5)) : MODE === "marche" ? CATS.filter((c) => COMPTES[c[0]]) : CATS).map((c) =>
      `<button type="button" data-cat="${c[0]}" aria-pressed="${c[0] === etat.cat}">${c[0] ? `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONES[c[0]]}</svg>` : `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>`}<span>${T(c[1], c[2])}</span></button>`).join("");
    cats.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-cat]");
      if (!b) return;
      etat.cat = b.dataset.cat;
      etat.piece = "";
      cats.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
      blocsCat();
      if (MODE === "marche") return;
      masquer();
      lancer();
    });
  }
  blocsCat();
  if (MODE === "marche") return;            // page marche/ : seulement les boutons de catégorie et leurs blocs
  function compterCats() {
    if (!cats || !DONNEES) return;
    const n = {};
    DONNEES.forEach((a) => { n[a.cat] = (n[a.cat] || 0) + 1; });
    cats.querySelectorAll("button[data-cat]").forEach((b) => {
      const c = b.dataset.cat ? (n[b.dataset.cat] || 0) : DONNEES.length;
      // 03/12/2026 (Ahmed) : plus de nombre sous les boutons (info inutile pour le visiteur)
      void c;
    });
  }
  // 06/12/2026 (Ahmed : « Neuf » doit donner le MÊME résultat que la page « Voitures neuves ») : pour les voitures et les utilitaires,
  // « Neuf » ouvre neuf/ (ar/neuf/ sur la page arabe) avec la recherche et les filtres que neuf/ comprend (q, marque, modele, pmin, pmax,
  // energie, carro, boite : lus par assets/neuf.js) ; le catalogue du neuf (donnees/neuf.json) n'a ni motos, ni camions, ni bus… :
  // pour ces catégories, « Neuf » garde les annonces qui disent « neuf » et le dit. « Les deux » : annonces + lien vers le neuf.
  const CATS_NEUF = ["voiture", "utilitaire"];
  const ENERGIE_N = { essence: "es", diesel: "di", hybride: "hy", electrique: "el" }, BOITE_N = { manuelle: "m", automatique: "a" };
  const slugN = (t) => sans(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  function adresseNeuf() {
    const q = (($("q") && $("q").value.trim()) || etat.q || "");
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    const mq = F("f-marque"), mo = F("f-modele");
    if (mq) p.set("marque", slugN(mq));
    if (mo) p.set("modele", mo);
    if (F("f-pmin")) p.set("pmin", F("f-pmin"));
    if (F("f-pmax")) p.set("pmax", F("f-pmax"));
    if (ENERGIE_N[F("f-energie")]) p.set("energie", ENERGIE_N[F("f-energie")]);
    if (BOITE_N[F("f-boite")]) p.set("boite", BOITE_N[F("f-boite")]);
    const ca = F("f-carro") || (etat.cat === "utilitaire" && !q ? "ut" : "");
    if (ca) p.set("carro", ca);
    const s = p.toString();
    return (window.racinePages ? window.racinePages() : racine) + "neuf/" + (s ? "?" + s : "");
  }
  window.adresseNeuf = adresseNeuf;   // crochet des tests
  function lienNeuf() {
    let l = $("lien-neuf");
    if (!l && $("resume")) { l = document.createElement("p"); l.id = "lien-neuf"; l.className = "lien-neuf"; $("resume").after(l); }
    if (!l) return;
    const cat = etat.cat || "voiture";
    if (MODE !== "vente" || etat.piece) { l.hidden = true; return; }
    if (etat.etat === "neuf" && !CATS_NEUF.includes(cat)) {
      l.textContent = T("Le catalogue des prix du neuf n'a que des voitures et des utilitaires : voici les annonces qui disent « neuf ».",
        "دليل أسعار الجديد لا يضم إلا السيارات والعربات النفعية: هذه الإعلانات التي تذكر «جديد».");
      l.hidden = false; return;
    }
    if (etat.etat === "" && CATS_NEUF.includes(cat)) {
      l.innerHTML = `<a href="${esc(adresseNeuf())}">${T("Voir aussi les prix du neuf (catalogue officiel) pour cette recherche ›", "شاهد أيضاً أسعار الجديد (الدليل الرسمي) لهذا البحث ›")}</a>`;
      l.hidden = false; return;
    }
    l.hidden = true;
  }
  const boutonsEtat = $("etat");
  if (boutonsEtat) boutonsEtat.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-etat]");
    if (!b) return;
    if (b.dataset.etat === "neuf" && MODE === "vente" && !etat.piece && CATS_NEUF.includes(etat.cat || "voiture")) {
      const u = adresseNeuf();
      if (window.allerVers) return window.allerVers(u);
      location.href = u; return;
    }
    etat.etat = b.dataset.etat;
    boutonsEtat.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    masquer();
    lancer();
  });
  const moi = $("moi");
  if (moi) {
    moi.insertAdjacentHTML("beforeend", GOUV.map((g) => `<option value="${g[0]}">${T(g[1], g[2])}</option>`).join(""));
    moi.value = etat.moi;
    moi.addEventListener("change", () => {
      etat.moi = moi.value;
      try { moi.value ? localStorage.setItem(MEMOIRE, moi.value) : localStorage.removeItem(MEMOIRE); } catch (e) { /* rien */ }
      majDeleg();
      lancer();
    });
  }
  const form = $("estimer");
  // 03/12/2026 (Ahmed) : après une recherche, la page va DIRECTEMENT aux annonces trouvées (les classements sont cachés pendant la recherche)
  function versListe() { const t = $("titre-liste"); if (t && t.scrollIntoView) setTimeout(() => t.scrollIntoView({ behavior: "smooth", block: "start" }), 60); }
  // rien dans la catégorie choisie (ex. « clio 2018 » tapé après l'exemple « Phare ») -> la catégorie qui a le plus de résultats
  function meilleureCategorie() {
    if (!etat.cat || !etat.q || filtrer().length) return;
    const garde = etat.cat; let best = null, n = 0;
    CATS.forEach((c) => { etat.cat = c[0]; const k = filtrer().length; if (k > n) { n = k; best = c[0]; } });
    etat.cat = best || garde;
    if (cats) cats.querySelectorAll("button[data-cat]").forEach((x) => x.setAttribute("aria-pressed", x.dataset.cat === etat.cat));
  }
  if (form) form.addEventListener("submit", (e) => {
    e.preventDefault(); etat.q = $("q").value.trim(); etat.piece = "";
    // 03/12/2026 (Ahmed) : un mot de catégorie tapé (« moto yamaha », « partner utilitaire », « جرار ») choisit la catégorie
    const r = lireRecherche(etat.q);
    if (r.cat && MODE !== "location") { etat.cat = r.cat; if (cats) cats.querySelectorAll("button[data-cat]").forEach((x) => x.setAttribute("aria-pressed", x.dataset.cat === etat.cat)); masquer(); }
    blocsCat();
    charger().then((d) => { if (d && !r.cat) meilleureCategorie(); blocsCat(); lancer(); versListe(); });
  });
  const voirTout = $("voir-tout");
  if (voirTout) voirTout.addEventListener("click", () => {
    if (!etat.actif) return lancer();
    etat.montres += PAR_PAGE; afficher();
  });

  // ---- filtres (sur place, tools/panneau-filtres.html) : chaque contrôle « f-… » a son test ; critère sans objet pour la
  // catégorie choisie (data-cats) ou pour « Neuf » (data-sans-neuf) = masqué ET remis à zéro ; puces des filtres actifs ; « Voir N annonces »
  const panneau = $("panneau");
  const F = (id) => $(id) ? ($(id).type === "checkbox" ? ($(id).checked ? "1" : "") : $(id).value) : "";
  const EQ = { "f-eq-toit": 1, "f-eq-gps": 2, "f-eq-camera": 4, "f-eq-cuir": 8, "f-eq-jantes": 16, "f-eq-radar": 32, "f-eq-regul": 64, "f-eq-multi": 128 };
  const FL = { "f-4x4": 1, "f-pop": 2, "f-1main": 4, "f-fcr": 8 };
  const CC = { 50: [0, 50], 125: [51, 125], 250: [126, 250], 500: [251, 500], 501: [501, 1e5] };
  const jour = (iso) => Math.floor((Date.parse(String(iso).slice(0, 10) + "T00:00:00Z") || 0) / 864e5);
  const TESTS = {
    "f-marque": (a, v) => a.marque === v, "f-modele": (a, v) => a.modele === v, "f-energie": (a, v) => a.energie === v, "f-boite": (a, v) => a.boite === v,
    "f-carro": (a, v) => a.ca === v, "f-type-moto": (a, v) => a.ca === v, "f-couleur": (a, v) => a.co === v,
    "f-cc": (a, v) => a.cc != null && a.cc >= CC[v][0] && a.cc <= CC[v][1],
    "f-cv": (a, v) => a.cv != null && (+v >= 10 ? a.cv >= 10 : a.cv === +v),
    "f-places": (a, v) => a.pl != null && (+v >= 9 ? a.pl >= 9 : a.pl === +v), "f-portes": (a, v) => a.po === +v,
    "f-pmin": (a, v) => a.prix && a.prix >= +v, "f-pmax": (a, v) => a.prix && a.prix <= +v, "f-px": (a, v) => a.px === +v,
    "f-avis": (a, v) => a.n && a.n <= +v, "f-amin": (a, v) => a.annee && a.annee >= +v, "f-kmax": (a, v) => a.km != null && a.km <= +v,
    "f-clim": (a) => a.clim === 1, "f-vendeur": (a, v) => a.vd === v, "f-photo": (a) => !!a.photo, "f-deleg": (a, v) => a.deleg === v,
    "f-date": (a, v) => { const ref = Math.max(jour(new Date().toISOString()), jour(MAJ)); return !!a.date && ref - jour(a.date) < +v; }
  };
  Object.keys(EQ).forEach((id) => { TESTS[id] = (a) => ((a.eq || 0) & EQ[id]) === EQ[id]; });
  Object.keys(FL).forEach((id) => { TESTS[id] = (a) => ((a.fl || 0) & FL[id]) === FL[id]; });
  const vider = (el) => { if (el.type === "checkbox") el.checked = false; else if (el.tagName === "SELECT") el.selectedIndex = 0; else el.value = ""; };
  const masque = (el) => !!el.closest("[data-cats][hidden],[data-sans-neuf][hidden],#l-deleg[hidden]");
  // filtres actifs : [id, valeur] des contrôles visibles et remplis (le gouvernorat est à part : il remplace « Près de chez moi »)
  const actifs = () => Object.keys(TESTS).filter((id) => $(id) && F(id) !== "" && !masque($(id))).map((id) => [id, F(id)]);
  function masquer() {
    if (!panneau) return;
    panneau.querySelectorAll("[data-cats],[data-sans-neuf]").forEach((el) => {
      const cats = el.dataset.cats ? el.dataset.cats.split(" ") : null;
      el.hidden = !!((cats && etat.cat && !cats.includes(etat.cat)) || (el.hasAttribute("data-sans-neuf") && etat.etat === "neuf"));
      if (el.hidden) el.querySelectorAll("select,input").forEach(vider);
    });
    majBouton();
  }
  function majDeleg() {
    const l = $("l-deleg"), s = $("f-deleg");
    if (!l || !s) return;
    const g = F("f-gouv") || etat.moi, avant = s.value, n = {};
    (DONNEES || []).forEach((a) => { if (g && a.gouv === g && a.deleg) n[a.deleg] = (n[a.deleg] || 0) + 1; });
    const noms = Object.keys(n).sort((x, y) => x.localeCompare(y, "fr"));
    l.hidden = !noms.length;
    s.innerHTML = `<option value="">${T("Toutes", "الكل")}</option>` + noms.map((d) => `<option value="${esc(d)}">${esc(d)} (${nb(n[d])})</option>`).join("");
    s.value = noms.includes(avant) ? avant : "";
  }
  function majBouton() {
    if (!panneau) return;
    const act = new Set(actifs().map((x) => x[0]));
    // nombre sur « + Plus de filtres » : les filtres choisis DANS ce repli (les essentiels restent visibles)
    const plus = $("plus-filtres"), nf = $("nf");
    const total = plus ? [...plus.querySelectorAll("select[id^=f-],input[id^=f-]")].filter((el) => act.has(el.id) || (el.id === "f-gouv" && el.value)).length : 0;
    if (nf) { nf.textContent = total ? String(total) : ""; nf.hidden = !total; }
    if (DONNEES && $("voir-n")) { const n = filtrer().length; $("voir-n").textContent = n ? T(`Voir ${nb(n)} annonces`, `عرض ${n} إعلان`) : T("Aucune annonce : retirez un filtre", "لا يوجد إعلان: احذف تصفية"); }
  }
  function remplirSelects() {
    const mq = {}, mo = {};
    DONNEES.forEach((a) => { if (a.marque) { mq[a.marque] = (mq[a.marque] || 0) + 1; (mo[a.marque] = mo[a.marque] || {})[a.modele || ""] = 1; } });
    const tous = `<option value="">${T("Toutes", "الكل")}</option>`;
    const avant = F("f-marque");        // choix fait avant la fin du chargement (marques écrites dès le serveur) : gardé
    $("f-marque").innerHTML = tous + Object.keys(mq).sort().map((m) => `<option value="${esc(m)}">${esc(m)} (${nb(mq[m])})</option>`).join("");
    if (mq[avant]) $("f-marque").value = avant;
    const modeles = () => { const m = F("f-marque"); $("f-modele").innerHTML = tous + (m ? Object.keys(mo[m]).filter(Boolean).sort().map((x) => `<option>${esc(x)}</option>`).join("") : ""); };
    modeles();
    $("f-marque").addEventListener("change", modeles);
    $("f-gouv").innerHTML = tous + GOUV.map((g) => `<option value="${g[0]}">${T(g[1], g[2])}</option>`).join("");
    $("f-gouv").addEventListener("change", majDeleg);
    majDeleg();
    masquer();
  }
  // 03/12/2026 (Ahmed : « pourquoi le filtre ouvre une nouvelle fenêtre ? ») : filtres SUR PLACE comme l'Immobilier (essentiels visibles,
  // « + Plus de filtres » repliable, « Voir N annonces » en dessous) ; les annonces se chargent au 1er geste dans le bloc (§ 60)
  if (panneau) {
    const premier = () => { charger().then(() => { masquer(); }); };
    panneau.addEventListener("focusin", premier);
    panneau.addEventListener("pointerdown", premier);
    if ($("plus-filtres")) $("plus-filtres").addEventListener("toggle", premier);
    panneau.addEventListener("change", majBouton);
    panneau.addEventListener("input", majBouton);
    $("effacer").addEventListener("click", () => { panneau.querySelectorAll("select,input").forEach(vider); majDeleg(); majBouton(); });
    $("voir-n").addEventListener("click", () => { lancer(); versListe(); });
  }

  // ---- puces des filtres actifs, en haut de la liste : un toucher retire le filtre
  const puces = $("puces");
  const libelle = (el) => { const l = el.closest("label"), s = l && l.querySelector("span"); return s ? s.textContent.trim() : ""; };
  function majPuces() {
    if (!puces) return;
    const p = [];
    if (etat.q) p.push(["q", `« ${etat.q} »`]);
    if (etat.nom) p.push(["nom", etat.nom]);
    if (etat.piece) p.push(["piece", nomPiece(etat.piece)]);
    if (etat.etat) p.push(["etat", etat.etat === "neuf" ? T("Neuf", "جديد") : T("Occasion", "مستعمل")]);
    if (F("f-gouv")) p.push(["f-gouv", NOM_GOUV[F("f-gouv")]]);
    else if (etat.moi) p.push(["moi", T(`Près de chez moi : ${NOM_GOUV[etat.moi]}`, `قريب مني: ${NOM_GOUV[etat.moi]}`)]);
    actifs().forEach(([id, v]) => {
      const el = $(id);
      const val = el.type === "checkbox" ? "" : el.tagName === "SELECT" ? el.options[el.selectedIndex].textContent.replace(/ \(\d[\d  ]*\)$/, "").trim() : nb(v);
      p.push([id, val ? `${libelle(el)} : ${val}` : libelle(el)]);
    });
    puces.innerHTML = p.map(([id, t]) => `<button type="button" class="puce" data-retire="${id}" aria-label="${esc(T(`Retirer le filtre ${t}`, `حذف التصفية ${t}`))}">${esc(t)}<span aria-hidden="true">×</span></button>`).join("")
      + (p.length > 1 ? `<button type="button" class="puce tout-effacer" data-retire="*">${T("Tout effacer", "مسح الكل")}</button>` : "");
    puces.hidden = !p.length;
  }
  if (puces) puces.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-retire]");
    if (!b) return;
    const id = b.dataset.retire;
    if (id === "*") {        // « Tout effacer » : recherche, filtres, neuf / occasion, près de chez moi
      etat.q = ""; etat.nom = ""; etat.piece = ""; etat.etat = ""; etat.moi = ""; if ($("q")) $("q").value = ""; if (moi) moi.value = "";
      try { localStorage.removeItem(MEMOIRE); } catch (x) { /* rien */ }
      if (boutonsEtat) boutonsEtat.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x.dataset.etat === ""));
      if (panneau) panneau.querySelectorAll("select,input").forEach(vider);
      if ($("f-marque")) $("f-marque").dispatchEvent(new Event("change"));
      majDeleg(); masquer();
    }
    else if (id === "q") { etat.q = ""; if ($("q")) $("q").value = ""; }
    else if (id === "nom") etat.nom = "";
    else if (id === "piece") etat.piece = "";
    else if (id === "etat") { etat.etat = ""; if (boutonsEtat) boutonsEtat.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x.dataset.etat === "")); masquer(); }
    else if (id === "moi") { etat.moi = ""; if (moi) moi.value = ""; try { localStorage.removeItem(MEMOIRE); } catch (x) { /* rien */ } majDeleg(); }
    else if ($(id)) { vider($(id)); if (id === "f-gouv") majDeleg(); if (id === "f-marque") $(id).dispatchEvent(new Event("change")); }
    majBouton();
    lancer();
  });

  // ---- recherche : « clio 2020 », « golf 7 diesel », « بيجو 208 »
  // mots de CATÉGORIE (03/12/2026, Ahmed : « moto yamaha » donnait 5 annonces, « partner utilitaire » 0) : le mot choisit la catégorie et
  // n'est plus exigé dans le titre ; « tracteur » reste aussi cherché (agricole = aussi moissonneuses…)
  const MOTS_CAT = [["moto", /^(motos?|scooters?|scouters?|scooteurs?|mobylettes?|cyclomoteurs?|دراجه|دراجة|دراجات|موتور|موتورات|سكوتر)$/],
    ["utilitaire", /^(utilitaires?|نفعيه|نفعية|نفعيات)$/], ["camion", /^(camions?|poids-lourds?|شاحنه|شاحنة|شاحنات|كميون)$/], ["bus", /^(bus|autobus|minibus|حافله|حافلة|حافلات|كار)$/],
    ["agricole", /^(tracteurs?|جرار|جرارات|تراكتور)$/, true], ["piece", /^(pieces?|قطعه|قطعة|قطع|غيار)$/], ["chantier", /^(chantier|engins?)$/],
    ["chariot", /^(chariots?|clark|رافعه|رافعة)$/], ["camping", /^(camping-?cars?|caravanes?)$/], ["voiture", /^(voitures?|سياره|سيارة|سيارات|كرهبه|كرهبة)$/]];
  function lireRecherche(q) {
    const s = sans(q).replace(/camping[ -]car/g, "camping-car").replace(/poids lourds?/g, "poids-lourd");
    const an = (s.match(/\b(19[89]\d|20[0-2]\d)\b/) || [])[1];
    let cat = "";
    const mots = s.replace(/\b(19[89]\d|20[0-2]\d)\b/g, " ").split(/\s+/).filter((m) => m.length > 0).filter((m) => {
      const c = MOTS_CAT.find((x) => x[1].test(m));
      if (!c) return true;
      if (!cat) cat = c[0];
      return !!c[2];
    });
    return { an: an ? +an : null, mots, cat };
  }
  function correspond(a, r) {
    if (!r.mots.length) return true;
    const texte = sans(`${a.marque || ""} ${a.modele || ""} ${a.titre} ${a.energie || ""} ${a.boite || ""}`);
    return r.mots.every((m) => texte.includes(m) || texte.replace(/\s/g, "").includes(m));
  }

  function filtrer() {
    const r = lireRecherche(etat.q);
    const gouv = F("f-gouv") || etat.moi;
    const tests = actifs().map(([id, v]) => (a) => TESTS[id](a, v));
    return (DONNEES || []).filter((a) => (!etat.nom || (a.marque && a.modele && a.marque + " " + a.modele === etat.nom)) && (!etat.piece || a.tp === etat.piece) && (!etat.cat || a.cat === etat.cat) && (!etat.etat || a.etat === etat.etat) && (!gouv || a.gouv === gouv)
      && (!r.an || (a.annee && Math.abs(a.annee - r.an) <= 2)) && correspond(a, r) && tests.every((t) => t(a)));
  }
  function trier(l) {
    const t = F("f-tri") || "date";
    const cle = { date: (a) => -(Date.parse(a.date) || 0), affaire: (a) => (a.n ? a.ec : 999), prix: (a) => a.prix || 1e12, "-prix": (a) => -(a.prix || 0), km: (a) => a.km == null ? 1e12 : a.km, annee: (a) => -(a.annee || 0) }[t] || ((a) => -(Date.parse(a.date) || 0));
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
    return `<article class="an"><a class="photo" ${lien(a)} tabindex="-1" aria-hidden="true">${photo}</a><div><h3><a ${lien(a)}>${esc(titre)}</a></h3><div class="prix">${prix}</div><ul class="cles">${cles}</ul><div class="lieu">${esc(NOM_GOUV[a.gouv] || a.gouv)}${a.deleg ? ", " + esc(a.deleg) : ""}</div>${jauge}</div></article>`;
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
    const marche = document.querySelector(".vo .liste-repli");
    if (marche && MODE !== "location") marche.hidden = !!(etat.q || etat.nom || etat.piece);   // recherche : les annonces d'abord (Ahmed, 03/12/2026)
    const liste = trier(filtrer());
    const r = lireRecherche(etat.q);
    $("titre-liste").textContent = MODE === "location" ? T("Véhicules à louer", "عربات للكراء") : etat.q ? T(`Résultats pour « ${etat.q} »`, `نتائج «${etat.q}»`) : etat.nom ? T(`Annonces : ${etat.nom}`, `إعلانات: ${etat.nom}`) : etat.piece ? T(`Annonces : ${nomPiece(etat.piece)}`, `إعلانات: ${nomPiece(etat.piece)}`) : T("Toutes les annonces", "كل الإعلانات");
    $("resume").textContent = liste.length ? T(`${nb(liste.length)} annonces`, `${liste.length} إعلان`) + (etat.moi ? T(` · ${NOM_GOUV[etat.moi]}`, ` · ${NOM_GOUV[etat.moi]}`) : "")
      : T("Aucune annonce ne correspond. Essayez moins de filtres ou toute la Tunisie.", "لا يوجد إعلان مطابق. جرّب تصفية أقل أو كل تونس.");
    estimation(liste, r);
    compterRecherche(liste);
    majPuces();
    lienNeuf();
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
  if ((etat.nom || etat.piece) && MODE !== "location") { lancer(); const t = $("titre-liste"); if (t && t.scrollIntoView) setTimeout(() => t.scrollIntoView({ block: "start" }), 50); }
  // 03/12/2026 (Ahmed) : « Trier » visible au-dessus des annonces (comme l'Immobilier) ; un choix relance la liste
  if ($("f-tri")) $("f-tri").addEventListener("change", lancer);
  window.voAnnonces = { filtrer: () => filtrer(), lancer, etat, charger };          // crochet des tests
})();
// DESIGN.1 (05/12/2026) : une photo d'annonce ou de modèle qui ne se charge pas devient une vignette neutre (jamais une image cassée)
// 08/12/2026 : une photo déjà en échec AVANT ce script (réponse d'erreur rapide de la source) est aussi remplacée au chargement
function voPhotoVide(im) {
  if (!im || im.tagName !== "IMG" || !im.closest || !im.closest(".vo")) return;
  if (!(im.classList.contains("ph-mo") || im.closest(".photo") || im.classList.contains("ph-phrase"))) return;
  const v = document.createElement("span");
  v.className = (im.className ? im.className + " " : "") + "ph-vide";
  v.setAttribute("aria-hidden", "true");
  im.replaceWith(v);
}
document.addEventListener("error", (ev) => voPhotoVide(ev.target), true);
[].slice.call(document.images || []).forEach((im) => { if (im.complete && im.getAttribute("src") && im.naturalWidth === 0) voPhotoVide(im); });
