// Test de la page « Voitures neuves » (03/12/2026) : page légère (une ligne par modèle, § 60), versions et fiches techniques
// chargées au 1er geste depuis donnees/neuf.json ; MÊMES filtres que les annonces, SUR PLACE comme l'Immobilier (Ahmed : « pourquoi le
// filtre ouvre une nouvelle fenêtre ? ») : essentiels visibles, « + Plus de filtres » repliable, « Voir les N versions » juste à chaque
// choix, puces retirables, « Tout effacer », « Trier » ; une case n'existe que si une version l'a ; photo du modèle (champ « photo »,
// crédit « photo_credit ») sinon logo ; FR + AR.
import { JSDOM } from "jsdom"; import { readFileSync } from "fs";
const vraies = JSON.parse(readFileSync("donnees/neuf.json", "utf8"));
// données d'essai : une photo avec crédit Wikimedia sur la 1re version (le robot ajoute ces champs ; ce test ne dépend pas de lui)
const donnees = JSON.parse(JSON.stringify(vraies));
const v0 = [...donnees.versions].sort((a, b) => a.prix - b.prix)[0];
donnees.versions.forEach(v => { delete v.photo; delete v.photo_credit; });
v0.photo = "https://upload.wikimedia.org/essai.jpg"; v0.photo_credit = { auteur: "Auteur Essai", licence: "CC BY-SA 4.0", lien: "https://commons.wikimedia.org/wiki/File:Essai.jpg" };
let echecs = 0, n = 0;
const ok = (nom, c) => { n++; if (!c) { echecs++; console.log("ÉCHEC", nom); } };
const att = () => new Promise(r => setTimeout(r, 50));
const fiches = donnees.versions.map(v => v.fiche || {});
for (const lang of ["", "ar/"]) {
  const brut = readFileSync(lang + "neuf/index.html", "utf8");
  ok(`${lang} page légère (< 4000 balises)`, (brut.match(/<[a-z]/g) || []).length < 4000);
  ok(`${lang} pas de panneau plein écran (filtres sur place)`, !/role="dialog"/.test(brut) && !/id="ouvre-filtres/.test(brut));
  const dom = new JSDOM(brut.replace(/<script[^>]*src=[^>]*><\/script>/g, ""), { runScripts: "outside-only", url: "https://voiture.clicvia.com/" + lang + "neuf/" });
  const w = dom.window; w.HTMLElement.prototype.scrollIntoView = () => {};
  let appels = 0; w.fetch = () => { appels++; return Promise.resolve({ json: () => Promise.resolve(donnees) }); };
  w.eval(readFileSync("assets/neuf.js", "utf8"));
  const d = w.document, $ = s => d.querySelector(s);
  const choisir = async (id, val) => { const x = $("#" + id); if (x.type === "checkbox") x.checked = true; else x.value = val; x.dispatchEvent(new w.Event("change", { bubbles: true })); await att(); };
  const voirN = () => +(($("#voir-n").textContent.match(/\d[\d ]*/) || ["0"])[0].replace(/\s/g, ""));
  const versionsVues = () => [...d.querySelectorAll("#neuf-resultats .modele-neuf .versions li")].filter(li => !li.hidden).length;
  ok(`${lang} rien chargé avant un geste`, appels === 0 && d.querySelectorAll(".modele-neuf").length === 0 && d.querySelectorAll(".resume-mq li").length > 300);
  ok(`${lang} essentiels visibles (marque, modèle, prix) hors du repli, le reste dans « Plus de filtres »`,
    !$("#n-marque").closest("details") && !$("#n-pmax").closest("details") && $("#n-energie").closest("details#plus-filtres") && $("#voir-n").compareDocumentPosition($("#plus-filtres")) & 2);
  // une case / un choix n'existe que si au moins une version l'a
  ok(`${lang} équipements : une case seulement pour ce qu'au moins une version a`, [...d.querySelectorAll("input[data-eq]")].every(c => fiches.some(f => (f.eq || []).includes(c.dataset.eq))) && d.querySelectorAll("input[data-eq]").length > 10);
  ok(`${lang} autonomie proposée (il y a des électriques)`, !!$("#n-auto") && fiches.some(f => f.autonomie));
  $("#panneau").dispatchEvent(new w.Event("focusin", { bubbles: true })); await att();
  ok(`${lang} le 1er geste dans le bloc charge les données`, appels === 1 && d.querySelectorAll(".modele-neuf").length > 100);
  const total = voirN();
  ok(`${lang} « Voir les N versions » sans filtre = toutes les versions`, total === d.querySelectorAll(".modele-neuf .versions li").length);
  await choisir("n-energie", "el");
  const nEl = voirN();
  ok(`${lang} un choix réduit le nombre`, nEl > 0 && nEl < total);
  ok(`${lang} le nombre de « Plus de filtres » compte le choix`, $("#nf").textContent === "1" && !$("#nf").hidden);
  $("#voir-n").click(); await att();
  ok(`${lang} « Voir » montre exactement N versions`, versionsVues() === nEl && !$("#neuf-resultats").hidden && $("#neuf-accueil").hidden);
  await choisir("n-pmax", "120000"); $("#voir-n").click(); await att();
  const n2 = versionsVues();
  ok(`${lang} prix maximum : toutes les versions vues sous 120 000 DT`, n2 > 0 && n2 < nEl && [...d.querySelectorAll("#neuf-resultats .versions li")].filter(li => !li.hidden).every(li => +li.dataset.p <= 120000));
  const puces = [...d.querySelectorAll("#puces .puce[data-retire]")];
  ok(`${lang} puces des filtres actifs + « Tout effacer »`, puces.some(p => p.dataset.retire === "n-energie") && puces.some(p => p.dataset.retire === "n-pmax") && puces.some(p => p.dataset.retire === "*"));
  $('#puces [data-retire="n-pmax"]').click(); await att();
  ok(`${lang} une puce retirée enlève le filtre`, versionsVues() === nEl && $("#n-pmax").value === "" && !$('#puces [data-retire="n-pmax"]'));
  $("#neuf-tri").value = "prix-"; $("#neuf-tri").dispatchEvent(new w.Event("change")); await att();
  const prix = [...d.querySelectorAll("#neuf-resultats .modele-neuf")].map(c => Math.min(...[...c.querySelectorAll(".versions li")].filter(li => !li.hidden).map(li => +li.dataset.p)));
  ok(`${lang} tri prix décroissant`, prix.length > 2 && prix.every((p, i) => !i || prix[i - 1] >= p));
  await choisir("n-pmax", "120000"); $("#voir-n").click(); await att();
  $('#puces [data-retire="*"]').click(); await att();
  ok(`${lang} « Tout effacer » remet la page`, !$("#neuf-accueil").hidden && $("#neuf-resultats").hidden && $("#n-energie").value === "" && $("#puces").hidden);
  // marque puis modèle (liste des modèles de la marque)
  await choisir("n-marque", "kia");
  ok(`${lang} la liste « Modèle » suit la marque`, d.querySelectorAll("#n-modele option").length > 2);
  await choisir("n-modele", $("#n-modele").options[1].value); $("#voir-n").click(); await att();
  ok(`${lang} marque + modèle : une seule carte`, d.querySelectorAll("#neuf-resultats .modele-neuf").length === 1);
  $('#puces [data-retire="*"]').click(); await att();
  ok(`${lang} fiches techniques écrites`, d.querySelectorAll(".fiche-v").length > 400);
  // photos : celle du modèle d'essai (lazy, sans referrer, taille fixée, crédit), sinon le logo
  const img = d.querySelector(".ph-neuf img:not(.logo-mq)");
  ok(`${lang} photo du modèle : lazy, async, no-referrer, taille fixée`, d.querySelectorAll(".ph-neuf img:not(.logo-mq)").length === 1 && img.getAttribute("loading") === "lazy" && img.getAttribute("decoding") === "async" && img.getAttribute("referrerpolicy") === "no-referrer" && img.getAttribute("width") && img.getAttribute("height"));
  const cr = img && img.parentNode.querySelector(".credit-ph");
  ok(`${lang} crédit de la photo dans la langue de la page`, cr && /Auteur Essai, CC BY-SA 4\.0/.test(cr.textContent) && (lang ? /الصورة/.test(cr.textContent) && !/Photo :/.test(cr.textContent) : /^Photo :/.test(cr.textContent)) && cr.querySelector("a[href^='https://commons']"));
  ok(`${lang} sans photo : logo de la marque`, d.querySelectorAll(".ph-neuf.sans-photo").length > 100);
  img.dispatchEvent(new w.Event("error")); ok(`${lang} photo qui ne charge pas -> logo`, !img.isConnected && cr.parentNode.classList.contains("sans-photo"));
  ok(`${lang} une seule lecture des données`, appels === 1);
}
console.log(echecs ? `${echecs} ÉCHEC(S) sur ${n}` : `TOUT PASSE (${n} vérifications)`);
process.exit(echecs ? 1 : 0);
