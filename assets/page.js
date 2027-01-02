/* Langue (français / arabe), en-tête, menu et pied de page communs, partage, protections — repris d'Outils pratiques Tunisie */
const MAJ = "21/12/2026";   // date de la dernière vérification des règles (mise à jour par le robot surveillance.yml)
const ANNEE = 2026;          // année des règles affichée sur le site (changée par le robot en janvier)
// Menu de l'en-tête (toutes les pages) : les outils du site + nos sites voisins (demande d'Ahmed, 09/10/2026 :
// « ajoute lien auto-école et lien code de la route »). Lien externe = bouton à bordure dorée avec le logo du site
// (copie locale : la CSP n'autorise que les images du site). Clic compté : « lien-site/<nom> ».
// 03/12/2026 (décision d'Ahmed) : l'accueil = les annonces ; menu principal = annonces, marché, neuf, location, pièces, Mes échéances ;
// pages secondaires (vignette, visite, carburant, achat-vente, entretien, Pass) : sur « Mes échéances » et en bas de page ;
// nos autres sites (Code de la route, Auto-écoles) : PLUS dans la barre (Ahmed : « qui achète une voiture a déjà son permis ») ;
// ils restent dans l'encadré « Gratuit aussi sur nos sites » et en bas de page.
const MENU_SITE = [
  ["", "Annonces", "إعلانات"],
  ["deposer/", "Publier une annonce", "انشر إعلانًا"],
  ["marche/", "Prix du marché", "أسعار السوق"],
  ["neuf/", "Voitures neuves", "سيارات جديدة"],
  ["location/", "Location", "كراء"],
  ["pieces-reparateurs/", "Pièces et garages", "قطع الغيار والمصلحون"],
  ["echeances/", "Mes échéances", "مواعيدي"]
];

// La mémoire du navigateur est PARTAGÉE par tous les sites d'ah6259.github.io : n'accepter que « fr » ou « ar »
(function () {
  const html = document.documentElement;
  const racine = html.dataset.racine || "";                      // dossier des FICHIERS (style, scripts, images, données)
  // UNE ADRESSE PAR LANGUE (21/11/2026, tools/construire.py) : la page française est à son adresse, la page arabe dans ar/.
  // Sur ces pages (data-langue-fixe), la langue est celle de l'ADRESSE : le bouton de langue ouvre l'autre adresse
  // (data-autre-langue, mêmes paramètres, même ancre) ; un ancien lien « ?lang=ar », ou un visiteur venu d'une page du site
  // qui avait choisi l'autre langue, est renvoyé vers la bonne adresse. Jamais pour un robot (Google, visiteur simulé) ni dans un cadre.
  // video/ garde une seule adresse (?lang=ar) et l'ancien bouton qui change la page sur place.
  const FIXE = html.dataset.langueFixe === "fr" || html.dataset.langueFixe === "ar" ? html.dataset.langueFixe : "";
  // dossier des PAGES : ar/… sur une page arabe ; sur video/ (langue changée sur place), celui de la langue affichée
  const site = () => FIXE ? (html.dataset.site !== undefined ? html.dataset.site : racine) : (html.lang === "ar" ? racine + "ar/" : racine);
  window.racinePages = site;
  let langue = "fr", gardee = "";
  try { gardee = /^(fr|ar)$/.test(localStorage.getItem("langue") || "") ? localStorage.getItem("langue") : ""; } catch (e) {}
  langue = gardee || ((navigator.language || "").startsWith("ar") ? "ar" : "fr");
  const demande = new URLSearchParams(location.search).get("lang");
  if (demande === "ar" || demande === "fr") langue = demande;
  // janvier 2027 : le choix de langue est GARDÉ avant d'ouvrir l'autre adresse (bouton du haut ET lien « Cette page en arabe » du bas) ; sinon la page
  // arabe lisait l'ancien choix et renvoyait le visiteur au français. Une page que l'on quitte (« partie ») ne réécrit plus jamais ce choix.
  let partie = false;
  ["click", "auxclick"].forEach(ev => document.addEventListener(ev, e => {
    const a = e.target && e.target.closest ? e.target.closest("a[hreflang]") : null;
    if (a && a.host === location.host && /^(fr|ar)$/.test(a.hreflang)) { partie = a.hreflang !== html.lang; try { localStorage.setItem("langue", a.hreflang); } catch (x) {} }
  }, true));
  const aller = () => {                                           // autre adresse de la même page, mêmes paramètres, même ancre
    const q = new URLSearchParams(location.search); q.delete("lang");
    const u = html.dataset.autreLangue + (q.toString() ? "?" + q : "") + location.hash;
    partie = true;
    if (window.allerVers) return window.allerVers(u);            // pour les tests
    try { location.replace(u); } catch (e) {}
  };
  if (FIXE) {
    let robot = false;
    try { robot = navigator.webdriver === true || window.top !== window.self; } catch (e) { robot = true; }
    const duSite = (document.referrer || "").indexOf(location.origin + "/") === 0;
    const voulue = (demande === "ar" || demande === "fr") ? demande : (duSite ? gardee : "");
    langue = FIXE;
    if (voulue && voulue !== FIXE && !robot) aller();
  }

  window.T = (fr, ar) => html.lang === "ar" ? ar : fr;

  // sélecteur de langue commun clicvia-ds (§ 91, lot 3, décembre 2026) : « Fr | ع » ; la langue de la page est marquée (aria-current), l'AUTRE
  // (class="langue", vrai lien vers l'autre adresse) change de langue ; au téléphone, seule l'autre langue reste visible (44 px)
  function langues() {
    const esc = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    const autre = FIXE ? (html.dataset.autreLangue || "") : "?lang=" + (html.lang === "ar" ? "fr" : "ar");
    const lien = (l, court, long) => html.lang === l
      ? `<a aria-current="true" href="${esc(location.pathname)}" hreflang="${l}" lang="${l}" title="${long}">${court}</a>`
      : `<a class="langue" href="${esc(autre)}" hreflang="${l}" lang="${l}" title="${long}">${court}</a>`;
    return `<nav class="ds-langues" aria-label="${T("Langue", "اللغة")}">${lien("fr", "Fr", "Français")}${lien("ar", "ع", "العربية")}</nav>`;
  }
  function cadre() {
    // bouton doré « Pass Ma voiture » (un seul nom partout depuis le 25/11/2026, avant « Pass Rappels ») : SEULEMENT sur les pages du Pass (<body data-pass>), jamais sur l'accueil
    // (règle commune : le payant est découvert au moment du besoin). Voir assets/pass.js.
    const passIci = !!document.body && document.body.hasAttribute("data-pass");
    const ici = location.pathname.replace(/index\.html$/, ""), P = site();
    // 03/12/2026 (Ahmed, nouveau nom « Auto Moto Tunisie ») : petite phrase sous le nom quand il y a la place (cachée sur téléphone).
    // Avant (même jour) : « N annonces lues cette nuit » — le nombre reste écrit sur l'accueil, sous les filtres (meta nb-annonces gardée).
    function sousTitre() {
      return T("Voitures · Motos · Camions · Pièces — annonces et vrai prix", "سيارات · دراجات نارية · شاحنات · قطع غيار — إعلانات والسعر الحقيقي");
    }
    const e = document.getElementById("entete");
    if (e) e.innerHTML = `
      <div class="wrap">
        <a class="logo" href="${P || "./"}">
          <picture class="logo-mark"><source srcset="${racine}assets/logo-sombre.svg" media="(prefers-color-scheme: dark)"><img src="${racine}assets/logo.svg" alt="" width="34" height="34"></picture>
          <span class="logo-nom">${T("Auto Moto Tunisie", "أوتو موتو تونس")}
            <small>${sousTitre()}</small></span>
        </a>
        <div class="entete-boutons">
          ${passIci ? `<a class="entete-pass${typeof passActif === "function" && passActif() ? " actif" : ""}" href="${P}pass/" data-clic="pass-entete"><span class="long">${T("Pass Ma voiture", "باقة سيارتك")}</span><span class="court">${T("Pass", "الباقة")}</span></a>` : ""}
          <button class="partager" type="button" aria-label="${T("Partager cette page", "شارك هذه الصفحة")}" title="${T("Partager", "شارك")}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg></button>
          ${langues()}
        </div>
      </div>
      <nav class="menu" aria-label="${T("Rubriques", "الأبواب")}"><div class="wrap">${MENU_SITE.map(([h, fr, ar, ico, nom]) => /^https:/.test(h)
        ? `<a class="menu-annuaire" href="${h}" target="_blank" rel="noopener" data-compteur="lien-site/${nom}">${ico ? `<img src="${racine}${ico}" alt="" width="20" height="20">` : ""}${T(fr, ar)}</a>`
        : `<a href="${P}${h || (P ? "" : "./")}"${(h ? ici.endsWith("/" + h) : !P) ? ' aria-current="page"' : ""}>${T(fr, ar)}</a>`).join("")}</div></nav>`;
    const p = document.getElementById("pied");
    if (p) p.innerHTML = `
      <div class="wrap">
        <a class="ds-signature" href="${T("https://clicvia.com/", "https://clicvia.com/ar/")}" rel="noopener">Clicvia</a>
        <div class="pied-logo"><picture><source srcset="${racine}assets/logo-sombre.svg" media="(prefers-color-scheme: dark)"><img src="${racine}assets/logo.svg" alt="" width="24" height="24"></picture> ${T("Auto Moto Tunisie", "أوتو موتو تونس")}</div>
        <nav>
          <a href="${P}echeances/">${T("Mes échéances et rappels", "مواعيدي والتذكير")}</a>
          <a href="${P}vignette/">${T("Vignette", "معلوم الجولان")}</a>
          <a href="${P}visite-technique/">${T("Visite technique", "الفحص الفني")}</a>
          <a href="${P}carburant/">${T("Prix des carburants", "أسعار المحروقات")}</a>
          <a href="${P}achat-vente/">${T("Acheter ou vendre une voiture", "شراء أو بيع سيارة")}</a>
          <a href="${P}entretien/">${T("Entretien", "الصيانة")}</a>
          <a href="${P}a-propos/">${T("Comment fonctionne le site ?", "كيف يعمل الموقع؟")}</a>
          ${P ? `<a href="${P}pass/" data-clic="pass-pied">${T("Pass Ma voiture", "باقة سيارتك")}</a>` : ""}
          <a href="${P}echeances/#avis">${T("Votre avis", "رأيك")}</a>
        <a href="https://code.clicvia.com/" rel="noopener" target="_blank" data-compteur="lien-site/code-route">${T("Code de la route", "قانون الطرقات")}</a>
        <a href="https://auto-ecoles.clicvia.com/" rel="noopener" target="_blank" data-compteur="lien-site/auto-ecoles">${T("Auto-écoles", "مدارس تعليم السياقة")}</a>
        <a href="${T("https://clicvia.com/", "https://clicvia.com/ar/")}" rel="noopener" target="_blank">${T("Tous nos services", "كل خدماتنا")}</a>
        <a href="${T("https://clicvia.com/confidentialite/", "https://clicvia.com/ar/confidentialite/")}" rel="noopener" target="_blank">${T("Confidentialité", "الخصوصية")}</a>
        <a href="${T("https://clicvia.com/conditions/", "https://clicvia.com/ar/conditions/")}" rel="noopener" target="_blank">${T("Conditions d'utilisation", "شروط الاستعمال")}</a>
        </nav>
        <p>${T(`Règles vérifiées le ${MAJ} (loi de finances ${ANNEE}, textes de l'ATTT et du ministère de l'Industrie).`,
               `قواعد تم التثبت منها في ${MAJ} (قانون المالية لسنة ${ANNEE}، نصوص الوكالة الفنية للنقل البري ووزارة الصناعة).`)}</p>
        <p>${T("Résultats indicatifs : ce site n'est pas un service officiel. Vos dates restent dans votre téléphone, sauf si vous activez les rappels Telegram.",
               "نتائج تقريبية: هذا الموقع ليس خدمة رسمية. تبقى تواريخك في هاتفك، إلا إذا فعّلت تذكيرات تيليغرام.")}</p>
        <p>${T("Photos : Wikimedia Commons, licences libres —", "الصور: ويكيميديا كومنز، رخص حرة —")} <a href="${P}a-propos/#photos">${T("auteurs et licences", "المؤلفون والرخص")}</a>.</p>
        <p>© 2026 Auto Moto Tunisie — ${T("tous droits réservés.", "جميع الحقوق محفوظة.")}</p>
      </div>`;
    document.querySelectorAll(".langue").forEach(b =>
      b.addEventListener("click", ev => {
        if (ev && ev.preventDefault) ev.preventDefault();
        const l = html.lang === "ar" ? "fr" : "ar";
        if (!FIXE) return appliquer(l);
        try { localStorage.setItem("langue", l); } catch (e) {}
        aller();
      }));
    // bouton Partager (règle commune) : menu de partage du téléphone, sinon WhatsApp, avec la page vidéo + l'adresse du site
    document.querySelectorAll(".partager").forEach(b => b.addEventListener("click", () => {
      try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: "partage" + location.pathname.replace(/^\/ma-voiture-tunisie\//, "/"), title: "Partage", event: true }); } catch (e) {}
      return window.partagerLien();
    }));
    document.querySelectorAll("[data-maj]").forEach(x => x.textContent = MAJ);
    document.querySelectorAll("img[data-alt-ar]").forEach(i => {
      if (!i.dataset.altFr) i.dataset.altFr = i.alt;
      i.alt = html.lang === "ar" ? i.dataset.altAr : i.dataset.altFr;
    });
    document.querySelectorAll("[data-ph-fr]").forEach(i => { i.placeholder = html.lang === "ar" ? i.dataset.phAr : i.dataset.phFr; });
    document.querySelectorAll("option[data-fr]").forEach(o => { o.textContent = html.lang === "ar" ? o.dataset.ar : o.dataset.fr; });
  }

  function appliquer(l) {
    html.lang = l; html.dir = l === "ar" ? "rtl" : "ltr";
    if (!partie) try { localStorage.setItem("langue", l); } catch (e) {}
    cadre();
    document.dispatchEvent(new Event("langue"));
  }
  document.addEventListener("DOMContentLoaded", () => appliquer(langue));
})();

/* Boutons de choix (un seul actif) : <div class="choix" data-nom="x"><button data-v="..."> */
function choixValeur(nom) {
  const b = document.querySelector(`.choix[data-nom="${nom}"] button.on`);
  return b ? b.dataset.v : null;
}
document.addEventListener("click", e => {
  const b = e.target.closest(".choix button");
  if (!b) return;
  b.parentNode.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
  document.dispatchEvent(new Event("recalcul"));
});

/* Nombres : « 1 234,500 DT », isolés dans un texte arabe (U+2066…U+2069) */
const iso = s => document.documentElement.lang === "ar" ? "⁦" + s + "⁩" : String(s);
function nombre(v, dec) {
  const n = Number(v) || 0, d = dec === undefined ? 3 : dec;
  const [e, f] = Math.abs(n).toFixed(d).split(".");
  return (n < 0 ? "−" : "") + e.replace(/\B(?=(\d{3})+(?!\d))/g, " ") + (f ? "," + f : "");
}
const dt = v => iso(nombre(v) + " DT");
// date lisible « 05/04/2027 » (et jour de la semaine en toutes lettres si demandé)
function dateLisible(d, jour) {
  if (!(d instanceof Date) || isNaN(d)) return "";
  const s = String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + d.getFullYear();
  if (!jour) return iso(s);
  const J = T(["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"][d.getDay()],
              ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"][d.getDay()]);
  return J + " " + iso(s);
}

function lienWhatsApp(texte) {
  return "https://wa.me/?text=" + encodeURIComponent(texte + " " + location.href.split("?")[0]);
}
const ICONE_WHATSAPP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.4 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.6-.1 1.2z"/></svg>';

/* ---- Protection légère contre la copie (consigne commune) ----
   Photos : pas de clic droit ni de glisser. Textes de valeur : la source est ajoutée au texte copié.
   Restent copiables : résultats calculés, champs de formulaire et liens. */
const ZONE_COPIABLE = ".resultat, input, select, textarea, a";
const ZONE_PROTEGEE = ".hero, main .carte";
document.addEventListener("contextmenu", e => { if (e.target.closest("img, .illus")) e.preventDefault(); });
document.addEventListener("dragstart", e => { if (e.target.closest("img")) e.preventDefault(); });
document.addEventListener("copy", e => {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !e.clipboardData) return;
  const n = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
  if (!n || n.closest(ZONE_COPIABLE) || !n.closest(ZONE_PROTEGEE)) return;
  e.clipboardData.setData("text/plain", sel.toString() + "\n\nSource : " + location.href.split("?")[0] + " — © tous droits réservés");
  e.preventDefault();
});
/* Pas d'affichage dans le cadre (iframe) d'un autre site */
(function () {
  if (window.top === window.self || location.protocol === "file:") return;
  let memeSite = false;
  try { memeSite = window.top.location.hostname === location.hostname; } catch (e) { memeSite = false; }
  if (!memeSite) { try { window.top.location.href = location.href; } catch (e) { document.documentElement.style.display = "none"; } }
})();

/* Installation sur le téléphone : service worker PRUDENT (sw.js : réseau d'abord pour les pages et les données). */
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => {
    try { navigator.serviceWorker.register(BASE_SITE + "sw.js", { scope: BASE_SITE }).catch(() => {}); } catch (e) { /* rien : le site marche sans */ }
  });
}

/* Clics vers nos autres sites, comptés anonymement dans GoatCounter (« lien-site/<nom> ») */
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest("a[data-compteur]");
  if (!a) return;
  try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: a.dataset.compteur, title: "Lien vers un autre site : " + a.dataset.compteur, event: true }); } catch (x) { /* rien : le lien marche sans */ }
});

/* Clics vers le Pass Ma voiture (25/11/2026, décision d'Ahmed ; PAS de gratuité) : tout lien data-clic="<nom>" (encadrés des pages vignette,
   visite technique, carburant et achat-vente, encart de la 2e voiture et du carnet, pied de page, en-tête des pages du Pass, rappel « Renouveler mon Pass ») est compté
   dans GoatCounter comme un ÉVÉNEMENT « /ma-voiture-tunisie/clic/<nom> » (préfixe du site, compteur commun), sans savoir qui clique.
   Rien si GoatCounter est absent ou bloqué ; le lien s'ouvre toujours. */
const TITRES_CLIC = { "pass-vignette": "Clic vers le Pass (page vignette)", "pass-visite": "Clic vers le Pass (page visite technique)",
  "pass-carburant": "Clic vers le Pass (page carburant)", "pass-achat-vente": "Clic vers le Pass (page achat-vente)",
  "pass-2e-voiture": "Clic vers le Pass (2e voiture)", "pass-entretien": "Clic vers le Pass (carnet des dépenses)", "pass-pied": "Clic vers le Pass (pied de page)",
  "pass-entete": "Clic vers le Pass (en-tête)", "pass-rappels-telegram": "Clic vers le Pass (rappels Telegram)", "pass-rappel": "Clic « Renouveler mon Pass » (rappel de fin)", "pass-a-propos": "Clic vers le Pass (Comment fonctionne le site)" };
document.addEventListener("click", e => {
  const a = e.target && e.target.closest && e.target.closest("a[data-clic]");
  if (!a) return;
  const nom = (a.getAttribute("data-clic") || "").replace(/[^a-z0-9-]/g, "");
  if (!nom) return;
  try { if (window.goatcounter && typeof window.goatcounter.count === "function")
    window.goatcounter.count({ path: "/ma-voiture-tunisie/clic/" + nom, title: TITRES_CLIC[nom] || "Clic " + nom, event: true }); } catch (x) { /* rien : le lien marche sans */ }
});

/* >>> vidéo de présentation : page video/ partagée par le bouton « Partager » (outil vidéos d'Ahmed) */
/* Adresse du site (11 octobre 2026) : voiture.clicvia.com (racine « / ») ; l'ancienne adresse ah6259.github.io/ma-voiture-tunisie/ redirige
   vers elle. BASE_SITE = dossier du site selon l'adresse ; GoatCounter garde le préfixe /ma-voiture-tunisie (compteur commun). */
var BASE_SITE = /\.github\.io$/.test(location.hostname) ? "/ma-voiture-tunisie/" : "/";
window.goatcounter = window.goatcounter || {};
window.goatcounter.path = function (p) { return BASE_SITE === "/" ? "/ma-voiture-tunisie" + p : p; };
window.VIDEO_SITE = {"base": BASE_SITE, "defaut": "fr", "nom": {"fr": "Auto Moto Tunisie", "ar": "أوتو موتو تونس"}};
/* Bouton « Partager » : partage un LIEN vers la page vidéo du site (vidéo de présentation + gros bouton « Ouvrir le site »)
   + l'adresse du site dans le texte. Menu de partage du téléphone, sinon WhatsApp. Réglages : window.VIDEO_SITE. */
(function () {
  var S = window.VIDEO_SITE, ORIGINE = S.base === "/" ? "https://voiture.clicvia.com" : "https://ah6259.github.io";
  function langue() { return document.documentElement.lang || S.defaut; }
  function M(o) { return o[langue()] || o[S.defaut] || o.fr; }
  window.pageVideo = function () {
    var l = langue(), q = l !== S.defaut ? "?lang=" + l : "";
    // une adresse par langue (21/11/2026) : le site en arabe est à ar/ (la page vidéo garde ?lang=ar)
    return { page: ORIGINE + S.base + "video/" + q, site: ORIGINE + S.base + (l === "ar" ? "ar/" : ""), titre: M(S.nom) };
  };
  window.partagerLien = function (titre, site) {
    var v = window.pageVideo(), t = titre || v.titre;
    if (site) v.site = site;
    var texte = t + "\n" + M({ fr: "Le site : ", ar: "الموقع: " }) + v.site + "\n" + M({ fr: "Regardez la vidéo :", ar: "شاهد الفيديو:" });
    function whatsapp() { window.open("https://wa.me/?text=" + encodeURIComponent(texte + " " + v.page), "_blank", "noopener"); return "whatsapp"; }
    if (navigator.share) {
      return navigator.share({ title: t, text: texte, url: v.page }).then(function () { return "lien"; }, function (e) {
        return e && e.name === "AbortError" ? "annule" : whatsapp();
      });
    }
    return Promise.resolve(whatsapp());
  };
  function traduire() {
    var l = langue();
    var el = document.querySelectorAll("[data-vfr]");
    for (var i = 0; i < el.length; i++) { var t = el[i].getAttribute("data-v" + l) || el[i].getAttribute("data-v" + S.defaut); if (t && el[i].textContent !== t) el[i].textContent = t; }
    var v = document.querySelector(".video-lecteur");
    if (v) {
      var s = v.getAttribute("data-src-" + l) || v.getAttribute("data-src-defaut") || v.getAttribute("src");
      if (!v.getAttribute("data-src-defaut")) v.setAttribute("data-src-defaut", v.getAttribute("src"));
      if (v.getAttribute("src") !== s) v.setAttribute("src", s);
      if (!v.getAttribute("data-poster-defaut")) v.setAttribute("data-poster-defaut", v.getAttribute("poster"));
      var po = v.getAttribute("data-poster-" + l) || v.getAttribute("data-poster-defaut");
      if (v.getAttribute("poster") !== po) v.setAttribute("poster", po);
    }
    var p = location.pathname.replace(/index\.html$/, "");
    if ((p === S.base || p === S.base + "a-propos/" || p === S.base + "ar/" || p === S.base + "ar/a-propos/") && document.body) {   // body absent (langue posée dans <head>) : fait au DOMContentLoaded
      var b = document.getElementById("lien-video");
      if (!b) {
        b = document.createElement("p"); b.id = "lien-video"; b.className = "lien-video"; b.appendChild(document.createElement("a"));
        var m = document.querySelector("main"); if (m) m.insertAdjacentElement("afterend", b); else document.body.appendChild(b);
      }
      b.firstChild.href = S.base + "video/" + (l !== S.defaut ? "?lang=" + l : "");
      b.firstChild.textContent = M({ fr: "Vidéo de présentation", ar: "الفيديو التقديمي" });
    }
  }
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest && e.target.closest("[data-partager-video]");
    if (!b) return;
    e.preventDefault();
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: "partage" + location.pathname.replace(S.base, "/"), title: "Partage", event: true }); } catch (x) {}
    window.partagerLien();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(traduire, 0); }); else setTimeout(traduire, 0);
  document.addEventListener("langue", function () { setTimeout(traduire, 0); });
  try { new MutationObserver(function () { setTimeout(traduire, 0); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] }); } catch (x) {}
})();
/* <<< vidéo de présentation */
// DESIGN.1 point 7 (05/12/2026) : rangée qui défile (menu du haut, catégories) -> classe « deborde-fin » tant qu'il reste à voir au bout
(function () {
  const SEL = ".menu .wrap, .vo .categories";
  function maj() {
    document.querySelectorAll(SEL).forEach((el) => {
      const reste = el.scrollWidth - el.clientWidth - Math.abs(el.scrollLeft);
      el.classList.toggle("deborde-fin", reste > 4);
    });
  }
  window.majDebordement = maj;                                    // crochet des tests
  document.addEventListener("scroll", maj, true);
  window.addEventListener("resize", maj);
  window.addEventListener("load", maj);
  document.addEventListener("DOMContentLoaded", () => { maj(); setTimeout(maj, 800); });
})();
/* 27/12/2026 : QR code de l'affiche « À vendre / À louer » scanné (adresse avec « ref=affiche ») : un nombre anonyme pour le tableau de bord */
window.addEventListener("load", function () {
  if (!/[?&]ref=affiche(&|$)/.test(location.search) || navigator.webdriver) return;
  setTimeout(function () { try { window.goatcounter.count({ path: "/ma-voiture-tunisie/bouton/affiche-qr", title: "Affiche : QR code scanné", event: true }); } catch (e) { /* rien */ } }, 1500);
});
