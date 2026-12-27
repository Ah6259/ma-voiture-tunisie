/* Pass Ma voiture (partie payante) — chargé juste après page.js par l'accueil, entretien/ et les pages pass/.
   Repris du Pass Journée d'Outils pratiques Tunisie (même système de code d'accès, sans serveur).

   Gratuit pour toujours : tous les calculateurs, les échéances d'UNE voiture et ses rappels dans l'agenda du téléphone.
   Avec le Pass (9 DT pour 12 mois, pas de renouvellement automatique) : jusqu'à 3 voitures (famille), le carnet des
   pleins et des réparations (coût au kilomètre) et son export. Plus d'essai gratuit depuis le 20 octobre 2026 (décision d'Ahmed) :
   un essai déjà commencé sur un téléphone va jusqu'à sa fin, aucun nouveau ne démarre.

   Code d'accès : Ahmed active un client depuis l'application GitHub (dépôt PRIVÉ Ah6259/voiture-pass, bouton « pass »).
   Le robot publie ici, dans donnees/pass.json, SEULEMENT l'empreinte du code (PBKDF2-SHA-256 salée) et la date de fin.
   Le visiteur tape son code UNE fois : le navigateur calcule l'empreinte, la cherche dans pass.json, puis garde le code. */
const PASS = {
  prix: 9,                                     // DT
  mois: 12,                                    // durée du Pass, à partir de l'activation du code
  essaiJours: 30,                              // durée des anciens essais (aucun nouveau depuis le 20 octobre 2026)
  voituresGratuites: 1,
  voituresMax: 3,                              // 3 au plus (27 décembre 2026, Ahmed : « une famille n'a pas 5 voitures »)
  donnees: "donnees/pass.json",
  cle: "mv-pass-v1",                           // code gardé sur l'appareil
  cleEssai: "mv-essai-v1",                     // { debut } d'un essai commencé avant le 20 octobre 2026
  alphabet: "ABCDEFGHJKLMNPQRSTUVWXYZ23456789",  // sans O/0 ni I/1 (faciles à confondre)
  longueur: 8,
  whatsapp: "21624321390",
  robotRappels: "AlerteAutoMotoTunisieBot"      // rappels Telegram du Pass (27 décembre 2026) ; vide = bloc caché
};
const isoP = s => "⁦" + s + "⁩";      // nombre isolé dans un texte arabe

/* ---- dates ---- */
function aujourdhui(d) {
  d = d || new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
// heure de fin lisible, à l'heure du téléphone : « 07/10/2026 à 14h32 »
function finLisible(isoFin, ar) {
  const d = new Date(isoFin);
  if (isNaN(d)) return "";
  const j = String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + d.getFullYear();
  const h = String(d.getHours()).padStart(2, "0") + "h" + String(d.getMinutes()).padStart(2, "0");
  return ar ? isoP(j) + " على الساعة " + isoP(h) : j + " à " + h;
}

/* ---- code gardé sur l'appareil ---- */
function normaliserCode(s) { return String(s || "").toUpperCase().replace(/[\s\-_.]/g, ""); }
function formeCodeOk(c) { return c.length === PASS.longueur && [...c].every(x => PASS.alphabet.includes(x)); }
function lirePass() {
  try {
    const p = JSON.parse(localStorage.getItem(PASS.cle) || "null");
    if (p && typeof p.code === "string" && !isNaN(Date.parse(p.fin))) return p;
  } catch (e) {}
  return null;
}
function ecrirePass(p) {
  try { if (p) localStorage.setItem(PASS.cle, JSON.stringify(p)); else localStorage.removeItem(PASS.cle); } catch (e) {}
}
// § 87.2 (14 décembre 2026, oui d'Ahmed) : Pass ouvert « en confiance » pendant 24 h dès « J'ai payé » (mémoire « pass-provisoire » écrite par
// le module commun pass-commun.js : { site, code, debut, fin } en millisecondes). Fermé tout seul à la fin, jamais plus de 24 h ; le code gardé
// n'est jamais touché : quand Ahmed confirme le paiement, le vrai code (12 mois) prend le relais.
function passProvisoire() {
  try {
    const p = JSON.parse(localStorage.getItem("pass-provisoire") || "null"), r = p && p.site === "voiture" ? p.fin - Date.now() : 0;
    return r > 0 && r <= 864e5 + 6e4 ? p : null;
  } catch (e) { return null; }
}
function codeActif() { const p = lirePass(); return !!p && Date.parse(p.fin) > Date.now(); }
function passActif() { return codeActif() || !!passProvisoire(); }
function finPass() { const p = lirePass(), v = passProvisoire(); return codeActif() ? p.fin : v ? new Date(v.fin).toISOString() : (p ? p.fin : ""); }

/* ---- anciens essais de 30 jours (sans code) : plus aucun nouveau depuis le 20 octobre 2026, un essai commencé va jusqu'à sa fin ---- */
function debutEssai() {
  try { const e = JSON.parse(localStorage.getItem(PASS.cleEssai) || "null"); return e && +e.debut > 0 ? +e.debut : 0; } catch (x) { return 0; }
}
function essaiActif() { const d = debutEssai(); return d > 0 && Date.now() - d < PASS.essaiJours * 86400000 && Date.now() >= d; }
function essaiFini() { return debutEssai() > 0 && !essaiActif(); }
function finEssai() { const d = debutEssai(); return d ? new Date(d + PASS.essaiJours * 86400000).toISOString() : ""; }
// plus aucun nouvel essai (décision d'Ahmed du 20 octobre 2026) : seul un essai déjà commencé compte, jusqu'à sa fin
function demarrerEssai() { return essaiActif(); }
// accès aux fonctions du Pass : Pass actif, ou ancien essai encore en cours
function accesPass() { return passActif() || essaiActif(); }
function racineSite() { return document.documentElement.dataset.racine || ""; }   // fichiers (données du Pass)
// pages : dossier de la langue (ar/… sur une page arabe, une adresse par langue depuis le 21/11/2026)
function racinePagesPass() { return window.racinePages ? window.racinePages() : racineSite(); }
const ICONE_TICKET = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4z"/><path d="M14 7v12"/></svg>';
function htmlBoutonPass(id, clic) {
  return `<a class="btn-pass-grand" id="${id}" href="${racinePagesPass()}pass/"${clic ? ` data-clic="${clic}"` : ""}>${ICONE_TICKET}<span>${T("Pass Ma voiture : 9 DT par an", "باقة سيارتك: " + isoP("9") + " د في السنة")}<small>${T("Rappels Telegram et carnet des dépenses", "تذكيرات تيليغرام ودفتر المصاريف")}</small></span></a>`;
}
// encart affiché à la place d'une fonction du Pass (sans Pass)
function htmlEncartPass(quoi, clic) {   // clic : nom du clic compté (page.js, 25/11/2026)
  // titre juste selon l'état (octobre 2026) : un Pass payé terminé n'est pas un « essai terminé »
  const titre = lirePass() ? T("Votre Pass Ma voiture est terminé", "انتهت باقة سيارتك")
    : T("Fonction du Pass Ma voiture", "ميزة من باقة سيارتك");
  return `<div class="pass-bloque"><h2>${titre}</h2>
    <p>${quoi}</p>${htmlBoutonPass("encart-pass", clic)}
    <p class="demain">${T("Votre première voiture, ses échéances et ses rappels restent gratuits pour toujours.", "سيارتك الأولى ومواعيدها وتذكيراتها تبقى مجانية دائمًا.")}</p>
    <p class="pass-liens"><a href="${racinePagesPass()}pass/#code-acces">${T("J'ai déjà un code", "لدي رمز")}</a></p></div>`;
}

/* ---- vérification d'un code ---- */
async function empreinteCode(code, sel, tours) {
  const enc = new TextEncoder();
  const cle = await crypto.subtle.importKey("raw", enc.encode(code), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(sel), iterations: tours }, cle, 256);
  return Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, "0")).join("");
}
async function chargerListePass() {
  const r = await fetch(racineSite() + PASS.donnees, { cache: "no-store" });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const d = await r.json();
  if (!d || typeof d.sel !== "string" || !Array.isArray(d.codes) || !(d.tours > 0)) throw new Error("liste illisible");
  return d;
}
// résultat : { etat: "ok" | "expire" | "inconnu" | "forme" | "reseau" | "impossible", fin, code }
async function verifierCode(saisie) {
  const code = normaliserCode(saisie);
  if (!formeCodeOk(code)) return { etat: "forme", code };
  if (!(window.crypto && window.crypto.subtle) || typeof fetch !== "function") return { etat: "impossible", code };
  let liste, h;
  try { liste = await chargerListePass(); } catch (e) { return { etat: "reseau", code }; }
  try { h = await empreinteCode(code, liste.sel, liste.tours); } catch (e) { return { etat: "impossible", code }; }
  const trouve = liste.codes.find(c => c && c.h === h);
  if (!trouve) return { etat: "inconnu", code };
  if (!(Date.parse(trouve.fin) > Date.now())) return { etat: "expire", fin: trouve.fin, code };
  return { etat: "ok", fin: trouve.fin, code, h };
}

/* ---- COMPTEUR.TOUS (15 décembre 2026, § 77, oui d'Ahmed) : appareils comptés par code, code bloqué 7 jours si trop d'appareils ----
   Le module commun (assets/pass-commun.js : PassCommun.compteur) demande au compteur GRATUIT https://pass-compteur.clicvia.com si CET
   appareil a sa place (limite par formule : outils communs/pass-compteur/worker.js). Envoyé : les 32 premiers caractères de l'empreinte
   du code (déjà publique dans donnees/pass.json), un numéro d'appareil tiré au hasard, la formule ; jamais le code, ni nom, ni téléphone.
   Pages sans le module : il est chargé à la demande, seulement quand un code est vérifié. Compteur muet ou en panne = Pass ouvert
   quand même (jamais punir un vrai client). Vérifié à l'activation d'un code (tapé ou essayé au retour : refusé = pas ouvert) et à
   chaque revérification (refusé / bloqué = code effacé de cet appareil, sans attendre la réponse pour le reste de la page).
   Le Pass de 24 h (§ 87.2) est compté par le module (réglage « compteur » de pass-reglages.js). */
const PASS_COMPTEUR = { site: "voiture", formule: "Pass Ma voiture", chargement: 1500 };
function chargerModulePass() {
  if (window.PassCommun) return Promise.resolve();
  return new Promise(ok => {
    try {
      const moi = document.querySelector('script[src*="assets/pass.js"]'), s = document.createElement("script");
      s.src = moi ? moi.getAttribute("src").replace("assets/pass.js", "assets/pass-commun.js") : (document.documentElement.dataset.racine || "") + "assets/pass-commun.js";
      s.onload = s.onerror = () => ok();
      document.head.appendChild(s);
      setTimeout(ok, PASS_COMPTEUR.chargement);
    } catch (e) { ok(); }
  });
}
// -> { etat: "ok" | "refuse" | "bloque" | "panne", limite, jusqua }
async function appareilAdmis(h) {
  try {
    await chargerModulePass();
    return window.PassCommun && window.PassCommun.compteur ? await window.PassCommun.compteur(PASS_COMPTEUR.site, h, PASS_COMPTEUR.formule) : { etat: "panne" };
  } catch (e) { return { etat: "panne" }; }
}
// résultat « ok » de verifierCode -> le même, ou { etat: "refuse" | "bloque", limite, jusqua, fin, code } (appareil en trop)
async function admettreAppareil(r) {
  if (r.etat !== "ok") return r;
  const c = await appareilAdmis(r.h);
  return c.etat === "refuse" || c.etat === "bloque" ? { etat: c.etat, limite: c.limite, jusqua: c.jusqua, fin: r.fin, code: r.code } : r;
}
// revérification : code refusé ou bloqué sur cet appareil = effacé (réponse attendue à part)
function controlerAppareil(code, h) {
  appareilAdmis(h).then(c => {
    const p = lirePass();
    if ((c.etat === "refuse" || c.etat === "bloque") && p && p.code === code) { ecrirePass(null); annoncerPass(); }
  });
}
// empreinte d'un code (Pass de 24 h : demandée par le module, réglage « compteur ») ; message du refus dans la langue voulue
async function empreinteDuCode(code) { const l = await chargerListePass(); return empreinteCode(normaliserCode(code), l.sel, l.tours); }
function messageAppareil(r, l) { return window.PassCommun && window.PassCommun.messageCompteur ? window.PassCommun.messageCompteur(r, l) : ""; }
function annoncerPass() { document.dispatchEvent(new Event("pass")); }
async function activerCode(saisie) {
  const r = await admettreAppareil(await verifierCode(saisie));
  if (r.etat === "ok") { ecrirePass({ code: r.code, fin: r.fin, verifie: Date.now() }); annoncerPass(); }
  return r;
}
// Code déjà gardé : revérifié au plus une fois par heure (ou s'il semble expiré : il a peut-être été prolongé)
async function reverifierPass() {
  const p = lirePass();
  if (!p) return;
  if (Date.now() - (+p.verifie || 0) < 3600000 && Date.parse(p.fin) > Date.now()) return;
  const avant = passActif();
  const r = await verifierCode(p.code);
  if (r.etat === "ok") { ecrirePass({ code: p.code, fin: r.fin, verifie: Date.now() }); controlerAppareil(p.code, r.h); }
  else if (r.etat === "inconnu" || r.etat === "expire" || r.etat === "forme") ecrirePass(null);   // arrêté, expiré : nettoyé
  // "reseau" / "impossible" : on garde le code jusqu'à son heure de fin connue
  if (avant !== passActif() || r.etat === "ok" && r.fin !== p.fin) annoncerPass();
}

/* ---- page pass/ : formulaire de demande et commande du Pass ----
   Depuis le 25/11/2026 (PASS.1, règle commune § 70.8) : le parcours d'achat (vérifications, code de commande créé au formulaire,
   Formspree, e-mail automatique, page « Dernière étape », mémoire « pass-commande », code essayé tout seul au retour, « Nouvelle
   commande ») est fait par le MODULE COMMUN assets/pass-commun.js (copie exacte de projets-ahmed, ne pas la modifier ici) avec le
   réglage de ce site assets/pass-reglages.js. Ici reste seulement ce qui sert aussi à la case « J'ai un code ». */
// la commande en attente est terminée : formulaire de nouveau visible, boutons WhatsApp remis à leur message de départ
function cacherCommande() {
  const form = document.getElementById("pass-form"), apres = document.getElementById("apres-pass"), haut = document.getElementById("commande-attente");
  if (form) form.hidden = false;
  if (apres) apres.hidden = true;
  if (haut) haut.hidden = true;
  // boutons WhatsApp revenus au message COMMUN sans commande (module commun, 30 novembre 2026)
  if (window.PassCommun && window.PassCommun.lienWaSansCommande)
    document.querySelectorAll("a.btn-wa[data-preuve]").forEach(a => a.setAttribute("href", window.PassCommun.lienWaSansCommande()));
}
// commande gardée par le module commun (« pass-commande ») : son code, ou "" (rien de personnel n'y est gardé)
function codeCommande() { const c = window.PASS_COMMANDE && window.PASS_COMMANDE.relire(); return c ? c.code : ""; }
function brancherCodeAcces() {
  const form = document.getElementById("code-form");
  if (!form || form.dataset.branche) return;
  form.dataset.branche = "1";
  const statut = document.getElementById("code-status"), bouton = form.querySelector("button[type=submit]");
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (bouton.disabled) return;
    const champ = form.querySelector("input[name=code]");
    bouton.disabled = true;
    statut.className = ""; statut.textContent = T("Vérification…", "جارٍ التثبت…");
    const r = await activerCode(champ.value);
    bouton.disabled = false;
    const M = {
      ok: ["Code accepté : votre Pass Ma voiture est actif sur ce téléphone jusqu'au " + finLisible(r.fin) + ".",
           "تم قبول الرمز: باقة سيارتك مفعّلة على هذا الهاتف إلى غاية " + finLisible(r.fin, true) + "."],
      forme: ["Le code a 8 caractères (lettres et chiffres), par exemple ABCD-EF23.", "الرمز يتكون من " + isoP("8") + " حروف وأرقام، مثال " + isoP("ABCD-EF23") + "."],
      inconnu: ["Code non reconnu. Vérifiez-le ; si vous venez de le recevoir, réessayez dans 10 minutes.", "رمز غير معروف. تثبّت منه؛ إن وصلك للتو، أعد المحاولة بعد " + isoP("10") + " دقائق."],
      expire: ["Ce code a expiré le " + finLisible(r.fin) + ". Pour continuer, demandez un nouveau Pass ci-dessous.", "انتهت صلاحية هذا الرمز في " + finLisible(r.fin, true) + ". للمواصلة، اطلب باقة جديدة أسفله."],
      reseau: ["Pas de connexion : vérifiez Internet et réessayez.", "لا يوجد اتصال: تحقّق من الإنترنت وأعد المحاولة."],
      impossible: ["Votre navigateur ne peut pas vérifier le code : mettez-le à jour ou essayez Chrome.", "متصفحك لا يستطيع التثبت من الرمز: حدّثه أو جرّب ⁨Chrome⁩."],
      // COMPTEUR.TOUS : appareil en trop / code bloqué (texte commun du module)
      refuse: [messageAppareil(r, "fr"), messageAppareil(r, "ar")],
      bloque: [messageAppareil(r, "fr"), messageAppareil(r, "ar")]
    }[r.etat];
    statut.className = r.etat === "ok" ? "ok" : "err";
    statut.textContent = T(M[0], M[1]);
    if (r.etat === "ok") {
      champ.value = "";
      if (codeCommande() && codeCommande() === r.code) {                       // la commande en attente est activée
        try { localStorage.removeItem("pass-commande"); } catch (x) {}
        cacherCommande();
      }
    }
  });
}
// carte « Votre Pass Journée est actif » en haut de la page pass/
function majEtatPass() {
  const e = document.getElementById("pass-etat");
  if (e) {
    e.hidden = !passActif();
    if (passActif()) e.innerHTML = `<b>${T("Votre Pass Ma voiture est actif", "باقة سيارتك مفعّلة")}</b> ${T("sur ce téléphone jusqu'au " + finLisible(finPass()) + " : jusqu'à 3 voitures et le carnet.",
      "على هذا الهاتف إلى غاية " + finLisible(finPass(), true) + ": إلى غاية " + isoP("3") + " سيارات والدفتر.")}`;
  }
  document.querySelectorAll(".entete-pass").forEach(a => a.classList.toggle("actif", passActif()));
}
/* ---- rappel de fin du Pass (demande d'Ahmed, octobre 2026) ----
   Pas de Telegram ni d'e-mail : la page elle-même remercie le client et lui rappelle la fin.
   - Pass payé (code) valide qui finit dans 7 jours ou moins (Pass de 12 mois : la règle des 7 jours) -> petit bandeau,
     au plus une fois par jour. Un ancien essai (sans code) n'est pas concerné.
   - Pass terminé (au plus 30 jours après la fin) -> message « Votre Pass Ma voiture est terminé — merci ! », une seule fois.
   Mémoire sur l'appareil : PASS.cleRappel = { fin, vu (jour du dernier bandeau), finVu (message de fin montré) }. */
PASS.cleRappel = "mv-pass-rappel-v1";
function lireRappel() { try { const r = JSON.parse(localStorage.getItem(PASS.cleRappel) || "null"); return r && typeof r === "object" ? r : {}; } catch (e) { return {}; } }
function ecrireRappel(r) { try { localStorage.setItem(PASS.cleRappel, JSON.stringify(r)); } catch (e) {} }
// note l'heure de fin AVANT la revérification (qui efface un code expiré) : le message de fin reste possible
function noterFinPass() {
  const p = lirePass(), r = lireRappel();
  if (p && p.fin !== r.fin) ecrireRappel({ fin: p.fin, vu: r.vu || "", finVu: false });
}
// { type: "proche" | "fini", fin } ou null
function etatRappel() {
  const r = lireRappel(), maintenant = Date.now();
  if (passProvisoire() && !codeActif()) return null;   // § 87.2 : Pass ouvert 24 h en attendant le paiement : pas de rappel de fin
  if (passActif()) {
    const fin = lirePass().fin, proche = Date.parse(fin) - maintenant <= 7 * 864e5;   // Pass de 12 mois : 7 jours avant
    return proche && r.vu !== aujourdhui() ? { type: "proche", fin } : null;
  }
  const t = Date.parse(r.fin);
  if (t > 0 && t <= maintenant && !r.finVu && maintenant - t <= 30 * 864e5) return { type: "fini", fin: r.fin };
  return null;
}
let rappelMontre = null;
function dessinerRappel() {
  const ancien = document.getElementById("rappel-zone");
  if (ancien) ancien.remove();
  const e = rappelMontre, main = document.querySelector("main");
  if (!e || !main) return;
  const racine = racinePagesPass();
  const b = document.createElement("aside");
  b.className = "rappel-pass" + (e.type === "fini" ? " fini" : "");
  b.id = "rappel-pass";
  b.setAttribute("role", "status");
  b.innerHTML = '<button type="button" class="rappel-fermer" aria-label="' + T("Fermer", "إغلاق") + '">×</button>' +
    (e.type === "proche"
      ? "<p><b>" + T("Merci pour votre inscription !", "شكرًا على اشتراكك!") + "</b> " +
        T("Votre Pass Ma voiture se termine le " + finLisible(e.fin) + ".", "تنتهي باقة سيارتك في " + finLisible(e.fin, true) + ".") + "</p>"
      : "<p><b>" + T("Votre Pass Ma voiture est terminé — merci !", "انتهت باقة سيارتك — شكرًا لك!") + "</b> " +
        T("Il a pris fin le " + finLisible(e.fin) + ".", "انتهت في " + finLisible(e.fin, true) + ".") + "</p>") +
    '<p class="rappel-actions"><a class="btn-pro rappel-renouveler" href="' + racine + 'pass/#offre" data-clic="pass-rappel">' + T("Renouveler mon Pass", "جدّد باقتي") + "</a>" +
    '<a class="rappel-avis" href="' + racine + 'echeances/#avis">' + T("Donner mon avis", "أعطِ رأيك") + "</a></p>";
  // tout en haut, sous l'en-tête (avant le grand bandeau de la page) : vu sans faire défiler
  const zone = document.createElement("div");
  zone.className = "wrap rappel-zone";
  zone.id = "rappel-zone";
  zone.appendChild(b);
  b.querySelector(".rappel-fermer").addEventListener("click", () => { rappelMontre = null; zone.remove(); });
  const avant = document.querySelector("body > .hero") || main;
  avant.parentNode.insertBefore(zone, avant);
}
function afficherRappel() {
  const e = etatRappel();
  if (!e) return;
  const r = lireRappel();
  if (e.type === "proche") r.vu = aujourdhui(); else r.finVu = true;
  ecrireRappel(r);
  rappelMontre = e;
  dessinerRappel();
}
document.addEventListener("langue", () => { if (rappelMontre) dessinerRappel(); });

document.addEventListener("pass", () => { majEtatPass(); document.dispatchEvent(new Event("recalcul")); });
document.addEventListener("langue", majEtatPass);
document.addEventListener("DOMContentLoaded", () => {
  brancherCodeAcces();
  majEtatPass();
  noterFinPass();
  reverifierPass().catch(() => {}).then(() => { noterFinPass(); afficherRappel(); });
});
