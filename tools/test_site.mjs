// Tests de Auto Moto Tunisie (ex « Ma voiture Tunisie ») (faux navigateur jsdom) — à lancer après chaque modification :  node tools/test_site.mjs
// Accepte un dossier en argument pour tester une copie sabotée. Date du test FIXÉE (jamais la date du jour : règle commune).
// jsdom : npm install --no-save --no-package-lock jsdom (sur le PC, repris au besoin du dossier de Documents Tunisie).
import { readFileSync, existsSync, readdirSync, statSync } from "fs";
import { execSync } from "child_process";
import { createRequire } from "module";
import { fileURLToPath } from "url";
import { dirname, join, resolve } from "path";

const require = createRequire(import.meta.url);
let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require("jsdom")); }
catch (e) { ({ JSDOM, VirtualConsole } = createRequire(resolve(dirname(fileURLToPath(import.meta.url)), "../../../documents Tunisie/site/package.json"))("jsdom")); }

const root = process.argv[2] ? resolve(process.argv[2]) : join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = f => readFileSync(join(root, f), "utf8");
// pages bilingues (sources) : tools/sources/index.html (accueil) et tools/modele-video.html (À propos, fabriquée par construire.py)
// 03/12/2026 : « Mes échéances » (ancien accueil) est à echeances/ ; l'accueil est la page des annonces
const ACC = "echeances/index.html";
const lireSource = f => f === ACC && existsSync(join(root, "tools/sources/echeances.html")) ? lire("tools/sources/echeances.html")
  : f === "a-propos/index.html" && existsSync(join(root, "tools/modele-video.html")) ? lire("tools/modele-video.html") : lire(f);
let erreurs = 0, total = 0;
const check = (desc, ok) => { total++; if (ok) console.log("OK   " + desc); else { erreurs++; console.log("FAIL " + desc); } };
{ // 15/12/2026 (Ahmed : photos vides) : Tayara renvoie ses photos vers cdn.tayara.tn ; la CSP doit l'autoriser, sinon vignettes vides
  for (const f of ["index.html", "achat-vente/index.html", "marche/index.html", "ar/index.html"]) {
    const csp = (lire(f).match(/img-src[^;"]*/) || [""])[0];
    check(`${f} : la CSP autorise les photos de Tayara (www + cdn.tayara.tn)`, csp.includes("https://www.tayara.tn") && csp.includes("https://cdn.tayara.tn"));
  }
}
{ // 30/11/2026 (Ahmed : « tous les sites ont la même chose ») : textes communs du parcours d'achat = ceux du module (bloc PARCOURS de
  // assets/pass-commun.js), écrits dans des éléments data-pc ; aucun message WhatsApp ni texte commun écrit à la main (pages et scripts)
  const { verifierSite } = await import((await import("node:url")).pathToFileURL(join(root, "tools/pass_commun_textes.mjs")).href);
  const pb = verifierSite(root);
  check("textes communs du parcours d'achat = module commun (data-pc), aucun écrit à la main" + (pb.length ? " : " + pb.slice(0, 3).join(" | ") : ""), !pb.length); }
{ // 06/12/2026 (étude « Pass sans achat », « plus de confiance ») : formulaire d'achat JUSTE sous le prix (offre), avant « Comment ça marche ? »,
  // § 87 (14/12/2026) : « J'ai un code » APRÈS le formulaire ; vendeur nommé (Clicvia, clicvia.com) dans l'étape de paiement ; FR et AR
  for (const f of ["pass/index.html", "ar/pass/index.html"]) {
    const h = lire(f), iForm = h.indexOf('id="pass-form"'), iOffre = h.search(/<section class="offre-pro" id="offre"/);
    check(`${f} : formulaire d'achat juste sous l'offre (avant « Comment ça marche ? »), « J'ai un code » après le formulaire (§ 87)`,
      iOffre > 0 && iForm > iOffre && h.indexOf('id="code-acces"') > iForm && h.indexOf('class="etapes"') > iForm
      && !/<section\b/.test(h.slice(h.indexOf("</section>", iOffre), h.lastIndexOf("<section", iForm))));
    check(`${f} : « Comment ça marche ? » compact (§ 66) : replié au départ, titre + nombre d'étapes, détails dedans`,
      /<section class="carte comment-pass" id="comment-pass">\s*<details class="comment-pli"><summary><h2>[\s\S]{0,120}?(?:Comment ça marche|كيف يعمل)[\s\S]{0,80}?<\/h2><span class="comment-n">[\s\S]{0,80}?(?:étapes|خطوات)[\s\S]{0,40}?<\/summary>[\s\S]*?class="etapes"[\s\S]*?<\/details>\s*<\/section>/.test(h));
    check(`${f} : vendeur nommé (Clicvia, clicvia.com) dans l'étape de paiement`, /<p class="paie-vendeur"><span[^>]*data-pc="paieVendeur">[^<]*Clicvia[^<]*clicvia\.com/.test(h));
  }
}

const BASE = "https://voiture.clicvia.com/";
const AUJ = "2026-10-09T10:00:00";                       // date fixe des tests

// toutes les pages HTML
const PAGES = [];
(function parcourir(d) {
  for (const n of readdirSync(join(root, d))) {
    const p = d ? d + "/" + n : n;
    if (["node_modules", ".git", "tools", "preuves conditions d'utilisation"].includes(n)) continue;
    if (["annonces", "ar/annonces"].includes(p)) continue;      // ancienne adresse (01/01/2027) : petite page qui mène à l'accueil, vérifiée à part
    if (statSync(join(root, p)).isDirectory()) parcourir(p); else if (n === "index.html") PAGES.push(p);
  }
})("");

// charge une page comme un navigateur (scripts dans l'ordre), avec une horloge fixe et une mémoire de départ
// UNE ADRESSE PAR LANGUE (21/11/2026) : lang "ar" = la page arabe ar/<chemin> (fabriquée par tools/construire.py) ; video/ garde ?lang=ar
async function page(chemin = ACC, { quand = AUJ, stockage = {}, lang, referrer, avant, recherche } = {}) {
  if (lang === "ar" && !chemin.startsWith("ar/") && existsSync(join(root, "ar", chemin))) { chemin = "ar/" + chemin; lang = ""; }
  if (lang === "fr" && chemin.startsWith("ar/")) { chemin = chemin.slice(3); lang = ""; }
  const dossier = dirname(chemin);
  let html = lire(chemin).replace(/<script[^>]*gc\.zgo\.at[^>]*><\/script>/, "")
    .replace(/<script( defer)? src="((?:\.\.\/)*assets\/[^"?]+)(\?[^"]*)?"><\/script>/g, (_, d, f) => `<script>${lire(join(dossier, f).replace(/\\/g, "/"))}</script>`);
  const vc = new VirtualConsole(), js = [];
  vc.on("jsdomError", e => { if (!/Not implemented/.test(e.message)) js.push(e.message); });
  const url = BASE + (chemin === "index.html" ? "" : chemin.replace(/index\.html$/, "")) + (recherche || (lang ? "?lang=" + lang : ""));
  const dom = new JSDOM(html, { url, referrer, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      const Vrai = w.Date, fixe = new Vrai(quand).getTime();
      class D extends Vrai { constructor(...a) { if (a.length) super(...a); else super(fixe); } static now() { return fixe; } }
      w.Date = D;
      for (const [k, v] of Object.entries(stockage)) w.localStorage.setItem(k, v);
      w.__fichiers = []; w.URL.createObjectURL = () => "blob:x"; w.URL.revokeObjectURL = () => {};
      w.Blob = class { constructor(parts, o) { this.texte = parts.join(""); this.type = (o || {}).type; } };
      w.HTMLAnchorElement.prototype.click = function () {};
      w.scrollTo = () => {}; w.open = () => null;
      w.fetch = async (u) => { const f = String(u).replace(BASE, "").replace(/^(\.\.\/)+/, ""); return existsSync(join(root, f)) ? { ok: true, json: async () => JSON.parse(lire(f)) } : { ok: false, status: 404 }; };
      if (avant) avant(w);
    } });
  await new Promise(r => setTimeout(r, 60));
  return { w: dom.window, d: dom.window.document, js };
}
const clic = (d, sel) => { const e = d.querySelector(sel); if (!e) throw new Error("introuvable : " + sel); e.click(); return e; };
const saisir = (w, el, v) => { el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };

// ---- 1. toutes les pages : sécurité, en-tête, liens
check(`pages trouvées (${PAGES.length}) : accueil + vignette, visite technique, carburant, achat-vente, entretien, pass, conditions, à propos`,
  ["index.html", ACC, "vignette/index.html", "visite-technique/index.html", "carburant/index.html", "achat-vente/index.html", "entretien/index.html", "pass/index.html", "pass/conditions/index.html", "a-propos/index.html"].every(p => PAGES.includes(p)));
const versions = new Set();
const problemes = [];
for (const p of PAGES) {
  const h = lire(p);
  if (!/http-equiv="Content-Security-Policy"/.test(h) || !/noai, noimageai/.test(h) || !/strict-origin-when-cross-origin/.test(h) || !/translate="no"/.test(h) || !/name="google" content="notranslate"/.test(h)) problemes.push(p + " sécurité");
  if (/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>/.test(h) || /\son[a-z]+=/i.test(h)) problemes.push(p + " script en ligne");
  if (!/formspree\.io/.test(h)) problemes.push(p + " CSP formspree");
  if (!/apple-mobile-web-app-capable/.test(h) || !/rel="manifest"/.test(h)) problemes.push(p + " iPhone");
  [...h.matchAll(/\?v=(\w+)/g)].forEach(m => versions.add(m[1]));
  // liens internes existants
  for (const m of h.matchAll(/href="((?:\.\.\/)*[a-z-]+\/(?:[a-z-]+\/)?)(#[a-z-]+)?"/g)) {
    const cible = join(dirname(p), m[1], "index.html");
    if (!existsSync(join(root, cible)) && !/video\/$/.test(m[1])) problemes.push(p + " lien mort " + m[1]);
  }
}
check(`toutes les pages : CSP, noai, pas de traduction auto, aucun script en ligne, iPhone ${problemes.join(" | ")}`, !problemes.length);
check(`une seule version ?v= pour tout le site (${[...versions].join(", ")})`, versions.size === 1);
check("installation : manifeste (id unique), icônes, service worker, image d'aperçu < 250 Ko", (() => { const m = JSON.parse(lire("manifest.webmanifest"));
  return m.id === "/" && ["assets/icons/icon-192.png", "assets/icons/icon-512.png", "assets/icons/icon-maskable-512.png", "assets/apple-touch-icon.png", "sw.js", "favicon.ico", "assets/og-image-v4.jpg"].every(f => existsSync(join(root, f)))
    && statSync(join(root, "assets/og-image-v4.jpg")).size < 250 * 1024; })());
check("robots.txt : robots d'IA refusés + sitemap ; sitemap avec toutes les pages publiques", /GPTBot/.test(lire("robots.txt")) && /Sitemap: https:\/\/voiture\.clicvia\.com\/sitemap\.xml/.test(lire("robots.txt"))
  && ["", "vignette/", "visite-technique/", "carburant/", "achat-vente/", "entretien/", "a-propos/"].every(p => lire("sitemap.xml").includes(`<loc>${BASE}${p}</loc>`)));
check("LICENSE « tous droits réservés », .gitattributes eol=lf", /Tous droits réservés/.test(lire("LICENSE")) && /eol=lf/.test(lire(".gitattributes")));
{
  // 02/12/2026 (annonces, VO.2) : le LIEN d'une annonce et l'adresse de sa photo pointent vers le site d'origine (« voir l'annonce ») ;
  // seul le TEXTE visible ne doit jamais nommer un autre site -> valeurs href / src en https retirées avant de chercher
  const publics = PAGES.map(lire).map(t => t.replace(/\b(href|src)="https?:[^"]*"/g, "").replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/g, "")).join("\n") + ["assets/page.js", "assets/regles.js", "README.md", "CLAUDE.md"].filter(f => existsSync(join(root, f))).map(lire).join("\n");
  const noms = ["sayarti", "sayyara", "automobile.tn", "vehicle.tn", "khadamet", "tayara", "سيارتي تونس"].filter(n => publics.toLowerCase().includes(n.toLowerCase()));
  check(`aucun nom de site concurrent ni le nom arabe déjà pris (« سيارتي تونس ») ${noms.join(", ")}`, !noms.length);
}

// ---- SEO (plan d'Ahmed, 08/11/2026) : titre de 10 à 70 caractères et description de 40 à 170, uniques
{
  const titres = new Map(), mal = [];
  for (const p of PAGES) {
    const h = lire(p), t = (h.match(/<title>([^<]*)<\/title>/) || [])[1] || "", d = (h.match(/name="description" content="([^"]*)"/) || [])[1] || "";
    if (t.length < 10 || t.length > 70) mal.push(`${p} titre ${t.length}`);
    if (d.length < 40 || d.length > 170) mal.push(`${p} description ${d.length}`);
    if (titres.has(t)) mal.push(`${p} même titre que ${titres.get(t)}`); titres.set(t, p);
  }
  check(`SEO : titre de 10 à 70 caractères et description de 40 à 170 sur chaque page, titres uniques ${mal.join(" | ")}`, mal.length === 0);
}

// ---- 2. règles : montants et dates de référence (vérifiés à la main dans l'étude du 09/10/2026)
{
  const { w } = await page("vignette/index.html");
  const R = w.eval("REGLES"), M = v => R.vignette.montant(v);
  check("vignette : 6 CV essence 130 ; 4 CV diesel 215 ; 9 CV diesel 405 ; 16 CV GPL 2 500 ; 8 CV hybride 180 ; 4 CV électrique 32,5 ; 12 CV essence 1 050",
    M({ cv: 6, energie: "essence" }) === 130 && M({ cv: 4, energie: "diesel" }) === 215 && M({ cv: 9, energie: "diesel" }) === 405 && M({ cv: 16, energie: "gpl" }) === 2500
    && M({ cv: 8, energie: "hybride" }) === 180 && M({ cv: 4, energie: "electrique" }) === 32.5 && M({ cv: 12, energie: "essence" }) === 1050 && M({ cv: 30, energie: "diesel" }) === 2325);
  const d = (g, s) => { const x = R.vignette.prochaine({ groupe: g }, new w.Date(s)); return x && w.ecrireDate(x.date); };
  check("date limite : pair le 05/03/2027 (vu le 09/10/2026) ; pair le 05/03/2026 (vu le 10/01/2026)", d("pair", "2026-10-09T12:00:00") === "2027-03-05" && d("pair", "2026-01-10T12:00:00") === "2026-03-05");
  check("date limite : impair 2026 = dimanche 5 avril → lundi 06/04/2026 (jour ouvrable suivant) ; impair 2027 = lundi 05/04/2027", d("impair", "2026-01-10T12:00:00") === "2026-04-06" && d("impair", "2026-10-09T12:00:00") === "2027-04-05");
  check("date limite : sociétés 5 février, location 5 mai ; le jour même compte encore", d("societe", "2026-10-09T12:00:00") === "2027-02-05" && d("location", "2026-10-09T12:00:00") === "2027-05-05" && d("pair", "2026-03-05T12:00:00") === "2026-03-05");
  check("mutation : 7 CV de 8 ans = 275 ; 5 CV de 2 ans = 145 ; 12 CV de 12 ans = 450 ; 6 CV de 4 ans = 210", R.mutation.frais(7, 8).total === 275 && R.mutation.frais(5, 2).total === 145
    && R.mutation.frais(12, 12).total === 450 && R.mutation.frais(6, 4).total === 210);
  check("visite technique 36,500 DT ; carburants : sans plomb 2,525, gasoil sans soufre 2,205, gasoil 1,985", R.visite.tarif === 36.5
    && R.carburants.prix.find(p => p.id === "sp").prix === 2.525 && R.carburants.prix.find(p => p.id === "g50").prix === 2.205 && R.carburants.prix.find(p => p.id === "go").prix === 1.985);
  check("puissance fiscale estimée : 110 kW ≈ 8 CV ; 66 kW ≈ 5 CV", R.cvDepuisKw(110) === 8 && R.cvDepuisKw(66) === 5);
  // visite technique
  const { w: wv } = await page("visite-technique/index.html");
  const auj = new wv.Date("2026-10-09T12:00:00"), vis = (c, der) => wv.ecrireDate(wv.prochaineVisite(wv.voitureValide({ circulation: c, visite: der || "" }), auj).date);
  check("visite : voiture de 2020-06-15 → 15/06/2028 (4e année puis tous les 2 ans) ; voiture de 2024-01-10 → 10/01/2028 (1re visite)", vis("2020-06-15") === "2028-06-15" && vis("2024-01-10") === "2028-01-10");
  const r14 = wv.prochaineVisite(wv.voitureValide({ circulation: "2014-03-01" }), auj);
  check("visite (VS.3) : voiture de 2014-03-01 (plus de 10 ans) SANS dernière visite → aucune date devinée, « peut-être déjà en retard » ; avec une visite le 20/02/2026 → 20/02/2027",
    r14.date === null && r14.inconnue === true && /peut-être déjà en retard/.test(r14.detail.fr) && /متأخر/.test(r14.detail.ar) && vis("2014-03-01", "2026-02-20") === "2027-02-20");
}

// ---- 3. fichier agenda (.ics)
{
  const { w } = await page();
  const t = w.fabriquerIcs([{ id: "v1-vignette", date: new w.Date("2027-03-05T12:00:00"), titre: "Vignette — la voiture de papa, avec un titre très long qui dépasse soixante-quinze octets", description: "Ligne 1\nLigne 2 ; virgule, fin" }]);
  const lignes = t.split("\r\n");
  check("agenda : VCALENDAR, événement du 05/03/2027 toute la journée, 3 alarmes (15, 7 et 1 jour avant)", /^BEGIN:VCALENDAR\r\n/.test(t) && /DTSTART;VALUE=DATE:20270305/.test(t) && /DTEND;VALUE=DATE:20270306/.test(t)
    && (t.match(/BEGIN:VALARM/g) || []).length === 3 && /TRIGGER:-P15D/.test(t) && /TRIGGER:-P7D/.test(t) && /TRIGGER:-P1D/.test(t) && /END:VCALENDAR\r\n$/.test(t));
  check("agenda : lignes de 75 octets au plus (pliées), texte échappé (\\n \\; \\,)", lignes.every(l => new TextEncoder().encode(l).length <= 75) && /Ligne 1\\nLigne 2 \\; virgule\\, fin/.test(t.replace(/\r\n /g, "")));
}

// ---- 4. accueil : une voiture notée → échéances, rappels
const VOITURE = JSON.stringify([{ id: "abcd1234", nom: "Clio", groupe: "pair", energie: "essence", cv: 6, circulation: "2019-05-20", assurance: "2026-11-30", vidange: "2026-02-01", kmVidange: 80000, km: 86000, kmMois: 1000, vu: "2026-10-09" }]);
{
  const { w, d, js } = await page(ACC);
  check("accueil vide : aucune erreur JavaScript, message d'invitation, bouton agenda désactivé, pas d'onglet « ajouter » avant la 1re voiture", js.length === 0 && /Remplissez au moins une date/.test(d.getElementById("liste-echeances").textContent)
    && d.getElementById("bouton-agenda").disabled && d.getElementById("voitures-onglets").hidden);
  // 03/12/2026 (Ahmed) : menu = Annonces (accueil) d'abord … Mes échéances ; nos autres sites ne sont PLUS dans la barre
  check("échéances : bouton Partager dans l'en-tête, menu Annonces d'abord, sans Code de la route ni Auto-écoles (Ahmed : qui achète a déjà son permis)", d.querySelectorAll("header .partager").length === 1
    && /Annonces/.test(d.querySelector(".menu a").textContent) && !d.querySelector('.menu a[href^="https:"]')
    && d.querySelector('.menu a[aria-current="page"]')?.getAttribute("href") === "../echeances/");
  saisir(w, d.getElementById("v-cv"), "6");
  clic(d, '.choix[data-nom="groupe"] button[data-v="impair"]');
  saisir(w, d.getElementById("v-assurance"), "2026-12-01");
  const st = JSON.parse(w.localStorage.getItem("mv-voitures-v1"));
  check("saisie : la voiture est gardée dans le téléphone (groupe, CV, assurance)", st.length === 1 && st[0].groupe === "impair" && st[0].cv === 6 && st[0].assurance === "2026-12-01");
  check("saisie : échéances affichées aussitôt (assurance puis vignette du 05/04/2027, 130 DT)", d.querySelectorAll("#liste-echeances .ech").length === 2
    && /Assurance/.test(d.querySelector("#liste-echeances .ech h3").textContent) && /05\/04\/2027/.test(d.getElementById("liste-echeances").textContent) && /130,000 DT/.test(d.getElementById("liste-echeances").textContent));
}
{
  const { w, d, js } = await page(ACC, { stockage: { "mv-voitures-v1": VOITURE } });
  const ech = [...d.querySelectorAll("#liste-echeances .ech")];
  check("voiture notée : 4 échéances dans l'ordre (assurance, vignette, vidange, visite), aucune erreur", js.length === 0 && ech.length === 4
    && ech.map(e => e.querySelector("h3").textContent).join(",") === "Assurance,Vidange,Vignette,Visite technique");
  check("vidange estimée au plus tôt : 01/02/2027 (12 mois) avant 10 000 km atteints le 08/02/2027", /01\/02\/2027/.test(ech[1].textContent));
  check("couleurs : assurance dans 52 jours = « ok » ; visite technique datée 20/05/2027 « estimée »", ech[0].classList.contains("ok") && /20\/05\/2027/.test(ech[3].textContent) && /estimée/.test(ech[3].textContent));
  clic(d, "#bouton-agenda");
  const f = w.__fichiers[0];
  check("bouton agenda : fichier « rappels-ma-voiture.ics » avec les 4 échéances", !!f && f.nom === "rappels-ma-voiture.ics" && (f.texte.match(/BEGIN:VEVENT/g) || []).length === 4 && /Clio/.test(f.texte) && !d.getElementById("agenda-aide").hidden);
}

// ---- 4 bis. rappels Telegram du Pass (27/12/2026, « oui » d'Ahmed) : bouton seulement avec un code ACTIF ; lien lu par voiture-pass/tools/rappels.py
{
  const pass = JSON.stringify({ code: "ABCDEFGH", fin: "2027-10-09T10:00:00Z", verifie: new Date(AUJ).getTime() });
  const sans = await page(ACC, { stockage: { "mv-voitures-v1": VOITURE } });
  const ls = sans.d.querySelector("#rappels-telegram a");
  check("rappels Telegram sans Pass : un lien vers le Pass (compté), aucun lien Telegram", !!ls && ls.getAttribute("href").endsWith("pass/") && ls.dataset.clic === "pass-rappels-telegram" && !sans.d.querySelector('#rappels-telegram a[href*="t.me"]'));
  const prov = await page(ACC, { stockage: { "mv-voitures-v1": VOITURE, "pass-provisoire": JSON.stringify({ site: "voiture", code: "ABCDEFGH", debut: new Date(AUJ).getTime(), fin: new Date(AUJ).getTime() + 80000000 }) } });
  check("rappels Telegram pendant les 24 h d'attente : pas de bouton qui échouerait, une phrase", !prov.d.querySelector("#rappels-telegram a") && /dès que votre paiement est vérifié/.test(prov.d.getElementById("rappels-telegram").textContent));
  for (const lang of ["fr", "ar"]) {
    const { w, d, js } = await page(ACC, { lang, stockage: { "mv-voitures-v1": VOITURE, "mv-pass-v1": pass } });
    const h = d.getElementById("rappels-lien")?.getAttribute("href") || "", k = h.split("?start=")[1] || "";
    const m = /^r1_ABCDEFGHabc([fa])([0-3])((?:[0-9a-z]{3}){4})([\w-]*)$/.exec(k);
    const dates = m ? m[3].match(/.{3}/g).map(x => new Date(Date.UTC(2020, 0, 1) + parseInt(x, 36) * 864e5).toISOString().slice(0, 10)).join() : "";
    check(`rappels Telegram avec le Pass (${lang}) : lien vers le robot, les 4 dates affichées, nom, langue, 64 caractères au plus`, js.length === 0 && h.startsWith("https://t.me/AlerteAutoMotoTunisieBot?start=") && k.length <= 64
      && dates === "2027-03-05,2027-05-20,2026-11-30,2027-02-01" && m[2] === "1" && m[1] === (lang === "ar" ? "a" : "f") && Buffer.from(m[4], "base64url").toString() === "Clio");
    saisir(w, d.getElementById("v-nom"), "سيارة الوالد العزيز الكبيرة");
    const k2 = d.getElementById("rappels-lien").getAttribute("href").split("?start=")[1];
    check(`rappels Telegram (${lang}) : nom arabe long coupé proprement, 64 caractères au plus`, k2.length <= 64 && "سيارة الوالد العزيز الكبيرة".startsWith(Buffer.from(k2.slice(28), "base64url").toString()) && Buffer.from(k2.slice(28), "base64url").length > 20);
    if (lang === "fr") check("rappels Telegram : même exemple que le robot (voiture-pass/tools/test_alertes.py)", k === "r1_ABCDEFGHabcf120s22w1y51zwQ2xpbw");
  }
}

{ // 27/12/2026 (Ahmed : « une famille n'a jamais 5 voitures ») : 3 voitures au plus, écrit partout pareil ; bouton « J'ai déjà un code » sur fond de carte
  const pass = JSON.stringify({ code: "ABCDEFGH", fin: "2027-10-09T10:00:00Z", verifie: new Date(AUJ).getTime() });
  const { d } = await page(ACC, { stockage: { "mv-voitures-v1": VOITURE, "mv-pass-v1": pass } });
  clic(d, "#ajouter-voiture"); clic(d, "#ajouter-voiture");
  check("Pass : 3 voitures au plus (plus de bouton « Ajouter » à la 3e)", d.querySelectorAll("#voitures-onglets button").length === 3 && !d.getElementById("ajouter-voiture"));
  const cinq = PAGES.filter(p => /(?:jusqu'à|pour|غاية|لـ)\s*5\s*(?:voitures|سيارات)/.test(lire(p).replace(/<[^>]+>/g, "").replace(/&nbsp;|[\u2066-\u2069]/g, " ").replace(/\s+/g, " ")));
  check("plus aucune page ne promet 5 voitures" + (cinq.length ? " : " + cinq.join(", ") : ""), !cinq.length);
  check("« J'ai déjà un code » : fond de carte (il était bleu sur bleu)", /\.lien-code a\{[^}]*background:var\(--carte\)/.test(lire("assets/style.css")));
}

{ // 27/12/2026 : affiche comptée (créée, PDF téléchargé, QR scanné) ; rien sans GoatCounter
  const dep = lire("assets/deposer.js"), pg = lire("assets/page.js");
  check("affiche : création, téléchargement du PDF et scan du QR code comptés", /compterAffiche\("prete"\); b\.onclick = \(\) => compterAffiche\("pdf"\)/.test(dep) && /bouton\/affiche-qr/.test(pg));
  const vus = [];
  for (const recherche of ["?ref=affiche", "?x=1"]) await page("a-propos/index.html", { recherche, avant: w => { w.goatcounter = { count: x => vus.push(x.path) }; w.setTimeout = (f) => { try { f(); } catch (e) {} return 0; }; } });
  await new Promise(r => setTimeout(r, 200));
  check("QR code de l'affiche : 1 scan compté, rien pour une visite ordinaire", vus.filter(x => /affiche-qr/.test(x)).length === 1);
}

// ---- 5. Pass : 2e voiture (plus d'essai gratuit depuis le 20/10/2026, décision d'Ahmed), ancien essai, Pass actif
{
  const { w, d } = await page(ACC, { stockage: { "mv-voitures-v1": VOITURE } });
  clic(d, "#ajouter-voiture");
  check("2e voiture sans Pass : AUCUN essai ne démarre, pas de 2e voiture, encart du Pass « Fonction du Pass Ma voiture »", JSON.parse(w.localStorage.getItem("mv-voitures-v1")).length === 1
    && !w.localStorage.getItem("mv-essai-v1") && /Fonction du Pass Ma voiture/.test(d.getElementById("encart-voitures").textContent) && !/essai/i.test(d.getElementById("encart-voitures").textContent));
}
{
  const { w, d } = await page(ACC, { stockage: { "mv-voitures-v1": VOITURE, "mv-essai-v1": JSON.stringify({ debut: new Date(AUJ).getTime() - 5 * 864e5 }) } });
  clic(d, "#ajouter-voiture");
  check("ancien essai déjà commencé : il va jusqu'à sa fin (2e voiture acceptée, note « Pass ouvert sur ce téléphone jusqu'au … », sans le mot essai)",
    JSON.parse(w.localStorage.getItem("mv-voitures-v1")).length === 2 && !d.getElementById("note-essai").hidden && /Pass ouvert sur ce téléphone jusqu'au/.test(d.getElementById("note-essai").textContent)
    && !/essai/i.test(d.getElementById("note-essai").textContent));
}
{
  const vieux = new Date("2026-08-01T10:00:00").getTime();
  const { w, d } = await page(ACC, { stockage: { "mv-voitures-v1": VOITURE, "mv-essai-v1": JSON.stringify({ debut: vieux }) } });
  clic(d, "#ajouter-voiture");
  check("ancien essai fini : pas de 2e voiture, encart « Pass Ma voiture : 9 DT par an » avec bouton de paiement doré", JSON.parse(w.localStorage.getItem("mv-voitures-v1")).length === 1
    && /Fonction du Pass Ma voiture/.test(d.getElementById("encart-voitures").textContent) && d.querySelector("#encart-voitures .btn-pass-grand"));
  check("essai fini : la 1re voiture et ses rappels restent gratuits", !d.getElementById("bouton-agenda").disabled && d.querySelectorAll("#liste-echeances .ech").length === 4);
}
{
  const { w, d } = await page(ACC, { stockage: { "mv-voitures-v1": VOITURE, "mv-essai-v1": JSON.stringify({ debut: new Date("2026-08-01T10:00:00").getTime() }),
    "mv-pass-v1": JSON.stringify({ code: "ABCDEFGH", fin: "2027-10-09T10:00:00Z", verifie: new Date(AUJ).getTime() }) } });
  clic(d, "#ajouter-voiture");
  check("Pass actif : la 2e voiture est acceptée même après l'essai", JSON.parse(w.localStorage.getItem("mv-voitures-v1")).length === 2 && !d.querySelector("#encart-voitures .btn-pass-grand"));
}
// 18/10/2026 (problème vu sur l'immobilier : code payé impossible à taper quand le téléphone gardait un autre code)
// la case du code est TOUJOURS visible, EN HAUT de pass/, quel que soit l'état gardé ; le code tapé remplace l'ancien ;
// plus d'essai gratuit annoncé (20/10/2026) ; un Pass payé terminé est annoncé « terminé »
{
  const { webcrypto, pbkdf2Sync } = await import("crypto");
  const t0 = new Date(AUJ).getTime(), futur = new Date(t0 + 200 * 864e5).toISOString(), passe = new Date(t0 - 864e5).toISOString();
  const visible = (w, el) => { for (let e = el; e; e = e.parentElement) if (e.hidden || w.getComputedStyle(e).display === "none") return false; return !!el; };
  const ETATS = {
    "aucun code": {},
    "un autre code non payé gardé": { "mv-pass-v1": JSON.stringify({ code: "ZZZZ2222", fin: futur, verifie: 0 }) },
    "un code payé gardé": { "mv-pass-v1": JSON.stringify({ code: "ABCDEFGH", fin: futur, verifie: t0 }) },
    "un code expiré gardé": { "mv-pass-v1": JSON.stringify({ code: "ABCDEFGH", fin: passe, verifie: t0 }) },
    "essai fini": { "mv-essai-v1": JSON.stringify({ debut: t0 - 40 * 864e5 }) }
  };
  const mal = [];
  for (const [nom, stockage] of Object.entries(ETATS)) {
    const { w, d } = await page("pass/index.html", { stockage });
    const bloc = d.getElementById("code-acces"), champ = bloc && bloc.querySelector("input[name=code]"), bouton = bloc && bloc.querySelector("button[type=submit]");
    if (!visible(w, champ) || !visible(w, bouton) || !(d.getElementById("offre").compareDocumentPosition(bloc) & 4)) mal.push(nom);
  }
  check(`Pass : case du code visible sur pass/ (après l'offre et le formulaire, § 87) dans tous les états ${mal}`, mal.length === 0);
  // § 87.2 (14/12/2026) : Pass ouvert « en confiance » 24 h dès « J'ai payé » (mémoire « pass-provisoire » du module commun) ;
  // fermé tout seul à la fin, jamais plus de 24 h, jamais pour un autre site
  { const tp = new Date(AUJ).getTime(), prov = (debut, fin, site = "voiture") => ({ "pass-provisoire": JSON.stringify({ site, code: "ABCD2345", debut, fin }) });
    const actif = async stockage => (await page("pass/index.html", { stockage })).w.eval("passActif()");
    check("§ 87 : « pass-provisoire » valide (moins de 24 h) -> Pass ouvert", await actif(prov(tp - 6e4, tp + 864e5 - 6e4)));
    check("§ 87 : « pass-provisoire » terminé -> Pass fermé", !(await actif(prov(tp - 9e7, tp - 1e3))));
    check("§ 87 : « pass-provisoire » de plus de 24 h (trafiqué) -> Pass fermé", !(await actif(prov(tp, tp + 3 * 864e5))));
    check("§ 87 : « pass-provisoire » d'un autre site -> Pass fermé", !(await actif(prov(tp, tp + 36e5, "outils"))));
    const wr = (await page("pass/index.html", { stockage: prov(tp - 6e4, tp + 864e5 - 6e4) })).w;
    check("§ 87 : Pass ouvert 24 h seul -> aucun rappel de fin, aucune erreur (etatRappel)", wr.eval("(() => { try { return etatRappel() === null; } catch (e) { return false; } })()")); }
  const { w, d } = await page("pass/index.html", { stockage: ETATS["un autre code non payé gardé"] });
  const SEL = "sel-de-test", TOURS = 1000, LISTE = { sel: SEL, tours: TOURS, codes: [{ h: pbkdf2Sync("NEWC2345", SEL, TOURS, 32, "sha256").toString("hex"), fin: futur }] };
  Object.defineProperty(w, "crypto", { value: webcrypto, configurable: true });
  w.fetch = async () => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(LISTE)) });
  const cf = d.getElementById("code-form");
  cf.querySelector("input[name=code]").value = "newc-2345";
  cf.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  for (let i = 0; i < 100 && !/Code accepté/.test(d.getElementById("code-status").textContent); i++) await new Promise(r => setTimeout(r, 20));
  const garde = JSON.parse(w.localStorage.getItem("mv-pass-v1") || "{}");
  check("Pass : le code tapé REMPLACE l'ancien code gardé (nouveau code, nouvelle date de fin, Pass actif)", garde.code === "NEWC2345" && garde.fin === futur && w.eval("passActif()"));
  check("Pass : plus d'« essai gratuit » annoncé (décision d'Ahmed du 20/10/2026)", !/essai gratuit|تجربة مجانية/i.test(d.getElementById("offre").textContent));
  // COMPTEUR.TOUS (15 décembre 2026) : 2 appareils au plus par code (décision d'Ahmed 15/12 ; compteur pass-compteur.clicvia.com, module commun) ; panne = ouvert
  { const essai = async reponse => {
      const x = await page("pass/index.html"); x.w.envoisCompteur = [];
      Object.defineProperty(x.w, "crypto", { value: webcrypto, configurable: true });
      x.w.fetch = async (u, o) => {
        if (/pass-compteur\.clicvia\.com/.test(u)) { x.w.envoisCompteur.push(JSON.parse(o.body)); if (!reponse) throw new Error("panne"); return { ok: true, json: async () => reponse }; }
        return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(LISTE)) };
      };
      const f = x.d.getElementById("code-form"); f.querySelector("input[name=code]").value = "newc-2345";
      f.dispatchEvent(new x.w.Event("submit", { bubbles: true, cancelable: true }));
      const st = x.d.getElementById("code-status");
      for (let i = 0; i < 100 && (!st.textContent || /Vérification/.test(st.textContent)); i++) await new Promise(r => setTimeout(r, 20));
      return { w: x.w, st, garde: JSON.parse(x.w.localStorage.getItem("mv-pass-v1") || "null") };
    };
    const hh = pbkdf2Sync("NEWC2345", SEL, TOURS, 32, "sha256").toString("hex");
    let x = await essai({ etat: "ok", limite: 2 }); const b = x.w.envoisCompteur[0] || {};
    check("compteur : seulement site + début de l'empreinte du code + appareil au hasard + formule (jamais le code) : " + JSON.stringify(b),
      x.w.envoisCompteur.length === 1 && b.site === "voiture" && b.id === hh.slice(0, 32) && /^[0-9a-f]{32}$/.test(b.appareil) && b.formule === "Pass Ma voiture"
      && !/NEWC|2345/.test(JSON.stringify(b)) && x.w.localStorage.getItem("pass-appareil") === b.appareil && x.garde && x.garde.code === "NEWC2345");
    x = await essai({ etat: "refuse", limite: 2 });
    check("compteur : 3e appareil refusé = Pass NON ouvert, message « déjà utilisé sur 2 appareils »", !x.garde && x.st.className === "err" && /déjà utilisé sur 2 appareils/.test(x.st.textContent));
    x = await essai({ etat: "bloque", limite: 2 });
    check("compteur : code bloqué = Pass NON ouvert, message « bloqué pour 7 jours »", !x.garde && /bloqué pour 7 jours/.test(x.st.textContent));
    x = await essai(null);
    check("compteur en panne : le Pass s'ouvre quand même", x.garde && x.garde.code === "NEWC2345");
    const y = await page("pass/index.html"); Object.defineProperty(y.w, "crypto", { value: webcrypto, configurable: true });
    y.w.fetch = async () => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(LISTE)) });
    const R = y.w.PassCommun.reglage.compteur, id = R && await R.id("NEWC-2345");
    check("Pass de 24 h (§ 87.2) compté aussi : réglage « compteur » (empreinte du code, formule Pass Ma voiture)", R && R.formule === "Pass Ma voiture" && id === hh);
    y.w.fetch = async u => /pass-compteur/.test(u) ? { ok: true, json: async () => ({ etat: "refuse", limite: 3 }) } : { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(LISTE)) };
    const ret = await y.w.PassCommun.reglage.essayerCode("NEWC-2345");
    check("retour sur pass/ (commande payée essayée toute seule) : appareil en trop = « refuse » (dit par le module), Pass pas ouvert", ret && ret.etat === "refuse" && !y.w.localStorage.getItem("mv-pass-v1"));
    const z = await page(ACC, { stockage: { "mv-pass-v1": JSON.stringify({ code: "NEWC2345", fin: futur, verifie: 0 }) } });
    Object.defineProperty(z.w, "crypto", { value: webcrypto, configurable: true });
    z.w.fetch = async () => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(LISTE)) });
    z.w.PassCommun = { compteur: () => Promise.resolve({ etat: "bloque", limite: 3 }) };
    await z.w.eval("reverifierPass()"); await new Promise(r => setTimeout(r, 100));
    check("revérification sur l'accueil : code bloqué = effacé de cet appareil", !z.w.localStorage.getItem("mv-pass-v1"));
    const sans = PAGES.filter(p => /assets\/pass\.js/.test(lire(p)) && !/connect-src[^;"]*https:\/\/pass-compteur\.clicvia\.com/.test(lire(p)));
    check("CSP : chaque page qui charge pass.js autorise https://pass-compteur.clicvia.com (connect-src) " + sans.slice(0, 5), sans.length === 0); }
  const r = await page(ACC, { stockage: { "mv-voitures-v1": VOITURE, "mv-essai-v1": ETATS["essai fini"]["mv-essai-v1"], "mv-pass-v1": ETATS["un code expiré gardé"]["mv-pass-v1"] } });
  clic(r.d, "#ajouter-voiture");
  const enc = r.d.getElementById("encart-voitures");
  check("Pass payé terminé : encart « Votre Pass Ma voiture est terminé » (pas « essai terminé ») + lien « J'ai déjà un code »",
    /Votre Pass Ma voiture est terminé/.test(enc.textContent) && !/essai gratuit/i.test(enc.querySelector("h2").textContent) && !!enc.querySelector('a[href="../pass/#code-acces"]'));
}
// 20/10/2026 (décision d'Ahmed : « Enlève tous les essais gratuits ») : aucune page ni aucun script ne parle d'essai gratuit
{
  const mots = /essai gratuit|essais gratuits|essai de 30|jours gratuits|تجربة مجانية|التجربة المجانية|تجربتك المجانية/i, mal = [];
  for (const p of PAGES) if (mots.test(lire(p))) mal.push(p);
  for (const f of ["manifest.webmanifest", "assets/page.js", "assets/accueil.js", "assets/carnet.js", "assets/pass.js", ...readdirSync(join(root, "tools/gabarits")).map(n => "tools/gabarits/" + n)])
    if (existsSync(join(root, f)) && mots.test(lire(f).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ""))) mal.push(f);
  check(`plus aucune page ne parle d'essai gratuit (titres, descriptions, og, JSON-LD, textes, boutons ; FR + AR) ${mal}`, mal.length === 0);
}
// 20/10/2026 (demande d'Ahmed) : rappel de fin du Pass (merci, date de fin, Renouveler, Donner mon avis), puis message après la fin
{
  const t0 = new Date(AUJ).getTime();
  const code = (finMs, extra = {}) => ({ "mv-pass-v1": JSON.stringify({ code: "ABCDEFGH", fin: new Date(finMs).toISOString(), verifie: t0 }), ...extra });
  const z = n => String(n).padStart(2, "0"), lisible = ms => { const x = new Date(ms); return z(x.getDate()) + "/" + z(x.getMonth() + 1) + "/" + x.getFullYear() + " à " + z(x.getHours()) + "h" + z(x.getMinutes()); };
  const tx = el => el ? el.textContent.replace(/[⁦-⁩  ]/g, " ").replace(/\s+/g, " ") : "";
  let r = await page(ACC, { stockage: code(t0 + 20 * 864e5) });
  check("rappel du Pass : rien à J-20", !r.d.getElementById("rappel-pass") && r.js.length === 0);
  r = await page(ACC, { stockage: code(t0 + 7 * 864e5) });
  let b = r.d.getElementById("rappel-pass");
  check("rappel du Pass : bandeau à J-7 (merci, « se termine le JJ/MM/AAAA à HHhMM »)", !!b && r.js.length === 0 &&
    tx(b).includes("Merci pour votre inscription") && tx(b).includes("se termine le " + lisible(t0 + 7 * 864e5)));
  const ren = b && b.querySelector("a.rappel-renouveler"), av = b && b.querySelector("a.rappel-avis"), x = b && b.querySelector("button.rappel-fermer");
  check("rappel du Pass : vrai bouton « Renouveler mon Pass » (pass/#offre), lien « Donner mon avis » (#avis), croix",
    !!ren && ren.getAttribute("href") === "../pass/#offre" && !!r.d.getElementById("avis") && /id="offre"/.test(lire("pass/index.html")) && !!av && av.getAttribute("href") === "../echeances/#avis" && !!x && x.type === "button");
  x.click();
  check("rappel du Pass : la croix ferme le bandeau", !r.d.getElementById("rappel-pass"));
  const memo = r.w.localStorage.getItem("mv-pass-rappel-v1");
  r = await page(ACC, { stockage: code(t0 + 7 * 864e5, { "mv-pass-rappel-v1": memo }) });
  check("rappel du Pass : une fois par jour au plus", !r.d.getElementById("rappel-pass"));
  r = await page(ACC, { stockage: code(t0 + 6 * 864e5, { "mv-pass-rappel-v1": JSON.stringify({ ...JSON.parse(memo), vu: "2000-01-01" }) }) });
  check("rappel du Pass : de nouveau affiché un autre jour", !!r.d.getElementById("rappel-pass"));
  r = await page("entretien/index.html", { stockage: code(t0 + 2 * 864e5) });
  b = r.d.getElementById("rappel-pass");
  check("rappel du Pass : liens justes depuis entretien/ (../pass/#offre, ../echeances/#avis)", !!b && b.querySelector("a.rappel-renouveler").getAttribute("href") === "../pass/#offre" && b.querySelector("a.rappel-avis").getAttribute("href") === "../echeances/#avis");
  r = await page(ACC, { stockage: code(t0 - 864e5) });
  b = r.d.getElementById("rappel-pass");
  check("rappel du Pass : après la fin, « Votre Pass Ma voiture est terminé — merci ! » avec Renouveler et Donner mon avis",
    !!b && tx(b).includes("est terminé — merci") && !!b.querySelector("a.rappel-renouveler") && !!b.querySelector("a.rappel-avis"));
  r = await page(ACC, { stockage: { "mv-pass-rappel-v1": r.w.localStorage.getItem("mv-pass-rappel-v1") } });
  check("rappel du Pass : message de fin montré une seule fois", !r.d.getElementById("rappel-pass"));
  r = await page(ACC, { stockage: { "mv-essai-v1": JSON.stringify({ debut: t0 - 27 * 864e5 }) } });
  check("rappel du Pass : pas de bandeau pour un ancien essai (seuls les codes payés comptent)", !r.d.getElementById("rappel-pass"));
  r = await page(ACC, { stockage: code(t0 + 3 * 864e5), lang: "ar" });
  b = r.d.getElementById("rappel-pass");
  check("rappel du Pass : en arabe (شكرًا على اشتراكك، جدّد باقتي)", !!b && tx(b).includes("شكرًا على اشتراكك") && tx(b).includes("جدّد باقتي"));
  r = await page(ACC, { stockage: { "mv-pass-v1": "{abîmé", "mv-pass-rappel-v1": "{abîmé" } });
  check("rappel du Pass : stockage abîmé = pas de plantage, pas de bandeau", r.js.length === 0 && !r.d.getElementById("rappel-pass"));
}
{
  const { w, d, js } = await page(ACC, { stockage: { "mv-voitures-v1": "pas du json", "langue": "en" } });
  check("mémoire partagée invalide (« pas du json », langue « en ») : ignorée sans erreur, page en français, aucune voiture", js.length === 0 && w.document.documentElement.lang === "fr"
    && d.getElementById("voitures-onglets").hidden && /Remplissez au moins une date/.test(d.getElementById("liste-echeances").textContent));
}
{
  const { d, js } = await page(ACC, { lang: "ar", stockage: { "mv-voitures-v1": VOITURE } });
  check("accueil en arabe : sens droite-gauche, échéances en arabe, nom « أوتو موتو تونس », aucune erreur", d.documentElement.dir === "rtl" && /التأمين/.test(d.getElementById("liste-echeances").textContent)
    && /أوتو موتو تونس/.test(d.querySelector(".logo-nom").textContent) && js.length === 0);
}

// ---- 6. pages outils
{
  const { d, js } = await page("vignette/index.html");
  check("vignette : exemple 6 CV essence numéro pair → 130,000 DT, date limite 05/03/2027, barème 8 lignes (ligne 5 à 7 CV en surbrillance)", js.length === 0
    && /130,000 DT/.test(d.getElementById("grand").textContent) && /05\/03\/2027/.test(d.getElementById("tableau").textContent) && d.querySelectorAll("#bareme tr").length === 9 && /5 – 7 CV/.test(d.querySelector("#bareme tr.ici").textContent));
}
{
  const { w, d, js } = await page("visite-technique/index.html");
  saisir(w, d.getElementById("circulation"), "2020-06-15");
  check("visite technique : 2020-06-15 → 15/06/2028, prix 36,500 DT, aucune erreur", js.length === 0 && /15\/06\/2028/.test(d.getElementById("grand").textContent) && /36,500 DT/.test(d.getElementById("tableau").textContent));  saisir(w, d.getElementById("circulation"), "2014-03-01");
  const pageVs3 = d.getElementById("grand").textContent + " " + d.getElementById("explication").textContent + " " + d.getElementById("tableau").textContent;
  check("visite technique (VS.3) : voiture de 2014 sans dernière visite → « En retard ? », « peut-être déjà en retard », AUCUNE date affichée", js.length === 0
    && /En retard \?/.test(d.getElementById("grand").textContent) && /peut-être déjà en retard/.test(pageVs3) && !/\d{2}\/\d{2}\/\d{4}/.test(pageVs3) && !/Il reste/.test(pageVs3));
  saisir(w, d.getElementById("derniere"), "2026-02-20");
  check("visite technique (VS.3) : la même voiture avec sa dernière visite (20/02/2026) → 20/02/2027", /20\/02\/2027/.test(d.getElementById("grand").textContent));
}
{
  const vieille = JSON.stringify([{ id: "vieux1234", nom: "Golf", groupe: "pair", energie: "essence", cv: 6, circulation: "2012-04-10", assurance: "2026-11-30" }]);
  const { w, d, js } = await page(ACC, { stockage: { "mv-voitures-v1": vieille } });
  const ech = [...d.querySelectorAll("#liste-echeances .ech")];
  const vt = ech.find(e => /Visite technique/.test(e.querySelector("h3").textContent));
  check("accueil (VS.3) : voiture de 2012 sans dernière visite → visite technique EN TÊTE, « Date inconnue : en retard ? », aucune date devinée", js.length === 0
    && !!vt && ech[0] === vt && vt.classList.contains("inconnue") && /en retard \?/.test(vt.textContent) && !/\d{2}\/\d{2}\/\d{4}/.test(vt.textContent) && !/NaN|undefined/.test(vt.textContent));
  clic(d, "#bouton-agenda");
  const f = w.__fichiers[0];
  check("agenda (VS.3) : la visite sans date n'est PAS mise dans le fichier .ics (seulement assurance + vignette)", !!f && (f.texte.match(/BEGIN:VEVENT/g) || []).length === 2 && !/Visite technique/.test(f.texte));
}
{
  const { w, d, js } = await page("carburant/index.html");
  check("carburant : 5 prix officiels affichés ; exemple 25 km aller-retour, 6,5 L/100 → 8,206 DT ; 22 jours → 180,532 DT", js.length === 0 && d.querySelectorAll("#prix-carbu div").length === 5
    && /8,206 DT/.test(d.getElementById("grand").textContent) && /180,532 DT/.test(d.getElementById("tableau").textContent) && w.coutTrajet(50, 6.5, 2.525) === 8.206);
}
{
  const { d, js } = await page("achat-vente/index.html");
  check("achat-vente : exemple 7 CV de 8 ans → 275,000 DT (estimé), 8 papiers, lien vers le contrat de vente de Documents", js.length === 0 && /275,000 DT/.test(d.getElementById("grand").textContent)
    && d.querySelectorAll("#papiers li").length === 8 && d.querySelector('a[href="https://documents.clicvia.com/fr/vente-voiture/"]'));
}
// 15/12/2026 (LIENS.SITES) : liens vers documents.clicvia.com dans la langue de la page (fr/ sur la page française, racine arabe sur ar/), clic compté
for (const [chemin, slugs] of [["achat-vente/", ["vente-voiture", "procuration-conduite-vehicule", "vente-moto", "procuration"]], ["", ["vente-voiture", "vente-moto"]], ["location/", ["procuration-conduite-vehicule"]], ["echeances/", ["vente-voiture"]]]) {
  const fr = lire(chemin + "index.html"), ar = lire("ar/" + chemin + "index.html");
  check(`${chemin || "accueil"} : liens vers les modèles de Documents (${slugs.join(", ")}) une fois, FR -> fr/, AR -> racine, clic compté lien-site/…`,
    slugs.every(s => fr.split(`href="https://documents.clicvia.com/fr/${s}/"`).length === 2 && ar.split(`href="https://documents.clicvia.com/${s}/"`).length === 2)
    && !/href="https:\/\/documents\.clicvia\.com\/(?!fr\/)/.test(fr) && !/href="https:\/\/documents\.clicvia\.com\/fr\//.test(ar)
    && (fr.match(/href="https:\/\/documents\.clicvia\.com\/[^"]*"[^>]*data-compteur="lien-site\/documents-/g) || []).length === slugs.length);
}

// ---- 7. carnet des dépenses (Pass ; plus d'essai gratuit depuis le 20/10/2026)
{
  const { d } = await page("entretien/index.html", { stockage: { "mv-voitures-v1": VOITURE } });
  check("carnet sans Pass : formulaire caché, encart du Pass, aucun essai démarré", d.getElementById("carnet-form").hidden && /Pass Ma voiture/.test(d.getElementById("carnet-encart").textContent));
}
{
  const { w, d, js } = await page("entretien/index.html", { stockage: { "mv-voitures-v1": VOITURE, "mv-pass-v1": JSON.stringify({ code: "ABCDEFGH", fin: "2027-10-09T10:00:00Z", verifie: new Date(AUJ).getTime() }) } });
  const ajout = (type, date, montant, km, litres) => { d.getElementById("c-type").value = type; d.getElementById("c-date").value = date; d.getElementById("c-montant").value = montant;
    d.getElementById("c-km").value = km; d.getElementById("c-litres").value = litres || ""; d.getElementById("carnet-form").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); };
  ajout("plein", "2026-09-01", "75", "85000", "30");
  ajout("plein", "2026-09-20", "75", "85500", "30");
  ajout("vidange", "2026-10-01", "120", "86000");
  const c = JSON.parse(w.localStorage.getItem("mv-carnet-v1"));
  const b = w.bilanCarnet(c.abcd1234, new w.Date(AUJ));
  check("carnet avec le Pass : 3 dépenses gardées pour la voiture, aucun essai démarré, aucune erreur", js.length === 0 && c.abcd1234.length === 3 && !w.localStorage.getItem("mv-essai-v1"));
  check("carnet : bilan 12 mois 270 DT, 1 000 km, coût 0,195 DT/km, consommation 3 L/100", b.total12 === 270 && b.km === 1000 && Math.abs(b.coutKm - 0.195) < 1e-9 && Math.abs(b.conso - 3) < 1e-9
    && /0,195/.test(d.getElementById("carnet-bilan").textContent));
  clic(d, "#carnet-export");
  check("carnet : export CSV pour Excel", w.__fichiers.some(f => f.type === "text/csv"));
}
{
  const { d } = await page("entretien/index.html", { stockage: { "mv-essai-v1": JSON.stringify({ debut: new Date("2026-08-01T10:00:00").getTime() }) } });
  check("carnet, essai fini sans Pass : formulaire caché, encart du Pass", d.getElementById("carnet-form").hidden && /Pass Ma voiture/.test(d.getElementById("carnet-encart").textContent));
}

// ---- 8. page du Pass : paiement en 3 étapes, formulaire, code
{
  const { d, js } = await page("pass/index.html");
  const t = d.body.textContent;
  // 20/12/2026 (Ahmed) : page d'inscription simplifiée — les 3 étapes du paiement sont dans la « Dernière étape » (#apres-pass) et le bandeau
  // « Comment ça se passe ? » du module, plus avant le formulaire ; plus de « Pas de renouvellement automatique » (gardé dans les conditions) ni de phrase sous le bouton
  check("pass : 9 DT pour 12 mois, plus d'essai gratuit, 3 étapes de paiement dans la Dernière étape (D17, izi, Flouci, Wafacash, 24 321 390), WhatsApp", js.length === 0 && /9 DT/.test(t) && /12 mois/.test(t) && !/essai gratuit/i.test(t)
    && d.querySelectorAll("#apres-pass .paie-etapes > li").length === 3 && /24 321 390/.test(t) && d.querySelector('#apres-pass a.btn-wa[href^="https://wa.me/21624321390"]'));
  check("pass : avantages compacts (4 lignes max, icône au début, FR + AR), bouton doré dans l'en-tête", /class="avantages compacts"/.test(lire("ar/pass/index.html"))
    && [...d.querySelectorAll("#offre ul.avantages.compacts")].length >= 1 && [...d.querySelectorAll("#offre ul.avantages.compacts")].every(u => u.children.length <= 4 && [...u.children].every(li => /^\p{Extended_Pictographic}/u.test(li.textContent.trim())))
    && d.querySelector("header .entete-pass"));
  for (const f of ["pass/index.html", "ar/pass/index.html"]) {
    const h = lire(f);
    check(`${f} : inscription simplifiée (ni bloc Paiement avant le formulaire, ni « renouvellement automatique », ni donneesForm), case « J'ai déjà un code » gardée en haut`,
      !/id="paiement"/.test(h) && !/data-paie="avant"/.test(h) && !/[Rr]enouvellement automatique|تجديد آلي/.test(h) && !/data-pc="donneesForm"/.test(h)
      && /class="petit lien-code"><a href="#code-saisie">/.test(h) && h.indexOf('class="petit lien-code"') < h.indexOf('id="inscription"') && /data-paie="code"/.test(h) && /id="apres-pass"/.test(h));
  }
  check("pass : formulaire Formspree (site « Auto Moto Tunisie », formule 9 DT 12 mois), saisie du code", d.querySelector('#pass-form[action="https://formspree.io/f/mwlpakqj"] input[name="site"][value="Auto Moto Tunisie"]')
    && d.querySelector('#pass-form input[name="formule"][value="Pass Ma voiture - 9 DT - 12 mois"]') && d.getElementById("code-form"));
  // 24/11/2026 (règle d'Ahmed) : e-mail OBLIGATOIRE dans le formulaire du Pass (FR et ar/) ; sans e-mail -> message, rien n'est envoyé
  {
    const champOk = h => /<input id="pass-email" type="email" name="email" required maxlength="200" autocomplete="email">/.test(h);
    check("pass : champ e-mail obligatoire (name=\"email\" required) juste après le téléphone, pages FR et ar/", champOk(lire("pass/index.html")) && champOk(lire("ar/pass/index.html"))
      && d.querySelector("#pass-tel + label[for=pass-email] + input#pass-email[name=email][required]"));
    const { d: d2, w: w2 } = await page("pass/index.html");
    let envois = 0;
    w2.fetch = async () => { envois++; return { ok: true, status: 200, json: async () => ({}) }; };   // Formspree ET service d'e-mail comptés
    const f = d2.getElementById("pass-form");
    f.querySelector("[name=nom]").value = "Test"; f.querySelector("[name=telephone]").value = "24 321 390"; f.querySelector("[name=conditions]").checked = true;
    f.dispatchEvent(new w2.Event("submit", { bubbles: true, cancelable: true }));
    const vide = d2.getElementById("pass-status").textContent;
    f.querySelector("[name=email]").value = "pas-un-email";
    f.dispatchEvent(new w2.Event("submit", { bubbles: true, cancelable: true }));
    const faux = d2.getElementById("pass-status").textContent;
    check("pass : sans e-mail (« Indiquez votre e-mail : vous y recevez votre code et les étapes du paiement. ») ou e-mail invalide -> message d'erreur et rien n'est envoyé (ni Formspree ni e-mail automatique)",
      envois === 0 && vide === "Indiquez votre e-mail : vous y recevez votre code et les étapes du paiement." && /E-mail invalide/.test(faux));
    f.querySelector("[name=email]").value = "client@exemple.com";
    let corps = null;
    w2.fetch = async (u, o) => { if (/api-email\.clicvia\.com/.test(u)) return { ok: true }; envois++; corps = o && o.body; return { ok: true, status: 200, json: async () => ({}) }; };
    f.dispatchEvent(new w2.Event("submit", { bubbles: true, cancelable: true }));
    await new Promise(r => setTimeout(r, 20));
    check("pass : avec un e-mail valide, la demande part à Formspree avec l'e-mail", envois === 1 && corps && corps.get("email") === "client@exemple.com" && /email: client@exemple\.com/.test(corps.get("pour_activer")));
  }
  check("aucune trace de l'ancien Pass Journée (Outils pratiques) dans les pages du Pass", !/Pass Journée|Outils pratiques|باقة اليوم/.test(lire("pass/index.html") + lire("pass/conditions/index.html")));
}

// ---- 8 bis. PARCOURS COMMUN DU PASS (25/11/2026, règle commune § 70, référence : outils communs/pass-commun/CONSIGNES.md de projets-ahmed)
// code de commande créé AU FORMULAIRE (même alphabet et même longueur que les codes d'accès), page « Dernière étape », motif = le code,
// WhatsApp avec le code, mémoire « pass-commande » (code, formule, date seulement), code essayé tout seul au retour
{
  const { webcrypto, pbkdf2Sync } = await import("crypto");
  const FORMAT = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;
  const t0 = new Date(AUJ).getTime(), futur = new Date(t0 + 300 * 864e5).toISOString();
  const attendre = async (cond) => { for (let i = 0; i < 150 && !cond(); i++) await new Promise(r => setTimeout(r, 20)); };
  check("parcours commun : le format des codes de commande est celui des codes d'accès (alphabet sans O/0/I/1, 8 caractères), inchangé",
    /alphabet: "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"/.test(lire("assets/pass.js")) && /longueur: 8,/.test(lire("assets/pass.js"))
    && /code: \{ alphabet: PASS\.alphabet, longueur: PASS\.longueur \}/.test(lire("assets/pass-reglages.js")));
  // 25/11/2026 (PASS.1, module commun du parcours d'achat, règle commune § 70.8) : assets/pass-commun.js = COPIE EXACTE du module de
  // projets-ahmed (« outils communs/pass-commun/pass-commun.js », recopié par synchroniser.py) ; assets/pass-reglages.js = ce qui est propre au site
  { const { createHash } = await import("crypto");
    const copie = readFileSync(join(root, "assets/pass-commun.js")), emp = createHash("sha256").update(copie).digest("hex");
    const attendue = existsSync(join(root, "assets/pass-commun.empreinte")) ? lire("assets/pass-commun.empreinte").trim() : "";
    check("module commun du Pass : assets/pass-commun.js NON modifié dans le site (empreinte écrite par synchroniser.py)", emp === attendue);
    const PROJ = [process.env.PROJETS_AHMED, join(root, "../projets-ahmed")].filter(Boolean).concat([join(root, "../../projets-ahmed"), join(root, "../.."), "/home/user/projets-ahmed"])
      .find(x => existsSync(join(x, "outils communs/pass-commun/pass-commun.js")));
    if (PROJ) check("module commun du Pass : copie identique au module de projets-ahmed (sinon : python3 synchroniser.py)",
      readFileSync(join(PROJ, "outils communs/pass-commun/pass-commun.js")).equals(copie));
    else console.log("  (comparaison avec le module de projets-ahmed sautée : dépôt absent, normal sur GitHub)");
    const scripts = h => (h.match(/<script src="[^"]*assets\/[^"?]+/g) || []).map(x => x.replace(/^.*assets\//, ""));
    const sp = scripts(lire("pass/index.html")), sa = scripts(lire("ar/pass/index.html"));
    check("module commun du Pass : pass/ et ar/pass/ chargent pass.js, puis pass-commun.js, puis pass-reglages.js (et seulement ces pages)",
      [sp, sa].every(x => x.indexOf("pass.js") >= 0 && x.indexOf("pass.js") < x.indexOf("pass-commun.js") && x.indexOf("pass-commun.js") === x.indexOf("pass-reglages.js") - 1)
      && !/pass-commun\.js/.test(lire("index.html") + lire(ACC) + lire("entretien/index.html") + lire("pass/conditions/index.html"))
      && !/brancherFormulairePass|nouveauCodeCommande|envoyerEmail/.test(lire("assets/pass.js")));
    const { w } = await page("pass/index.html");
    check(`module commun du Pass : branché sur le formulaire (version ${w.PassCommun && w.PassCommun.version}), réglage du site « voiture »`,
      !!w.PassCommun && w.PassCommun.reglage && w.PassCommun.reglage.site === "voiture" && w.document.getElementById("pass-form").getAttribute("data-branche") === "1");

  // 06/12/2026 (Ahmed : les cartes de prix ressemblent à des boutons mais ne font rien) : la carte de prix est un VRAI bouton qui amène au formulaire
  // (formule unique = le champ caché du formulaire, inchangé) et met le curseur dans le 1er champ (FR + AR)
  for (const lang of ["fr", "ar"]) {
    const { w: wc } = await page("pass/index.html", { lang }), dc = wc.document, c = dc.querySelector("#tarifs button.tarif[data-choisir-formule]");
    const f = dc.querySelector('#pass-form input[name="formule"]');
    const ok1 = !!c && c.type === "button" && !!f && c.getAttribute("data-choisir-formule") === f.value;
    if (c) c.click();
    check(`pass/ (${lang}) : la carte de prix est un vrai bouton : formule du formulaire, carte marquée, curseur dans le formulaire`,
      ok1 && c.getAttribute("aria-pressed") === "true" && dc.getElementById("pass-form").contains(dc.activeElement) && dc.activeElement.name === "nom");
  }
  }
  const emailsEnvoyes = [];   // JSON envoyés au service d'e-mail (FR puis AR), revérifiés plus bas par le VRAI verifier() du Worker
  for (const lang of ["fr", "ar"]) {
    const L = lang === "ar" ? " (ar/)" : "";
    const { w, d } = await page("pass/index.html", { lang });
    const f = d.getElementById("pass-form");
    { // 25/11/2026 : e-mail automatique EN SERVICE -> l'étiquette annonce « vous y recevez votre code et les étapes du paiement »
      const lab = d.querySelector('label[for="pass-email"]'), cache = lab && lab.querySelector(".email-auto");
      const court = lab ? lab.querySelector(`:scope > [data-l="${lang}"]`).textContent : "";
      check(`formulaire${L} : étiquette « ${lang === "ar" ? "البريد الإلكتروني" : "E-mail"} » seule, promesse « ${lang === "ar" ? "يصلك عليه رمزك وخطوات الدفع" : "vous y recevez votre code et les étapes du paiement"} » AFFICHÉE (EMAIL_AUTO = true)`,
        court === (lang === "ar" ? "البريد الإلكتروني" : "E-mail") && !!cache && !cache.hidden && /emailAuto: true,/.test(lire("assets/pass-reglages.js"))
        && cache.textContent.includes(lang === "ar" ? "يصلك عليه رمزك وخطوات الدفع" : "vous y recevez votre code et les étapes du paiement")); }
    const requis = ["nom", "telephone", "email", "conditions"].every(n => f.querySelector(`[name="${n}"][required]`)) && /\S/.test(f.querySelector('[name="formule"]').value);
    let envois = 0, corps = null;
    const emails = [];   // demandes au service d'e-mail automatique (A.17), gardées à part des envois Formspree
    w.fetch = async (u, o) => { if (/api-email\.clicvia\.com/.test(u)) { emails.push([String(u), o]); return { ok: true }; } envois++; corps = o && o.body; return { ok: true, status: 200, json: async () => ({}) }; };
    const remplir = (nom, tel, email, cond) => { f.querySelector("[name=nom]").value = nom; f.querySelector("[name=telephone]").value = tel; f.querySelector("[name=email]").value = email; f.querySelector("[name=conditions]").checked = cond; };
    const envoyer = () => f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    for (const essai of [["", "24321390", "a@exemple.com", true], ["Client Test", "", "a@exemple.com", true], ["Client Test", "24321390", "", true], ["Client Test", "24321390", "a@exemple.com", false]]) { remplir(...essai); envoyer(); }
    check(`parcours commun${L} : formulaire à 5 champs obligatoires (nom, téléphone, e-mail, formule, conditions) : un seul manque = rien n'est envoyé, aucun code créé`,
      requis && envois === 0 && emails.length === 0 && !w.localStorage.getItem("pass-commande") && d.getElementById("apres-pass").hidden);
    remplir("Client Test", "+216 24 321 390", "client@exemple.com", true); envoyer();
    await attendre(() => !d.getElementById("apres-pass").hidden);
    const apres = d.getElementById("apres-pass"), code = (d.getElementById("commande-code") || {}).textContent || "";
    const ta = apres.textContent.replace(/\s+/g, " ");
    // lien WhatsApp lu tout de suite (les essais EMAIL_AUTO ci-dessous refont la page sans le nom, comme un retour sur la page)
    const wa = decodeURIComponent((apres.querySelector("a.btn-wa") || { href: "" }).href.split("?text=")[1] || "");
    check(`parcours commun${L} : après l'envoi, « Dernière étape » remplace le formulaire, code au bon format affiché en gros (dir=ltr)`,
      envois === 1 && f.hidden && !apres.hidden && FORMAT.test(code) && d.getElementById("commande-code").getAttribute("dir") === "ltr" && d.querySelector("#apres-pass .code-gros#commande-code"));
    // e-mail automatique EN SERVICE (25/11/2026) : la phrase « Vous le recevez aussi par e-mail » est AFFICHÉE
    const phraseEmail = [...apres.querySelectorAll(".commande-email")];
    const visibleP = el => { for (let e = el; e; e = e.parentElement) if (e.hidden || w.getComputedStyle(e).display === "none") return false; return true; };
    check(`parcours commun${L} : « ${lang === "ar" ? "يصلك أيضًا عبر البريد الإلكتروني" : "Vous le recevez aussi par e-mail"} » AFFICHÉ (e-mail automatique en service, EMAIL_AUTO = true)`,
      phraseEmail.length === 1 && visibleP(phraseEmail[0]) && phraseEmail[0].textContent.includes(lang === "ar" ? "يصلك أيضًا عبر البريد الإلكتروني." : "Vous le recevez aussi par e-mail.")
      && /emailAuto: true,/.test(lire("assets/pass-reglages.js")));
    { // UNE demande au service d'e-mail, en JSON, avec exactement les champs attendus par verifier() de worker.js (site « voiture »)
      const e = emails[0], j = e ? JSON.parse(e[1].body) : {};
      check(`e-mail automatique${L} : UNE demande à https://api-email.clicvia.com/inscription (POST, JSON) avec site voiture, langue ${lang}, nom, e-mail, CE code et la formule`,
        emails.length === 1 && e[0] === "https://api-email.clicvia.com/inscription" && e[1].method === "POST" && /application\/json/.test(e[1].headers["Content-Type"])
        && j.site === "voiture" && j.langue === lang && j.nom === "Client Test" && j.email === "client@exemple.com" && j.code === code
        && j.formule === "Pass Ma voiture - 9 DT - 12 mois" && !j.piege);
      emailsEnvoyes.push(j); }
    check(`parcours commun${L} : phrase « numéro de commande … motif du paiement » + filet de sécurité`, lang === "ar"
      ? ta.includes("هذا رقم طلبك: اكتبه في خانة سبب الدفع، يساعدنا على التعرّف على دفعتك.") && ta.includes("نسيت الرمز في سبب الدفع؟ لا بأس: أرسل الوصل على واتساب وسنجد طلبك.")
      : ta.includes("C'est votre numéro de commande : écrivez-le dans le motif du paiement, il nous sert à reconnaître votre paiement.") && ta.includes("Vous avez oublié le code dans le motif ? Ce n'est pas grave : envoyez quand même la preuve sur WhatsApp, nous retrouvons votre demande."));
    const etapes = [...apres.querySelectorAll(".paie-etapes > li")];
    check(`parcours commun${L} : étape de paiement commune en 3 étapes (D17, izi, Flouci, Wafacash, ${lang === "ar" ? "24321390 sans espaces" : "24 321 390"}), motif = le code`,
      etapes.length === 3 && ["D17", "izi", "Flouci", "Wafacash"].every(a => apres.querySelector(`a.btn-appli img[alt="${a}"]`)) && apres.querySelectorAll("details.aide-une").length === 2 && etapes[1].textContent.includes(lang === "ar" ? "24321390" : "24 321 390")
      && etapes[2].textContent.includes(code) && (lang === "ar" ? /سبب الدفع/.test(etapes[2].textContent) : /Motif/.test(etapes[2].textContent)));
    check(`parcours commun${L} : bouton « J'ai payé : envoyer la capture du reçu » pré-rempli « J'ai payé 9 DT… » AVEC le code, la formule et le NOM + « Sans capture… »`, (lang === "ar"
      ? wa === "دفعت 9 دنانير، وأرفق صورة الوصل لـأوتو موتو تونس — الرمز " + code + " — باقة سيارتك (12 شهرًا) — Client Test." : wa === "J'ai payé 9 DT, je joins la capture du paiement pour Auto Moto Tunisie — code " + code + " — Pass Ma voiture (12 mois) — Client Test.")
      && ta.includes(lang === "ar" ? "دفعت: أرسل صورة الوصل" : "J'ai payé : envoyer la capture du reçu")
      && ta.includes(lang === "ar" ? "بدون صورة الوصل وبدون وصول الدفع، لا تُفتح باقتك." : "Sans capture et sans paiement reçu, votre Pass n'est pas ouvert."));
    check(`parcours commun${L} : le code part à Formspree (champ code, sujet, ligne pour_activer « … ; code: CODE »)`,
      corps && corps.get("code") === code && /code [A-Z2-9]{8}$/.test(corps.get("_subject")) && corps.get("pour_activer") === `action: paye ; site: voiture ; nom: Client Test ; telephone: 24321390 ; email: client@exemple.com ; code: ${code}`);
    let memo = {}; try { memo = JSON.parse(w.localStorage.getItem("pass-commande")); } catch (e) {}
    const tout = Object.keys(w.localStorage).map(k => w.localStorage.getItem(k)).join(" ");
    check(`parcours commun${L} : le téléphone garde « pass-commande » = { code, formule, date } SEULEMENT, aucune donnée personnelle dans localStorage`,
      Object.keys(memo).sort().join() === "code,date,formule" && memo.code === code && memo.date === "2026-10-09" && memo.formule === "Pass Ma voiture - 9 DT - 12 mois"
      && !/Client Test|24321390|24 321 390|client@exemple\.com/.test(tout));
    // retour sur la page : bandeau + étapes + WhatsApp, code essayé tout seul, pas encore activé = « En attente de votre paiement »
    const r = await page("pass/index.html", { lang, stockage: { "pass-commande": JSON.stringify(memo) }, avant: w2 => { Object.defineProperty(w2, "crypto", { value: webcrypto, configurable: true }); } });
    await attendre(() => /En attente|في انتظار/.test(r.d.getElementById("commande-statut").textContent));
    const ban = r.d.getElementById("commande-attente");
    check(`parcours commun${L} : retour sur la page = bandeau « commande en attente » (code + formule), « En attente de votre paiement », étapes et WhatsApp avec le code, « Nouvelle commande »`,
      !ban.hidden && ban.textContent.includes(code) && (lang === "ar" ? /طلبك في الانتظار/.test(ban.textContent) && /في انتظار دفعتك/.test(ban.textContent) : /Votre commande en attente :/.test(ban.textContent) && /En attente de votre paiement/.test(ban.textContent))
      && !r.d.getElementById("apres-pass").hidden && r.d.getElementById("pass-form").hidden && r.d.querySelector("#apres-pass a.btn-wa").href.includes(code) && !decodeURIComponent(r.d.querySelector("#apres-pass a.btn-wa").href).includes("Client Test") && r.d.getElementById("commande-nouvelle") && !r.w.eval("passActif()"));
    r.d.getElementById("commande-nouvelle").click();
    check(`parcours commun${L} : « Nouvelle commande » efface la mémoire et rouvre le formulaire`, !r.w.localStorage.getItem("pass-commande") && !r.d.getElementById("pass-form").hidden && r.d.getElementById("apres-pass").hidden && r.d.getElementById("commande-attente").hidden);
  }
  // code de commande ACTIVÉ (empreinte publiée par le robot privé) : le Pass s'ouvre tout seul, la commande est effacée
  {
    const SEL = "sel-de-test", TOURS = 1000, LISTE = { sel: SEL, tours: TOURS, codes: [{ h: pbkdf2Sync("KQ7MX3PA", SEL, TOURS, 32, "sha256").toString("hex"), fin: futur }] };
    const r = await page("pass/index.html", { stockage: { "pass-commande": JSON.stringify({ code: "KQ7MX3PA", formule: "Pass Ma voiture - 9 DT - 12 mois", date: "2026-10-01" }) },
      avant: w2 => { Object.defineProperty(w2, "crypto", { value: webcrypto, configurable: true }); w2.fetch = async () => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(LISTE)) }); } });
    await attendre(() => !r.w.localStorage.getItem("pass-commande"));
    const garde = JSON.parse(r.w.localStorage.getItem("mv-pass-v1") || "{}");
    check("parcours commun : code de commande activé = Pass ouvert tout seul au retour (même vérification que « J'ai un code »), mémoire de la commande effacée",
      garde.code === "KQ7MX3PA" && garde.fin === futur && r.w.eval("passActif()") && !r.w.localStorage.getItem("pass-commande") && !r.d.getElementById("pass-etat").hidden
      && r.d.getElementById("commande-attente").hidden && !r.d.getElementById("pass-form").hidden && /Paiement reçu/.test(r.d.getElementById("code-status").textContent));
  }
  {
    const r = await page("pass/index.html", { stockage: { "pass-commande": JSON.stringify({ code: "KQ7MX3PA", formule: "x", date: "2026-08-09" }) } });
    check("parcours commun : commande gardée 60 jours au plus (au-delà : effacée, pas de bandeau)", !r.w.localStorage.getItem("pass-commande") && r.d.getElementById("commande-attente").hidden && !r.d.getElementById("pass-form").hidden);
    const r2 = await page("pass/index.html", { stockage: { "pass-commande": "{abîmé" } });
    check("parcours commun : mémoire abîmée = pas de plantage, formulaire normal", r2.js.length === 0 && !r2.d.getElementById("pass-form").hidden);
  }
  // textes : motif = le code de commande partout ; plus jamais « motif : nom et téléphone » ; l'étape 1 cite nom, téléphone WhatsApp et e-mail
  {
    const vieux = /motif[^.<]{0,80}(nom|téléphone)|(nom|téléphone)[^.<]{0,40}(pour|comme|en) motif|سبب الدفع[^.<]{0,40}(اسم|هاتف)|مع ذكر اسم|ذكر اسمك ورقم هاتفك|Nom et téléphone :/i, mal = [];
    for (const p of PAGES) if (vieux.test(lire(p))) mal.push(p);
    for (const fi of ["assets/pass.js", ...readdirSync(join(root, "tools/gabarits")).map(n => "tools/gabarits/" + n)]) if (vieux.test(lire(fi).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ""))) mal.push(fi);
    check(`parcours commun : plus aucun « motif : nom et téléphone » (pages FR + AR, gabarits, pass.js) ${mal}`, mal.length === 0);
    const txt = h => h.replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#39;/g, m => m === "&#39;" ? "'" : " ").replace(/[ ⁦-⁩]/g, " ").replace(/\s+/g, " ");
    const pf = txt(lire("pass/index.html")), pa = txt(lire("ar/pass/index.html")), cf = txt(lire("pass/conditions/index.html")), ca = txt(lire("ar/pass/conditions/index.html"));
    check("parcours commun : motif = code de commande sur la page du Pass, les conditions et « Comment fonctionne le site ? » (FR + AR) ; étape 1 = nom, téléphone WhatsApp et e-mail",
      pf.includes("(nom, téléphone WhatsApp et e-mail)") && pa.includes("الاسم وهاتف واتساب والبريد الإلكتروني") && /Motif : \(n° de commande\)/.test(pf) && /سبب الدفع: \(رقم الطلب\)/.test(pa)   /* 20/12/2026 : motif lu dans la « Dernière étape » (plus de bloc Paiement avant le formulaire) */
      && cf.includes("avec pour motif ce code de commande") && ca.includes("مع كتابة رمز الطلب في خانة سبب الدفع")
      && txt(lire("a-propos/index.html")).includes("à écrire comme motif du paiement") && txt(lire("ar/a-propos/index.html")).includes("تكتبه في خانة سبب الدفع")
      && cf.includes("12 mois à partir de l'activation du code"));
  }
  // e-mail automatique (A.17, 25/11/2026) : piège anti-robot rempli = rien n'est envoyé au service ; CSP qui permet l'envoi ;
  // JSON envoyé ACCEPTÉ par le VRAI verifier() du Worker (projets-ahmed/outils communs/email-clients ; absent sur GitHub = vérification sautée)
  {
    const { w, d } = await page("pass/index.html");
    const emails = [];
    w.fetch = async (u, o) => { if (/api-email\.clicvia\.com/.test(u)) emails.push(o); return { ok: true, status: 200, json: async () => ({}) }; };
    const f = d.getElementById("pass-form");
    f.querySelector("[name=nom]").value = "Robot"; f.querySelector("[name=telephone]").value = "24321390"; f.querySelector("[name=email]").value = "r@exemple.com";
    f.querySelector("[name=conditions]").checked = true; f.querySelector("[name=_gotcha]").value = "spam";
    f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    await new Promise(r => setTimeout(r, 20));
    check("e-mail automatique : piège anti-robot rempli = AUCUNE demande au service d'e-mail", emails.length === 0);
    const csp = h => /connect-src[^;"]*https:\/\/api-email\.clicvia\.com/.test(h);
    check("CSP des pages pass/ et ar/pass/ : connect-src autorise https://api-email.clicvia.com (sinon le navigateur bloque l'e-mail automatique)",
      csp(lire("pass/index.html")) && csp(lire("ar/pass/index.html")));
    const dossier = join(root, "..", "..", "projets-ahmed", "outils communs", "email-clients"), autre = "/home/user/projets-ahmed/outils communs/email-clients";
    const ec = existsSync(join(dossier, "worker.js")) ? dossier : existsSync(join(autre, "worker.js")) ? autre : "";
    if (!ec) console.log("  (vérification par le vrai verifier() du Worker sautée : projets-ahmed absent, normal sur GitHub)");
    else {
      const { writeFileSync, mkdtempSync } = await import("fs"), { tmpdir } = await import("os"), { pathToFileURL } = await import("url");
      const wk = readFileSync(join(ec, "worker.js"), "utf8").replace("/*SITES_ICI*/ {}", readFileSync(join(ec, "sites.json"), "utf8").trim());
      const fic = join(mkdtempSync(join(tmpdir(), "email-")), "worker.mjs"); writeFileSync(fic, wk);
      const W = await import(pathToFileURL(fic).href);
      const res = emailsEnvoyes.map(j => W.verifier(j, "https://voiture.clicvia.com"));
      check(`e-mail automatique : le JSON envoyé (FR et AR) est ACCEPTÉ par le vrai verifier() du Worker (site voiture) ${res.map(r => r.erreur || "ok")}`,
        emailsEnvoyes.length === 2 && res.every(r => r.d && r.d.cle === "voiture") && res[0].d.langue === "fr" && res[1].d.langue === "ar"
        && res.every((r, i) => r.d.code === emailsEnvoyes[i].code && r.d.prix === 9));
    }
  }
}

// ---- 9. bouton Partager et pied de page sur TOUTES les pages (règle commune)
{
  const manque = [];
  for (const p of PAGES.filter(x => !x.startsWith("ar/"))) {      // chaque page en français, puis sa version arabe (ar/…)
    const { d } = await page(p);
    if (d.querySelectorAll("header .partager").length !== 1) manque.push(p + " partager");
    if (!d.querySelector('footer a[href$="#avis"]')) manque.push(p + " votre avis");
    if (!d.querySelector('#pied a[href="https://auto-ecoles.clicvia.com/"]') || !d.querySelector('#pied a[href="https://code.clicvia.com/"]')) manque.push(p + " liens sites");   // 03/12/2026 : au pied, plus dans le menu
    // 17/11/2026 : liens vers les pages communes « Confidentialité » et « Conditions d'utilisation » de clicvia.com, dans la langue de la page
    const lien = (dd, u, t) => [...dd.querySelectorAll("footer nav a")].some(a => a.getAttribute("href") === u && a.textContent.trim() === t);
    if (!lien(d, "https://clicvia.com/confidentialite/", "Confidentialité") || !lien(d, "https://clicvia.com/conditions/", "Conditions d'utilisation")) manque.push(p + " confidentialité/conditions (fr)");
    const da = (await page(p, { lang: "ar" })).d;
    if (da.documentElement.lang !== "ar" || !lien(da, "https://clicvia.com/ar/confidentialite/", "الخصوصية") || !lien(da, "https://clicvia.com/ar/conditions/", "شروط الاستعمال")) manque.push(p + " confidentialité/conditions (ar)");
  }
  check(`toutes les pages : bouton Partager dans l'en-tête, « Votre avis » au pied, liens Code de la route et Auto-écoles, liens Confidentialité / Conditions d'utilisation (fr + ar) ${manque.join(" | ")}`, !manque.length);
}
// Page 404 commune (17/11/2026, règle commune § 58 point 14 ; modèle : outils communs/page-404 de projets-ahmed) : sinon GitHub montre sa page anglaise
check("page 404 commune à la racine publiée : 404.html (nom du site, couleur) + 404.js qui cherche la page (« Recherche de la page »)",
  existsSync(join(root, "404.html")) && existsSync(join(root, "404.js")) && lire("404.html").includes("<title>Page introuvable — Auto Moto Tunisie</title>")
  && lire("404.html").includes('<script src="/404.js"></script>') && lire("404.js").includes("Recherche de la page"));
check("À propos : la page introuvable et les liens Confidentialité / Conditions sont expliqués (FR + AR)", lire("a-propos/index.html").includes("Page introuvable, confidentialité, conditions") && lire("ar/a-propos/index.html").includes("صفحة غير موجودة، الخصوصية، الشروط"));

// ---- 25/11/2026 (décision d'Ahmed : amener vers le Pass, PAS de gratuité) : un seul nom « Pass Ma voiture » / « باقة سيارتك » (V.1),
//      encadré « Vous avez plusieurs voitures ? » sur vignette/ et visite-technique/ (V.2), clics vers pass/ comptés (/ma-voiture-tunisie/clic/<nom>)
{
  const anciens = /Pass Rappels|باقة التذكير|باقة سيارتي(?!ك)/;
  const ou = [...PAGES, "assets/page.js", "assets/pass.js", "assets/accueil.js", "assets/carnet.js", "assets/pass-reglages.js", ...readdirSync(join(root, "tools/gabarits")).map(f => "tools/gabarits/" + f)]
    .filter(f => existsSync(join(root, f)) && anciens.test(f.startsWith("assets/page.js") ? lire(f).replace(/\/\/[^\n]*/g, "") : lire(f)));
  check("un seul nom pour l'offre : « Pass Ma voiture » / « باقة سيارتك » partout (plus jamais « Pass Rappels », « باقة التذكير » ni « باقة سيارتي »)" + (ou.length ? " — " + ou.slice(0, 4).join(", ") : ""), !ou.length);
  for (const lang of ["fr", "ar"]) {
    const { d, js } = await page("pass/index.html", { lang }), e = d.querySelector(".entete-pass .long"), p = d.querySelector('#pied a[data-clic="pass-pied"]');
    const nom = lang === "fr" ? "Pass Ma voiture" : "باقة سيارتك";
    check(`${lang} : bouton de l'en-tête des pages du Pass et lien du pied de page = « ${nom} » (clics « pass-entete » / « pass-pied »)`,
      !js.length && e && e.textContent.trim() === nom && e.closest("a").getAttribute("data-clic") === "pass-entete" && p && p.textContent.trim() === nom && /pass\/$/.test(p.getAttribute("href")));
  }
  { const { d } = await page("vignette/index.html");
    check("en-tête : pas de bouton du Pass hors des pages du Pass (accueil, vignette : décision d'Ahmed)", !d.querySelector(".entete-pass") && !(lire("index.html").match(/class="entete-pass/))); }
  // V.2 : encadré sur vignette/ et visite-technique/, FR + ar/ ; 28/11/2026 : aussi carburant/ et achat-vente/ (texte propre à chaque page)
  const enc = h => (h.match(/<!--encadre-pass-->([\s\S]*?)<!--\/encadre-pass-->/) || [])[1] || "";
  const ko = [];
  const PLUS = [/Vous avez plusieurs voitures \? Rappels pour 3 voitures et carnet des dépenses : Pass Ma voiture, 9 DT par an\./, /لديك أكثر من سيارة؟ تذكيرات لـ 3 سيارات ودفتر المصاريف: باقة سيارتك، 9 د في السنة\./];
  const ENCADRES = [["vignette/", "pass-vignette", ...PLUS], ["visite-technique/", "pass-visite", ...PLUS],
    ["carburant/", "pass-carburant", /Suivez vos pleins et toutes vos dépenses de voiture dans le carnet des dépenses : Pass Ma voiture, 9 DT par an\./, /تابع تعبئاتك وكل مصاريف سيارتك في دفتر المصاريف: باقة سيارتك، 9 د في السنة\./],
    ["achat-vente/", "pass-achat-vente", /Vous changez de voiture ou en avez plusieurs \? Rappels pour 3 voitures et carnet des dépenses : Pass Ma voiture, 9 DT par an\./, /تغيّر سيارتك أو لديك أكثر من سيارة؟ تذكيرات لـ 3 سيارات ودفتر المصاريف: باقة سيارتك، 9 د في السنة\./]];
  for (const [ch, clic, reFr, reAr] of ENCADRES) for (const pref of ["", "ar/"]) {
    const h = lire(pref + ch + "index.html"), e = enc(h), t = e.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/[ ⁦-⁩]/g, " ").replace(/\s+/g, " ");
    const bon = pref ? reAr.test(t) && !/[A-Za-z]{3,}/.test(t)
      : reFr.test(t) && !/[؀-ۿ]/.test(t);
    const a = e.match(/<a class="btn-pass-grand" id="encadre-btn" href="([^"]*)" data-clic="([a-z0-9-]+)">/) || [];
    if (!bon || a[1] !== "../pass/" || a[2] !== clic || (h.match(/id="encadre-pass"/g) || []).length !== 1 || /gratuit|offert|essai|مجان|تجربة/i.test(t)) ko.push(pref + ch);
  }
  check("encadré du Pass Ma voiture (texte lié à la page, 3 voitures + carnet, 9 DT par an) sur vignette/, visite-technique/, carburant/ et achat-vente/ (FR + ar/), vrai bouton vers pass/, clic compté, aucune gratuité" + (ko.length ? " — " + ko.join(", ") : ""), !ko.length);
  // C.1 : clics comptés (faux GoatCounter) ; sans GoatCounter (bloqué) : rien, aucune erreur
  const essai = async (chemin, lang, sel, nom, { stockage, avantClic } = {}) => {
    for (const gc of [true, false]) {
      const { w, d, js } = await page(chemin, { lang, stockage }), comptes = [];
      if (gc) w.goatcounter.count = o => comptes.push(o); else delete w.goatcounter.count;
      if (avantClic) avantClic(d);
      comptes.length = 0;   // (l'accueil compte déjà « pass-bloque/voitures » à l'ouverture de l'encart : seul le clic compte ici)
      const a = d.querySelector(sel);
      if (a) { a.addEventListener("click", e => e.preventDefault()); a.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true })); }
      check(gc ? `clic compté (faux GoatCounter) ${lang} ${chemin} ${sel} → événement « /ma-voiture-tunisie/clic/${nom} »` : `sans GoatCounter (bloqué) ${lang} ${chemin} ${sel} : aucun compte, aucune erreur`,
        !!a && !js.length && (gc ? comptes.length === 1 && comptes[0].path === "/ma-voiture-tunisie/clic/" + nom && comptes[0].event === true && !!comptes[0].title : !comptes.length));
    }
  };
  await essai("vignette/index.html", "fr", "#encadre-btn", "pass-vignette");
  await essai("visite-technique/index.html", "ar", "#encadre-btn", "pass-visite");
  for (const lang of ["fr", "ar"]) { await essai("carburant/index.html", lang, "#encadre-btn", "pass-carburant"); await essai("achat-vente/index.html", lang, "#encadre-btn", "pass-achat-vente"); }
  await essai("carburant/index.html", "fr", '#pied a[data-clic="pass-pied"]', "pass-pied");
  await essai("entretien/index.html", "ar", "#carnet-encart .btn-pass-grand", "pass-entretien", { stockage: { "mv-voitures-v1": VOITURE } });
  await essai(ACC, "fr", "#encart-voitures .btn-pass-grand", "pass-2e-voiture", { stockage: { "mv-voitures-v1": VOITURE }, avantClic: d => clic(d, "#ajouter-voiture") });
  check("rappel de fin du Pass : « Renouveler mon Pass » compté (« pass-rappel »)", /pass\/#offre" data-clic="pass-rappel">/.test(lire("assets/pass.js")));
}
// 25/10/2026 (RÈGLE d'Ahmed, règle commune § 44 : « la page Comment fonctionne le site doit être mise à jour chaque fois qu'on modifie le site ») :
// chaque fonction visible du site (repère dans le code ou les pages) doit être expliquée dans a-propos/ (gabarit tools/gabarits/a-propos.html) ; nouvelle fonction = une ligne ici + son explication FR + AR
{ const brut = lireSource("a-propos/index.html"), ap = brut.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/[\u00a0\u2066-\u2069]/g, " ").replace(/\s+/g, " ");
  const acc = lireSource(ACC), js = ["page.js", "pass.js", "accueil.js", "agenda.js", "carnet.js", "echeances.js"].map(f => existsSync(join(root, "assets", f)) ? lire("assets/" + f) : "").join("\n");
  const FONCTIONS = [
    ["publier une annonce avec photos (deposer/)", existsSync(join(root, "deposer/index.html")), /Publier mon annonce : gratuit et sans compte[^.]*4 photos au plus/],
    ["affiche « À vendre / À louer » (deposer/)", existsSync(join(root, "assets/panneau.js")), /Votre affiche « À vendre » ou « À louer » \(feuille A4, avec QR code, sans prix\)/],
    ["accueil : les annonces juste après la recherche (01/01/2027)", /class="liste-repli"/.test(lire("index.html")), /Sur l'accueil, elles sont juste sous les annonces, qui arrivent tout de suite après la recherche/],
    ["alerte « nouvelles annonces » Telegram", /const ROBOT = "\w+"/.test(lire("assets/alerte.js")), /Alerte nouvelles annonces/],
    ["compteur d'appareils du Pass (COMPTEUR.TOUS)", /PassCommun\.compteur/.test(lire("assets/pass.js")), /Un Pass, 2 appareils : un code du Pass Ma voiture s'ouvre sur 2 appareils au plus/],
    ["Mes échéances (accueil)", /Mes prochaines échéances/.test(acc), /Mes échéances \(page « Mes échéances », dans le menu\) : remplissez la fiche de votre voiture/],
    ["rappels .ics dans l'agenda", /\.ics|text\/calendar/.test(js), /Rappels dans l'agenda : un fichier « \.ics »/],
    ["rappels Telegram du Pass (27/12/2026)", /function lienRappels/.test(js), /Rappels sur Telegram \(avec le Pass\)[\s\S]{0,260}15 jours, 7 jours et 1 jour avant[\s\S]*sauf si vous activez les rappels Telegram du Pass/],
    ["vignette", existsSync(join(root, "vignette/index.html")), /Vignette : le barème, la date limite/],
    ["visite technique + rendez-vous ATTT", /Prendre rendez-vous/.test(lire("visite-technique/index.html")), /Visite technique : le prix, la prochaine date et le bouton « Prendre rendez-vous »/],
    ["carburant et coût d'un trajet", existsSync(join(root, "carburant/index.html")), /Carburant : les prix officiels et le coût d'un trajet/],
    ["acheter ou vendre (mutation, Documents, Douane, crédit)", existsSync(join(root, "achat-vente/index.html")), /Acheter ou vendre : les frais de mutation[^.]*Douane[^.]*crédit/],
    ["entretien et carnet exportable", /exporterCarnet/.test(js), /Entretien et carnet des dépenses : repères d'entretien, et un carnet[^.]*exporter/],
    ["nos autres sites gratuits", /Gratuit aussi sur nos sites/.test(acc), /Nos autres sites gratuits : Code de la route, Auto-écoles/],
    ["langue FR / AR", /class="langue"/.test(js), /Français \/ arabe : le bouton de langue/],
    ["une adresse par langue (ar/)", existsSync(join(root, "ar/index.html")) && /autreLangue/.test(js), /Une adresse par langue : chaque page existe en français et en arabe \(voiture\.clicvia\.com\/ar\//],
    ["bouton Partager", /class="partager"/.test(js), /Partager : le bouton rond/],
    ["Votre avis", /id="avis"/.test(acc), /Votre avis : un formulaire/],
    ["installation et hors connexion", existsSync(join(root, "sw.js")), /Installer sur le téléphone/],
    ["vidéo de présentation", existsSync(join(root, "video/index.html")), /Vidéo de présentation : courte vidéo/],
    ["une voiture gratuite et Pass Ma voiture (prix, 3 voitures, code)", existsSync(join(root, "pass/index.html")), /une voiture avec ses rappels[\s\S]*Pass Ma voiture \(payant, 9 DT pour 12 mois\) ajoute jusqu'à 3 voitures[\s\S]*code/],
    ["encadré du Pass Ma voiture sur vignette, visite technique, carburant et achat-vente, clics comptés (25/11 et 28/11/2026)", /id="encadre-pass"/.test(lire("carburant/index.html")) && /id="encadre-pass"/.test(lire("achat-vente/index.html")) && /clic\//.test(js), /Pass Ma voiture sur les pages vignette, visite technique, carburant et achat-vente : un encadré lié à la page \(« Vous avez plusieurs voitures \? »[\s\S]{0,120}« Suivez vos pleins et toutes vos dépenses » sur le carburant, « Vous changez de voiture ou en avez plusieurs \? » sur l'achat-vente\)[\s\S]{0,200}Les clics vers la page du Pass sont comptés, sans savoir qui clique/],
    ["e-mail de confirmation automatique (A.17, 25/11/2026)", /const EMAIL_AUTO = true;/.test(js), /E-mail de confirmation : dans la minute qui suit, vous recevez aussi tout cela par e-mail[\s\S]*Resend/],
    ["rappel de fin du Pass", /afficherRappel/.test(js), /avant la fin du Pass, un bandeau vous prévient/],
    ["code de commande au formulaire = motif du paiement, reconnu tout seul (parcours commun du Pass, 25/11/2026)", /pass-commande/.test(js), /le formulaire vous donne aussitôt votre code de commande, à écrire comme motif du paiement[^.]*la page du Pass le reconnaît toute seule/],
    ["vie privée", true, /Vos voitures, vos dates et vos dépenses sont gardées dans votre téléphone/],
    ["mises à jour automatiques", existsSync(join(root, "tools/surveillance.py")), /Un robot surveille chaque jour les annonces officielles/],
    ["site indépendant", true, /Ce site est indépendant/],
    ["annonces de véhicules (VO.2, 02/12/2026)", existsSync(join(root, "assets/annonces.js")), /Annonces de véhicules : voitures, motos[\s\S]*robots\.txt respecté/],
    ["panneau complet des filtres (étude § 3, 03/12/2026)", existsSync(join(root, "tools/panneau-filtres.html")), /puissance fiscale, places, portes, couleur[\s\S]*première main, régime FCR, équipements[\s\S]*critères sans objet sont masqués selon la catégorie[\s\S]*puces au-dessus de la liste/],
    ["IA du prix en 5 niveaux (VO.3)", existsSync(join(root, "assets/annonces.js")), /Avis de prix \(IA du prix\) : chaque annonce est comparée à au moins 3 annonces[\s\S]*29 999 km/],
    ["annonces à prix aberrant écartées (décision d'Ahmed, 03/12/2026)", existsSync(join(root, "donnees/annonces-ecartees.json")), /Annonces à prix impossible écartées : une annonce dont le prix ne peut pas être celui du véhicule[\s\S]*bouche-trou[\s\S]*leasing, acompte ou mensualité/],
    ["prix du marché (VO.6)", existsSync(join(root, "marche/index.html")), /Prix du marché : les modèles les plus présents/],
    ["location, neuf, pièces (VO.5, VO.8, VO.10)", existsSync(join(root, "location/index.html")), /Location, prix du neuf, pièces et garages/],
    ["prix du neuf : logos, mêmes filtres sur place que les annonces, photo sinon logo (03/12/2026)", existsSync(join(root, "assets/neuf.js")), /logos des marques[\s\S]{0,200}photo du modèle quand il y en a une, sinon le logo\) avec les mêmes filtres sur place que les annonces[\s\S]*autonomie des électriques, garantie et équipements[\s\S]*« Voir les N versions »/],
    ["filtres sur place comme l'Immobilier, sans fenêtre (03/12/2026)", /plus-filtres/.test(readFileSync(join(root, "index.html"), "utf8")), /Filtres sur place, comme sur notre site Immobilier[\s\S]*« \+ Plus de filtres » qui s'ouvre dans la page[\s\S]*aucune fenêtre ne s'ouvre/],
    ["exemple animé dans la barre de recherche + mot de catégorie (03/12/2026)", existsSync(join(root, "assets/recherche-exemples.js")), /une phrase d'exemple s'écrit toute seule[\s\S]{0,200}un mot de catégorie tapé/],
    ["classements, hausses et prix par gouvernorat PAR CATÉGORIE (03/12/2026)", /class="bloc-cat" data-cat="piece"/.test(readFileSync(join(root, "index.html"), "utf8")), /Ces trois parties suivent la catégorie choisie[\s\S]*pour Pièces, les types de pièces qui ont le plus d'annonces[\s\S]*jamais un chiffre inventé/],
    ["« Neuf » des annonces = page Voitures neuves (06/12/2026)", /window\.adresseNeuf/.test(readFileSync(join(root, "assets/annonces.js"), "utf8")), /« Neuf » dans la recherche des annonces[\s\S]*le résultat est exactement celui de cette page[\s\S]*« Les deux » montre les annonces avec un lien vers les prix du neuf/],
    ["éditeur Clicvia (données pour Google, 22/11/2026)", /clicvia\.com\/#organisation/.test(acc), /Publié par Clicvia/]];
  const manque = FONCTIONS.filter(([, sur, re]) => sur && !re.test(ap)).map(([n]) => n);
  check(`page « Comment fonctionne le site ? » à jour : titre et chaque fonction du site expliquée (${FONCTIONS.length} fonctions)` + (manque.length ? " — manque : " + manque.join(", ") : ""),
    manque.length === 0 && /<h1>[^]*?Comment fonctionne le site \?[^]*?كيف يعمل الموقع؟[^]*?<\/h1>/.test(brut)
    && /a-propos\/">\$\{T\("Comment fonctionne le site \?"/.test(lire("assets/page.js")) && /id="lien-fonctionnement"/.test(acc)); }


// ---- UNE ADRESSE PAR LANGUE (21/11/2026, règle commune § 8 point 9 : « une adresse par langue, jamais seulement ?lang= ») ----
// sources bilingues (tools/gabarits/, tools/sources/index.html) -> <chemin>/index.html (français seul) + ar/<chemin>/index.html (arabe seul)
{
  const chemins = ["", "vignette/", "visite-technique/", "carburant/", "achat-vente/", "entretien/", "pass/", "pass/conditions/", "a-propos/"];
  check("une adresse par langue : chaque page publique a sa version arabe ar/…, et aucune page arabe sans page française",
    chemins.every(c => existsSync(join(root, "ar", c, "index.html"))) && PAGES.filter(p => p.startsWith("ar/")).every(p => existsSync(join(root, p.slice(3)))));
  // pages fabriquées à jour (sinon on a modifié une page à la main au lieu de sa source)
  let aJour = false, sortie = "";
  for (const py of [process.env.PYTHON, "python3", "python"].filter(Boolean)) {
    try { sortie = execSync(`${py} tools/construire.py --verifier`, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); aJour = true; break; }
    catch (e) { sortie = (e.stdout || "") + (e.stderr || ""); if (/ÉCHEC/.test(sortie)) break; }
  }
  check(`une adresse par langue : pages fabriquées à jour (python tools/construire.py --verifier) ${aJour ? "" : sortie.trim()}`, aJour);
  const tete = h => [...h.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(m => m[1] + "=" + m[2]).sort().join(" ");
  const mal = [], titresAr = new Map();
  for (const c of chemins) {
    const fr = lire(c + "index.html"), ar = lire("ar/" + c + "index.html");
    const attendu = [`ar=${BASE}ar/${c}`, `fr=${BASE}${c}`, `x-default=${BASE}${c}`].sort().join(" ");
    if (!/<html lang="fr" dir="ltr"[^>]*data-langue-fixe="fr"/.test(fr) || /data-l="ar"/.test(fr)) mal.push(c + " : page française pas seule");
    if (!/<html lang="ar" dir="rtl"[^>]*data-langue-fixe="ar"/.test(ar) || /data-l="fr"/.test(ar)) mal.push(c + " : page arabe pas seule");
    if (/[؀-ۿ]/.test((fr.match(/<title>([^<]*)<\/title>/) || [])[1] + (fr.match(/name="description" content="([^"]*)"/) || [])[1])) mal.push(c + " : titre ou description française avec de l'arabe");
    if (tete(fr) !== attendu || tete(ar) !== attendu) mal.push(c + " : hreflang fr / ar / x-default pas réciproques");
    if (!fr.includes(`<link rel="canonical" href="${BASE}${c}">`) || !ar.includes(`<link rel="canonical" href="${BASE}ar/${c}">`)) mal.push(c + " : canonical");
    if (!fr.includes(`<meta property="og:url" content="${BASE}${c}">`) || !ar.includes(`<meta property="og:url" content="${BASE}ar/${c}">`)) mal.push(c + " : og:url");
    if (!fr.includes('<meta property="og:locale" content="fr_FR">') || !ar.includes('<meta property="og:locale" content="ar_AR">')) mal.push(c + " : og:locale");
    if (/ld\+json/.test(ar)) mal.push(c + " : FAQ Google française sur la page arabe");
    const t = (ar.match(/<title>([^<]*)<\/title>/) || [])[1] || "", de = (ar.match(/name="description" content="([^"]*)"/) || [])[1] || "";
    if (!/[؀-ۿ]/.test(t) || t.length < 10 || t.length > 70) mal.push(c + ` : titre arabe (${t.length})`);
    if (!/[؀-ۿ]/.test(de) || de.length < 40 || de.length > 170) mal.push(c + ` : description arabe (${de.length})`);
    if (titresAr.has(t)) mal.push(c + " : même titre arabe que " + titresAr.get(t)); titresAr.set(t, c);
    // liens relatifs de la page arabe : fichiers à la racine, pages dans ar/ ; tout doit exister
    // (LANGUES.LIENS 10/12/2026 : seul le lien <a hreflang="fr"> « هذه الصفحة بالفرنسية » mène volontairement à la page française)
    for (const m of ar.replace(/<p class="autre-langue wrap"><a href="[^"]*" hreflang="fr" rel="alternate">[^<]*<\/a><\/p>/, "").matchAll(/\b(?:href|src)="(?![a-z]+:|\/\/|#|\?)([^"#?]*)[^"]*"/g)) {
      const cible = join(root, "ar", c, m[1]);
      if (!existsSync(cible) || (statSync(cible).isDirectory() && !existsSync(join(cible, "index.html")))) mal.push(c + " : lien mort " + m[1]);
      else if (/\/$|^\.\.\/$|^$/.test(m[1]) && !cible.startsWith(join(root, "ar")) && !/video\/$/.test(m[1])) mal.push(c + " : la page arabe mène vers une page française " + m[1]);
    }
  }
  check(`une adresse par langue : chaque page en français seul ET en arabe seul (lang, dir), hreflang réciproques, canonical, og:url, og:locale, titres arabes uniques <= 70, liens valides ${mal.join(" | ")}`, mal.length === 0);
  const locs = [...lire("sitemap.xml").matchAll(/<loc>https:\/\/voiture\.clicvia\.com\/([^<]*)<\/loc>/g)].map(m => m[1]);
  check("plan du site : pages françaises ET arabes (ar/…) + video/", chemins.every(c => locs.includes(c) && locs.includes("ar/" + c)) && locs.includes("video/"));
  // menu et pied de la page arabe : liens vers les pages ARABES
  const wa = (await page("vignette/index.html", { lang: "ar" })).d;
  const liensAr = [...wa.querySelectorAll("#entete nav.menu a:not(.menu-annuaire), #pied nav a")].map(a => a.href).filter(h => h.startsWith(BASE));
  check("page arabe : menu et pied de page mènent aux pages arabes (ar/…), logo -> ar/", liensAr.length >= 12 && liensAr.every(h => h.startsWith(BASE + "ar/")) && wa.querySelector("#entete a.logo").href === BASE + "ar/");
  const wf = (await page("vignette/index.html")).d;
  check("page française : menu et pied de page restent en français", [...wf.querySelectorAll("#entete nav.menu a:not(.menu-annuaire), #pied nav a")].map(a => a.href).filter(h => h.startsWith(BASE)).every(h => !h.startsWith(BASE + "ar/")));
  // bouton de langue et renvoi d'un ancien lien « ?lang=ar » : vers l'autre adresse (mêmes paramètres, même ancre)
  async function avecRenvoi(chemin, suite, referrer, stockage = {}) {
    const dossier = dirname(chemin), allers = [];
    const html = lire(chemin).replace(/<script[^>]*gc\.zgo\.at[^>]*><\/script>/, "")
      .replace(/<script( defer)? src="((?:\.\.\/)*assets\/[^"?]+)(\?[^"]*)?"( defer)?><\/script>/g, (_, d, f) => `<script>${lire(join(dossier, f).replace(/\\/g, "/"))}</script>`);
    const dom = new JSDOM(html, { url: BASE + chemin.replace(/index\.html$/, "") + suite, referrer, runScripts: "dangerously", pretendToBeVisual: true,
      virtualConsole: new VirtualConsole(), beforeParse(w) { w.allerVers = u => allers.push(new URL(u, w.location.href).href); for (const [k, v] of Object.entries(stockage)) w.localStorage.setItem(k, v); w.scrollTo = () => {}; } });
    await new Promise(ok => setTimeout(ok, 60));
    return { w: dom.window, allers };
  }
  let r = await avecRenvoi("vignette/index.html", "?lang=ar#bareme");
  check("ancien lien vignette/?lang=ar#bareme -> renvoyé vers ar/vignette/#bareme", r.allers.length === 1 && r.allers[0] === BASE + "ar/vignette/#bareme");
  r = await avecRenvoi("ar/carburant/index.html", "?x=1");
  check("page arabe ouverte directement (lien partagé, Google) : aucun renvoi, page en arabe", r.allers.length === 0 && r.w.document.documentElement.lang === "ar");
  r.w.document.querySelector("#entete a.langue").click();
  check("bouton de langue de la page arabe -> page française, mêmes paramètres", r.allers.length === 1 && r.allers[0] === BASE + "carburant/?x=1"
    && r.w.document.querySelector("#entete a.langue").textContent === "Fr");
  r = await avecRenvoi("index.html", "");
  r.w.document.querySelector("#entete a.langue").click();
  check("bouton de langue de l'accueil -> ar/", r.allers.length === 1 && r.allers[0] === BASE + "ar/");
  r = await avecRenvoi("pass/conditions/index.html", "", "https://www.google.com/", { langue: "ar" });
  check("page française venue de Google avec l'arabe gardé dans le téléphone : reste en français (jamais de bascule pour un lien extérieur)", r.allers.length === 0 && r.w.document.documentElement.lang === "fr");
  r = await avecRenvoi("pass/conditions/index.html", "", BASE + "ar/pass/", { langue: "ar" });
  check("page française ouverte depuis une page arabe du site (arabe gardé) -> renvoyée vers ar/pass/conditions/", r.allers.length === 1 && r.allers[0] === BASE + "ar/pass/conditions/");
  // calculs justes en arabe
  const { d: dv, js: jv } = await page("vignette/index.html", { lang: "ar" });
  check("page arabe de la vignette : exemple 6 CV essence → 130,000, date limite 05/03/2027, aucune erreur", jv.length === 0 && /130,000/.test(dv.getElementById("v-montant")?.textContent || dv.body.textContent)
    && /05\/03\/2027/.test(dv.body.textContent) && dv.documentElement.dir === "rtl");
  const { d: dc, js: jc } = await page("carburant/index.html", { lang: "ar" });
  const { d: dcf } = await page("carburant/index.html");
  const nombres = el => (el.textContent.match(/\d[\d  ]*,\d{3}/g) || []).join("|");
  check("page arabe du carburant : même coût de trajet qu'en français, aucune erreur", jc.length === 0 && nombres(dc.querySelector("main")) && nombres(dc.querySelector("main")) === nombres(dcf.querySelector("main")));
  const { d: dm, js: jm } = await page("achat-vente/index.html", { lang: "ar" });
  const { d: dmf } = await page("achat-vente/index.html");
  check("page arabe d'achat-vente : mêmes frais de mutation qu'en français, aucune erreur", jm.length === 0 && nombres(dm.querySelector("main")) === nombres(dmf.querySelector("main")) && /\d/.test(nombres(dm.querySelector("main"))));
  const { w: wi, d: di, js: ji } = await page(ACC, { lang: "ar", stockage: { "mv-voitures-v1": VOITURE } });
  const ics = wi.fabriquerIcs ? wi.fabriquerIcs([{ id: "x", date: new wi.Date("2027-03-05T12:00:00"), titre: "معلوم الجولان", description: "اختبار" }]) : "";
  check("accueil arabe (ar/) : échéances calculées (vignette 05/03/2027), fichier agenda valide, liens « كل التفاصيل » vers ar/…", ji.length === 0 && /05\/03\/2027/.test(di.getElementById("liste-echeances").textContent)
    && /DTSTART;VALUE=DATE:20270305/.test(ics) && [...di.querySelectorAll("#liste-echeances a.lien-ech")].every(a => a.href.startsWith(BASE + "ar/")));
  for (const lang of ["fr", "ar"]) {
    const { d: de } = await page("echeances/index.html", { lang, stockage: { "mv-voitures-v1": VOITURE } });
    const liens = [...de.querySelectorAll("#liste-echeances a.lien-ech")].map(a => a.href);
    const rac = BASE + (lang === "ar" ? "ar/" : "");
    check(`page ${lang} des échéances : liens « Tout savoir » vers la racine de la langue (jamais echeances/vignette/, 404)`, liens.length > 0 && liens.every(h => h.startsWith(rac) && !/echeances\//.test(h)));
  }
}

// VIS.3 point 4 (27/11/2026) : l'accueil (FR et AR) garde au moins 450 / 350 mots lisibles SANS JavaScript (hors en-tête, menu et pied) :
// Google le classait « explorée, non indexée » ; section « Les échéances de votre voiture en Tunisie » (faits sourcés du site)
for (const [f, min] of [[ACC, 450], ["ar/" + ACC, 350]]) {
  const s = readFileSync(join(root, f), "utf8").replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/g, " ")
    .replace(/<header[\s\S]*?<\/header>|<nav[\s\S]*?<\/nav>|<footer[\s\S]*?<\/footer>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const mots = s.split(" ").filter(Boolean).length;
  check(`${f} : ${mots} mots lisibles sans JavaScript (${min} au moins, pour Google et les IA) et section des échéances`, mots >= min && /class="carte essentiel"/.test(readFileSync(join(root, f), "utf8")));
}

// 03/12/2026 (reproche d'Ahmed : « nombre de places » manquait) : panneau complet de l'étude § 3 — un filtre places réduit la liste et
// le bouton « Voir N annonces » suit chaque choix ; un critère sans objet est masqué (motos : places, portes, carrosserie ; « Neuf » : km,
// année, vendeur) ; une puce par filtre actif, un toucher la retire. Données INVENTÉES (jamais le fichier du jour).
{
  const COLS = ["id", "src", "url", "titre", "cat", "tr", "etat", "marque", "modele", "annee", "km", "energie", "boite", "cv", "clim", "gouv", "deleg", "prix",
    "date", "photo", "est", "n", "nc", "ec", "pl", "po", "ca", "fl", "co", "px", "eq", "cc", "vd"];
  const L = (o) => COLS.map(c => o[c] === undefined ? null : o[c]);
  const base = { src: "s", url: "https://exemple.tn/a", tr: "vente", etat: "occasion", gouv: "tunis", date: "2026-12-02", fl: 0, eq: 0 };
  const FAUX = { maj: "2026-12-03", cols: COLS, a: [
    L({ ...base, id: "s:1", titre: "Dacia Lodgy", cat: "voiture", marque: "Dacia", modele: "Lodgy", annee: 2018, km: 90000, prix: 42000, pl: 7, ca: "mo", fl: 4, eq: 5, co: "bl", deleg: "La Marsa" }),
    L({ ...base, id: "s:2", titre: "Kia Rio", cat: "voiture", marque: "Kia", modele: "Rio", annee: 2020, km: 60000, prix: 45000, pl: 5, po: 5, ca: "ci", deleg: "Le Bardo" }),
    L({ ...base, id: "s:3", titre: "Clio 4", cat: "voiture", marque: "Renault", modele: "Clio", annee: 2017, km: 120000, prix: 33000, ca: "ci", gouv: "sfax", date: "2026-11-01" }),
    L({ ...base, id: "s:4", titre: "Nmax 125", cat: "moto", marque: "Yamaha", modele: "NMAX", annee: 2021, prix: 9000, ca: "sc", cc: 125 }),
    L({ ...base, id: "s:5", titre: "Scooter 50cc", cat: "moto", annee: 2019, prix: 2500, ca: "sc", cc: 50 })] };
  const avant = (w) => { w.fetch = async () => ({ ok: true, json: async () => JSON.parse(JSON.stringify(FAUX)) }); };
  const attendre = (ms = 40) => new Promise(r => setTimeout(r, ms));
  for (const lang of ["fr", "ar"]) {
    const { w, d, js } = await page("index.html", { lang, avant });
    const vu = (id) => { const e = d.getElementById(id); return !!e && !e.closest("[hidden]:not(#panneau)"); };
    // 03/12/2026 (Ahmed : « pourquoi le filtre ouvre une nouvelle fenêtre ? ») : filtres SUR PLACE comme l'Immobilier
    check(`filtres sur place ${lang} : pas de fenêtre, marque / modèle / prix / couleur visibles, le reste dans « + Plus de filtres », « Voir les annonces » dessous`,
      !d.querySelector('[role="dialog"]') && !d.getElementById("ouvre-filtres") && !d.getElementById("ouvre-filtres-haut") && !d.getElementById("f-marque").closest("details")
      && !d.getElementById("f-pmax").closest("details") && !d.getElementById("f-couleur").closest("details") && !!d.getElementById("f-places").closest("details#plus-filtres")
      && !!(d.getElementById("voir-n").compareDocumentPosition(d.getElementById("plus-filtres")) & 2) && d.getElementById("f-marque").options.length > 1);
    d.getElementById("panneau").dispatchEvent(new w.Event("focusin", { bubbles: true })); await attendre();
    const avantN = d.getElementById("voir-n").textContent;
    saisir(w, d.getElementById("f-places"), "7"); await attendre(5);
    const apresN = d.getElementById("voir-n").textContent;
    check(`panneau des filtres ${lang} : critères de l'étude présents (places, portes, carrosserie, puissance fiscale, couleur, équipements, première main, FCR, 4x4, populaire, prix à débattre, vendeur, date, délégation, cylindrée)`,
      ["f-places", "f-portes", "f-carro", "f-cv", "f-couleur", "f-eq-toit", "f-eq-gps", "f-eq-camera", "f-eq-cuir", "f-eq-jantes", "f-eq-radar", "f-1main", "f-fcr", "f-4x4", "f-pop", "f-px",
        "f-vendeur", "f-date", "f-deleg", "f-cc", "f-type-moto", "f-clim"].every(id => d.getElementById(id)));
    check(`panneau des filtres ${lang} : « 7 places » -> le bouton passe de 3 à 1 annonce à l'instant du choix`, /\b3\b/.test(avantN) && /\b1\b/.test(apresN) && !/\b3\b/.test(apresN));
    clic(d, "#voir-n"); await attendre();
    const cartes = d.querySelectorAll("#liste article.an").length, puce = d.querySelector('#puces button[data-retire="f-places"]');
    check(`panneau des filtres ${lang} : la liste n'a plus que la voiture de 7 places et une puce « ${puce ? puce.textContent : "?"} » est en haut de la liste`,
      cartes === 1 && /Lodgy/.test(d.getElementById("liste").textContent) && !!puce && /7/.test(puce.textContent) && !d.getElementById("puces").hidden
      && d.getElementById("nf").textContent === "1");
    puce.click(); await attendre();
    check(`panneau des filtres ${lang} : un toucher sur la puce retire le filtre (3 voitures, aucune puce, champ remis à zéro)`,
      d.querySelectorAll("#liste article.an").length === 3 && !d.querySelector("#puces button") && d.getElementById("puces").hidden && d.getElementById("f-places").value === "");
    check(`panneau des filtres ${lang} : voitures -> places, portes, carrosserie visibles ; type de moto et cylindrée masqués`,
      vu("f-places") && vu("f-portes") && vu("f-carro") && !vu("f-cc") && !vu("f-type-moto"));
    saisir(w, d.getElementById("f-portes"), "5");
    clic(d, '#cats button[data-cat="moto"]'); await attendre();
    check(`panneau des filtres ${lang} : motos -> places, portes, carrosserie, équipements masqués (et le filtre « portes » remis à zéro) ; cylindrée et type de moto visibles`,
      !vu("f-places") && !vu("f-portes") && !vu("f-carro") && !vu("f-eq-cuir") && d.getElementById("f-portes").value === "" && vu("f-cc") && vu("f-type-moto")
      && d.querySelectorAll("#liste article.an").length === 2);
    saisir(w, d.getElementById("f-cc"), "125"); clic(d, "#voir-n"); await attendre();
    check(`panneau des filtres ${lang} : cylindrée 51 à 125 cm³ -> la Nmax seule`, d.querySelectorAll("#liste article.an").length === 1 && /NMAX/.test(d.getElementById("liste").textContent));
    clic(d, '#etat button[data-etat="neuf"]'); await attendre();
    check(`panneau des filtres ${lang} : « Neuf » -> kilométrage, année et vendeur masqués`, !vu("f-kmax") && !vu("f-amin") && !vu("f-vendeur") && vu("f-px"));
    clic(d, '#cats button[data-cat="voiture"]'); clic(d, '#etat button[data-etat=""]'); await attendre();
    saisir(w, d.getElementById("f-gouv"), "tunis"); await attendre(5);
    check(`panneau des filtres ${lang} : la liste des délégations dépend du gouvernorat (Tunis : La Marsa, Le Bardo)`,
      vu("f-deleg") && [...d.getElementById("f-deleg").options].map(o => o.value).filter(Boolean).join("|") === "La Marsa|Le Bardo");
    d.getElementById("f-1main").checked = true; d.getElementById("f-1main").dispatchEvent(new w.Event("change", { bubbles: true }));
    saisir(w, d.getElementById("f-date"), "7"); clic(d, "#voir-n"); await attendre();
    check(`panneau des filtres ${lang} : première main + annonce de moins d'une semaine + Tunis -> la Lodgy seule, 3 puces, aucune erreur`,
      d.querySelectorAll("#liste article.an").length === 1 && d.querySelectorAll('#puces button:not([data-retire="*"])').length === 3 && js.length === 0);
    clic(d, '#puces button[data-retire="*"]'); await attendre();
    check(`filtres sur place ${lang} : la puce « Tout effacer » retire tout (3 voitures, aucune puce, champs vides)`,
      d.querySelectorAll("#liste article.an").length === 3 && d.getElementById("puces").hidden && d.getElementById("f-1main").checked === false && d.getElementById("f-gouv").value === "");
  }
}

// 06/12/2026 (Ahmed, capture : « X1 » + « Neuf » sur l'accueil ne donnait pas le résultat de « Voitures neuves ») : « Neuf » d'une
// recherche de voitures / utilitaires = EXACTEMENT les versions de neuf/ pour la même recherche (vraies données de donnees/neuf.json) ;
// motos, camions… (absents du catalogue) : « Neuf » reste sur les annonces et le dit ; « Les deux » : lien vers le neuf de la recherche.
{
  const COLS = ["id", "src", "url", "titre", "cat", "tr", "etat", "marque", "modele", "annee", "km", "prix", "date", "gouv"];
  const L = (o) => COLS.map(c => o[c] === undefined ? null : o[c]);
  const FAUX = { maj: "2026-12-05", cols: COLS, a: [
    L({ id: "s:1", src: "s", url: "https://exemple.tn/1", titre: "BMW X1 2019", cat: "voiture", tr: "vente", etat: "occasion", marque: "BMW", modele: "X1", annee: 2019, km: 80000, prix: 120000, date: "2026-12-04", gouv: "tunis" }),
    L({ id: "s:2", src: "s", url: "https://exemple.tn/2", titre: "Scooter neuf", cat: "moto", tr: "vente", etat: "neuf", annee: 2026, prix: 4000, date: "2026-12-04", gouv: "tunis" })] };
  const attendre = (ms = 40) => new Promise(r => setTimeout(r, ms));
  const NEUF = JSON.parse(readFileSync(join(root, "donnees/neuf.json"), "utf8"));
  const norme = (t) => (t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  const attendu = NEUF.versions.filter(v => norme(v.marque + " " + v.modele).includes("x1")).length;
  for (const lang of ["fr", "ar"]) {
    let va = null;
    const avant = (w) => { w.fetch = async () => ({ ok: true, json: async () => JSON.parse(JSON.stringify(FAUX)) }); w.allerVers = (u) => { va = u; }; };
    const { w, d, js } = await page("index.html", { lang, avant });
    d.getElementById("q").value = "X1";
    clic(d, '#cats button[data-cat="voiture"]'); await attendre();
    clic(d, '#etat button[data-etat="neuf"]'); await attendre();
    const cible = va ? new URL(va, w.location.href).href : "";
    check(`« Neuf » ${lang} (voitures, « X1 ») : ouvre la page Voitures neuves avec la recherche (${cible})`,
      cible === BASE + (lang === "ar" ? "ar/" : "") + "neuf/?q=X1" && js.length === 0);
    // la page neuf/ ouverte à cette adresse montre exactement les versions du catalogue pour « X1 »
    const brut = readFileSync(join(root, (lang === "ar" ? "ar/" : "") + "neuf/index.html"), "utf8");
    const dn = new JSDOM(brut.replace(/<script[^>]*src=[^>]*><\/script>/g, ""), { runScripts: "outside-only", url: cible || BASE + "neuf/" });
    const wn = dn.window; wn.HTMLElement.prototype.scrollIntoView = () => {};
    wn.fetch = () => Promise.resolve({ json: () => Promise.resolve(JSON.parse(JSON.stringify(NEUF))) });
    wn.eval(readFileSync(join(root, "assets/neuf.js"), "utf8")); await attendre(120);
    const vues = [...wn.document.querySelectorAll("#neuf-resultats .modele-neuf .versions li")].filter(li => !li.hidden && !li.closest(".modele-neuf").hidden && li.closest("#neuf-resultats")).length;
    check(`« Neuf » ${lang} : neuf/?q=X1 montre les ${attendu} versions « X1 » du catalogue (vu : ${vues}), comme la page Voitures neuves`,
      attendu > 0 && vues === attendu && !wn.document.getElementById("neuf-resultats").hidden && wn.document.getElementById("neuf-q").value === "X1");
    // 06/12/2026 : marque des annonces plus courte que celle du catalogue (« Mercedes » / « Mercedes-Benz ») : retrouvée quand même
    const dm = new JSDOM(brut.replace(/<script[^>]*src=[^>]*><\/script>/g, ""), { runScripts: "outside-only", url: BASE + (lang === "ar" ? "ar/" : "") + "neuf/?marque=mercedes" });
    dm.window.HTMLElement.prototype.scrollIntoView = () => {};
    dm.window.fetch = () => Promise.resolve({ json: () => Promise.resolve(JSON.parse(JSON.stringify(NEUF))) });
    dm.window.eval(readFileSync(join(root, "assets/neuf.js"), "utf8")); await attendre(120);
    check(`« Neuf » ${lang} : neuf/?marque=mercedes choisit « Mercedes-Benz » du catalogue`, dm.window.document.getElementById("n-marque").value === "mercedes-benz");
    // motos : pas dans le catalogue du neuf -> on reste, annonces « neuf » + phrase honnête
    va = null;
    clic(d, '#cats button[data-cat="moto"]'); await attendre();
    clic(d, '#etat button[data-etat="neuf"]'); await attendre();
    const ln = d.getElementById("lien-neuf");
    check(`« Neuf » ${lang} (motos) : pas de changement de page, la moto neuve et la phrase « pas de motos dans le catalogue du neuf »`,
      va === null && d.querySelectorAll("#liste article.an").length === 1 && !!ln && !ln.hidden && /(utilitaires|النفعية)/.test(ln.textContent));
    clic(d, '#cats button[data-cat="voiture"]'); clic(d, '#etat button[data-etat=""]'); await attendre();
    const a = d.querySelector("#lien-neuf a");
    check(`« Les deux » ${lang} : les annonces + un lien vers les prix du neuf de la même recherche`,
      !!a && /neuf\/(\?|$)/.test(a.getAttribute("href")) && !d.getElementById("lien-neuf").hidden);
  }
}

// 03/12/2026 (Ahmed) : « Les modèles qui ont le plus d'annonces », hausses et prix par gouvernorat suivent la catégorie choisie (Pièces =
// types de pièces, Motos = motos…), jamais le bloc des voitures pour une autre catégorie ; un mot de catégorie tapé choisit la catégorie
// (« moto yamaha », « partner utilitaire »). Données INVENTÉES pour la liste ; blocs = ceux écrits dans la page fabriquée.
{
  const COLS = ["id", "src", "url", "titre", "cat", "tr", "etat", "marque", "modele", "annee", "km", "prix", "gouv", "date", "tp"];
  const L = (o) => COLS.map(c => o[c] === undefined ? null : o[c]);
  const base = { src: "s", url: "https://exemple.tn/a", tr: "vente", etat: "occasion", gouv: "tunis", date: "2026-12-02" };
  const FAUX = { maj: "2026-12-03", cols: COLS, a: [
    L({ ...base, id: "c:1", titre: "Clio 4", cat: "voiture", marque: "Renault", modele: "Clio", annee: 2017, prix: 33000 }),
    L({ ...base, id: "c:2", titre: "Nmax 125", cat: "moto", marque: "Yamaha", modele: "NMAX", prix: 9000 }),
    L({ ...base, id: "c:3", titre: "Yamaha TMAX 560", cat: "moto", marque: "Yamaha", modele: "TMAX", prix: 39000 }),
    L({ ...base, id: "c:4", titre: "Vespa Primavera", cat: "moto", marque: "Vespa", modele: "Primavera", prix: 8000 }),
    L({ ...base, id: "c:5", titre: "Peugeot Partner 2015", cat: "utilitaire", marque: "Peugeot", modele: "Partner", annee: 2015, prix: 30000 }),
    L({ ...base, id: "c:6", titre: "Phare avant gauche Polo 7", cat: "piece", prix: 300, tp: "eclairage" }),
    L({ ...base, id: "c:7", titre: "Moteur 1.5 dci", cat: "piece", prix: 2000, tp: "moteur" })] };
  const avant = (w) => { w.fetch = async () => ({ ok: true, json: async () => JSON.parse(JSON.stringify(FAUX)) }); };
  const attendre = (ms = 40) => new Promise(r => setTimeout(r, ms));
  const visibles = (d) => [...d.querySelectorAll(".liste-repli .bloc-cat")].filter(b => !b.hidden).map(b => b.dataset.cat);
  const html = readFileSync(join(root, "index.html"), "utf8");
  check("accueil : boutons de catégorie tout en haut ; un bloc par catégorie (voiture, pièces, motos…) dans la phrase « Le plus proposé », le classement, les hausses ET les prix par gouvernorat ; seul celui des voitures visible sans script",
    ["voiture", "piece", "moto"].every(c => (html.match(new RegExp(`class="bloc-cat" data-cat="${c}"`, "g")) || []).length === 4)
    && (html.match(/class="bloc-cat" data-cat="voiture">/g) || []).length === 4 && !/class="bloc-cat" data-cat="piece">/.test(html)
    && html.indexOf('id="cats"') < html.indexOf('class="bloc-cat"') && html.indexOf('id="cats"') < html.indexOf('id="estimer"'));
  check("accueil : classement des pièces par TYPE (lien ?piece=…, sans logo de marque) et des motos par modèle (lien ?modele=…)",
    /<div class="bloc-cat" data-cat="piece" hidden><ol class="classement"><li><a class="tm" href="\?piece=[a-z]+"><span class="tm-nom">/.test(html)
    && /<div class="bloc-cat" data-cat="moto" hidden><ol class="classement"><li><a class="tm" href="\?modele=/.test(html));
  for (const lang of ["fr", "ar"]) {
    const { w, d, js } = await page("index.html", { lang, avant });
    const ok = [];
    for (const b of d.querySelectorAll("#cats button[data-cat]")) {
      b.click(); await attendre(5);
      const v = visibles(d), c = b.dataset.cat;
      ok.push((v.length === 3 && v.every(x => x === c)) || (!d.querySelector(`.bloc-cat[data-cat="${c}"]`) && v.every(x => x === "voiture")));
    }
    check(`blocs par catégorie ${lang} : chaque bouton de catégorie montre SON classement, SES hausses, SES prix par gouvernorat (${ok.length} catégories)`, ok.length >= 10 && ok.every(Boolean));
    clic(d, '#cats button[data-cat="piece"]'); await attendre();
    const titres = [...d.querySelectorAll("[data-pour]")].filter(x => !x.hidden).map(x => x.dataset.pour);
    check(`blocs par catégorie ${lang} : Pièces -> bloc des pièces, jamais celui des voitures ; titres « Les pièces qui ont le plus d'annonces »`,
      visibles(d).join() === "piece,piece,piece" && titres.length === 3 && titres.every(t => t === "piece"));
    const phr = [...d.querySelectorAll(".zone > .bloc-cat")].filter(b => !b.hidden);
    check(`phrase d'en-tête ${lang} : Pièces -> « La pièce la plus proposée » (type de pièce, lien ?piece=), sans nombre d'annonces`,
      phr.length === 1 && phr[0].dataset.cat === "piece" && /piece=/.test(phr[0].innerHTML) && !/\d+ annonces|\d+ إعلان/.test(phr[0].textContent));
    clic(d, '#cats button[data-cat="moto"]'); await attendre();
    check(`phrase d'en-tête ${lang} : Motos -> la moto la plus proposée (lien ?modele=)`,
      [...d.querySelectorAll(".zone > .bloc-cat")].filter(b => !b.hidden).map(b => b.dataset.cat).join() === "moto" && /modele=/.test(d.querySelector('.zone > .bloc-cat[data-cat="moto"]').innerHTML));
    check(`blocs par catégorie ${lang} : Motos -> bloc des motos (MBK, Yamaha…), jamais celui des voitures`,
      visibles(d).join() === "moto,moto,moto" && !/Volkswagen Golf/.test(d.querySelector('.bloc-cat[data-cat="moto"]').textContent));
    const chercher = async (q) => { d.getElementById("q").value = q; d.getElementById("estimer").dispatchEvent(new w.Event("submit", { cancelable: true })); await attendre(); return d.querySelectorAll("#liste article.an").length; };
    clic(d, '#cats button[data-cat="voiture"]'); await attendre();
    const nMoto = await chercher(lang === "ar" ? "دراجة yamaha" : "moto yamaha");
    check(`recherche ${lang} : « ${lang === "ar" ? "دراجة" : "moto"} yamaha » -> catégorie Motos choisie, le mot n'est plus exigé dans le titre (2 Yamaha)`,
      nMoto === 2 && d.querySelector('#cats button[data-cat="moto"]').getAttribute("aria-pressed") === "true");
    const nUt = await chercher(lang === "ar" ? "partner نفعية" : "partner utilitaire");
    check(`recherche ${lang} : « partner ${lang === "ar" ? "نفعية" : "utilitaire"} » -> le Partner (catégorie Utilitaires)`, nUt === 1 && w.voAnnonces.etat.cat === "utilitaire");
    const nP = await chercher("pièce phare");
    check(`recherche ${lang} : « pièce phare » -> le phare (catégorie Pièces)`, nP === 1 && w.voAnnonces.etat.cat === "piece");
    d.getElementById("q").value = ""; w.voAnnonces.etat.q = ""; w.voAnnonces.etat.piece = "moteur"; w.voAnnonces.lancer(); await attendre();
    check(`lien d'un type de pièce ${lang} (?piece=moteur) : seulement les annonces de ce type, une puce pour le retirer, aucune erreur`,
      d.querySelectorAll("#liste article.an").length === 1 && /Moteur/.test(d.getElementById("liste").textContent) && !!d.querySelector('#puces button[data-retire="piece"]') && js.length === 0);
  }
  const { d: dm, js: jm } = await page("marche/index.html", {});
  dm.querySelector('#cats button[data-cat="piece"]').click(); await attendre(5);
  check("page marche/ : boutons de catégorie ; Pièces -> les blocs des pièces seulement, aucune erreur",
    [...dm.querySelectorAll(".bloc-cat")].filter(b => !b.hidden).every(b => b.dataset.cat === "piece") && dm.querySelectorAll(".bloc-cat:not([hidden])").length === 4 && jm.length === 0);
}

// DESIGN.1 point 8 (06/12/2026) : échelle de texte de l'accueil = 12 · 13 · 14 · 16 · 17 · 18 · 21 · 24 px ; le bloc de fin d'annonces.css s'y tient
{
  const cssA = readFileSync(join(root, "assets/annonces.css"), "utf8");
  const bloc = cssA.slice(cssA.indexOf("DESIGN.1 point 8"));
  const tailles = [...bloc.matchAll(/font-size:([^;}]+)/g)].map(m => m[1].trim());
  const permises = new Set(["12px", "13px", "14px", "16px", "17px", "18px", "21px", "24px"]);
  check(`DESIGN.1 point 8 : tailles de texte du bloc dans l'échelle (${tailles.join(", ")})`, tailles.length >= 8 && tailles.every(t => permises.has(t)));
  const cssS = readFileSync(join(root, "assets/style.css"), "utf8");
  check("DESIGN.1 point 8 : pied de page à 13 px, petite ligne sous le nom à 12 px, barème mobile à 12 px",
    /footer\{[^}]*font-size:13px\}/.test(cssS) && /\.logo-nom small\{display:block;font-size:12px/.test(cssS) && /table\.bareme th\{font-size:12px;letter-spacing:0\}/.test(cssS));
}
// ---- ALERTE « nouvelles annonces » (24/12/2026, assets/alerte.js) : bouton caché tant que le robot Telegram n'existe pas ; lien = filtres choisis
{
  const att = () => new Promise(r => setTimeout(r, 250));
  const robot = (lire("assets/alerte.js").match(/const ROBOT = "(\w*)"/) || [])[1];
  for (const [f, lang] of [["index.html", "fr"], ["ar/index.html", "ar"]]) {
    if (!robot) { const { d } = await page(f); check(`alerte ${lang} : robot pas encore créé -> aucun bouton montré`, !d.getElementById("btn-alerte")); }
    const { w, d, js } = await page(f, { avant: x => { x.ROBOT_ALERTE_ESSAI = "RobotEssaiBot"; } });
    clic(d, "#btn-alerte"); await att();
    saisir(w, d.getElementById("f-marque"), "Volkswagen"); saisir(w, d.getElementById("f-modele"), "Golf");
    saisir(w, d.getElementById("f-pmax"), "60000"); saisir(w, d.getElementById("moi"), "tunis"); await att();
    const code = "a1_vo_volkswagen_golf_tu_60000_x_x_xx";
    check(`alerte ${lang} : le lien Telegram suit les filtres, dans la langue de la page`,
      d.getElementById("alerte-lien").href === "https://t.me/RobotEssaiBot?start=" + code + (lang === "ar" ? "_ar" : "") && /Volkswagen Golf/.test(d.getElementById("alerte-resume").textContent) && !js.length);
    clic(d, "#btn-alerte"); const ferme = d.getElementById("alerte").hidden, bandes = d.querySelectorAll("[data-ouvrir-alerte]"), pos = lire(f);
    clic(d, "[data-ouvrir-alerte]"); await att();
    check(`alerte ${lang} : bande bien visible sous la recherche (avant les filtres) et sous la liste ; un toucher ouvre l'alerte`, ferme && bandes.length === 2 && !d.getElementById("alerte").hidden
      && pos.indexOf("data-ouvrir-alerte") > pos.indexOf('id="q"') && pos.indexOf("data-ouvrir-alerte") < pos.indexOf('id="f-marque"') && !js.length);
    const A = w.ALERTE, long = A.code({ cat: "voiture", marque: "Land Rover", modele: "Range Rover Sport Autobiography", gouv: "tunis", pmax: 9999999, amin: 2018, kmax: 200000, energie: "diesel", boite: "automatique" }, 61);
    check(`alerte ${lang} : code jamais trop long pour Telegram, relu à l'identique`, long.length <= 61 && /^[\w-]+$/.test(long) && A.lire(long).pmax === "9999999" && A.lire(code + "_ar").modele === "golf" && A.lire("a1_<x>") === null);
    const n = w.voAnnonces.filtrer().length;
    const { w: w2, d: d2 } = await page(f, { recherche: "?alerte=" + code }); await att(); await att();
    check(`alerte ${lang} : le lien d'un message rouvre les mêmes filtres (${n} annonces)`, n > 0 && w2.voAnnonces.filtrer().length === n && d2.getElementById("f-marque").value === "Volkswagen" && d2.getElementById("f-modele").value === "Golf");
  }
}

// 01/01/2027 (§ 109, adresses ouvertes par les visiteurs) : l'ancienne page /annonces/ mène à l'accueil (jamais « Page introuvable »), et sur
// l'accueil les annonces viennent juste après la recherche (1re annonce à 2,4 écrans de téléphone avant, 1,6 après).
for (const [f, racine] of [["annonces/index.html", "../"], ["ar/annonces/index.html", "../../"]]) {
  const h = existsSync(join(root, f)) ? lire(f) : "", red = lire("assets/ancienne-adresse.js");
  check(`ancienne adresse ${f} : mène à l'accueil de sa langue, noindex, hors du plan du site`, h.includes('<meta http-equiv="refresh" content="0;url=../">') && h.includes('<a href="../">')
    && /<meta name="robots" content="noindex, follow/.test(h) && h.includes(`<script src="${racine}assets/ancienne-adresse.js?v=`) && existsSync(join(root, f.replace("annonces/", "")))
    && !lire("sitemap.xml").includes("/annonces/") && /location\.replace\(new URL\("\.\.\/", location\.href\)\.pathname \+ location\.search \+ location\.hash\)/.test(red));
}
for (const f of ["index.html", "ar/index.html"]) {
  const h = lire(f), i = ['id="q"', 'class="bande-alerte"', 'id="voir-n"', 'class="entete-liste"', 'id="liste"', 'class="chiffres"', 'class="liste-repli"'].map(x => h.indexOf(x));
  const entre = h.slice(h.indexOf("</section>", i[2]) + 10, i[3]);
  check(`accueil ${f} : recherche, alerte, filtres, puis tout de suite les annonces ; classement, hausses, gouvernorats et chiffres dessous`,
    i.every((p, n) => p > 0 && (!n || p > i[n - 1])) && /^\s*<div $/.test(entre));
}
// § 19 : toute cloche d'alerte BOUGE en continu (Ahmed 16/10/2026 ; oubliée ici le 24/12) — sauf « réduire les animations »
{
  const css = lire("assets/annonces.css");
  check("cloche d'alerte : elle bouge en continu (§ 19), immobile seulement avec « réduire les animations »",
    /@keyframes cloche-secoue/.test(css) && /\.bande-alerte \.cloche \.i[^{}]*\{[^}]*animation:cloche-secoue[^}]*infinite/.test(css) && /prefers-reduced-motion:reduce\)\{\.vo \.bande-alerte \.cloche \.i/.test(css));
  check("bande d'alerte : 2 lignes au plus, titre et petite ligne jamais coupés en deux (Ahmed, 24/12)", /\.bande-alerte :is\(b,small\)\{[^}]*white-space:nowrap/.test(css));
  for (const f of ["index.html", "ar/index.html"])
    check(`cloche d'alerte ${f} : chaque bande a sa cloche`, (lire(f).match(/data-ouvrir-alerte><span class="cloche"><svg class="i"/g) || []).length === 2);
}

// DESIGN.1 (05/12/2026, essai avant / après validé par Ahmed) : titre visible, noms des modèles entiers, jamais d'image cassée
{
  const css = lire("assets/annonces.css");
  const js = lire("assets/annonces.js");
  for (const f of ["index.html", "ar/index.html"]) {
    const h = lire(f);
    check(`DESIGN.1 ${f} : le titre principal est VISIBLE (h1.titre-vo, jamais caché)`, /<h1 class="titre-vo">/.test(h) && !/<h1 class="vis-cache">/.test(h));
  }
  check("DESIGN.1 : nom des modèles du classement sur 2 lignes au plus, jamais coupé à une ligne", /\.vo a\.tm \.tm-nom\{white-space:normal;[^}]*-webkit-line-clamp:2/.test(css));
  check("DESIGN.1 : « ce mois » des parties repliées sans retour à la ligne", /summary \.n\{white-space:nowrap\}/.test(css));
  const st = lire("assets/style.css"), pj = lire("assets/page.js");
  check("DESIGN.1 point 6 : liens du pied de page à 44 px à toucher", /footer nav a\{min-height:44px/.test(st));
  check("DESIGN.1 point 7 : rangée qui défile estompée au bout (menu + catégories, aussi en arabe)", /\.deborde-fin\{[^}]*mask-image/.test(st) && /\[dir="rtl"\] \.deborde-fin/.test(st) && /\.menu \.wrap, \.vo \.categories/.test(pj) && /deborde-fin/.test(pj));
  check("DESIGN.1 : une photo qui ne se charge pas devient une vignette neutre (ph-vide)", /addEventListener\("error"/.test(js) && /ph-vide/.test(js) && /\.ph-vide[,{]/.test(css));
}

// LANGUES.LIENS (10/12/2026, même réparation que Documents) : Bing montrait la page arabe aux recherches françaises (aucun lien <a> lisible
// sans script vers l'autre langue). Chaque page à deux langues doit avoir, dans le HTML SERVI : un <a href hreflang rel="alternate"> vers
// CHAQUE autre version du <head>, <meta http-equiv="content-language"> = <html lang>, titre <= 60 (<= 70 en arabe) sans « … »,
// description 40-155 ; plan du site avec xmlns:xhtml et les mêmes xhtml:link que le <head>.
{
  const LL_BASE = "https://voiture.clicvia.com/";
  const plan = lire("sitemap.xml");
  const blocs = new Map([...plan.matchAll(/<url><loc>([^<]+)<\/loc>([\s\S]*?)<\/url>/g)].map(m => [m[1], m[2]]));
  const attrsDe = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m => [m[1].toLowerCase(), m[2]]));
  const pb = [];
  let vues = 0;
  for (const f of PAGES) {
    const h = lire(f), url = new URL(f.replace(/index\.html$/, ""), LL_BASE).href;
    const tete = h.slice(0, h.indexOf("</head>"));
    const alt = {};
    for (const t of tete.match(/<link\b[^>]*>/g) || []) { const a = attrsDe(t); if (a.rel === "alternate" && a.hreflang && a.href) alt[a.hreflang] = a.href; }
    const autres = Object.entries(alt).filter(([l, u]) => l !== "x-default" && u !== url);
    if (!autres.length) continue;
    vues++;
    const lang = (h.match(/<html\b[^>]*\slang="([^"]+)"/) || [])[1] || "";
    const corps = h.replace(/<script\b[\s\S]*?<\/script>/g, "");
    const liens = [...corps.matchAll(/<a\b[^>]*>/g)].map(m => attrsDe(m[0])).filter(a => a.href);
    for (const [l, u] of autres)
      if (!liens.some(a => a.hreflang === l && new URL(a.href, url).href === u)) pb.push(`${f} : pas de lien <a hreflang="${l}"> vers ${u}`);
    if ((tete.match(/<meta http-equiv="content-language" content="([^"]*)">/) || [])[1] !== lang) pb.push(`${f} : content-language absent ou différent de lang="${lang}"`);
    const titre = ((tete.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "").replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');
    if (titre.length > (lang === "ar" ? 70 : 60) || /…|\.\.\./.test(titre)) pb.push(`${f} : titre ${titre.length} car. ou coupé « … »`);
    const desc = ((tete.match(/<meta name="description" content="([^"]*)">/) || [])[1] || "").replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');
    if (desc.length < 40 || desc.length > 155) pb.push(`${f} : description ${desc.length} car. (40-155)`);
    const b = blocs.get(url);
    if (b !== undefined) {
      const dans = new Set([...b.matchAll(/<xhtml:link\b[^>]*>/g)].map(m => attrsDe(m[0])).map(a => a.hreflang + " " + a.href));
      for (const [l, u] of Object.entries(alt)) if (!dans.has(l + " " + u)) pb.push(`sitemap.xml ${url} : xhtml:link ${l} ${u} manquant`);
    }
  }
  check(`LANGUES.LIENS : ${vues} pages à deux langues (lien <a hreflang> sans script, content-language, titre, description, xhtml:link)` + (pb.length ? " : " + pb.slice(0, 4).join(" | ") + (pb.length > 4 ? ` (+${pb.length - 4})` : "") : ""),
    vues >= 28 && !pb.length && /xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/.test(plan));
}

// § 73 (16/12/2026, robot liens-sites de projets-ahmed) : un lien vers un AUTRE de nos sites = même langue que la page
// (Documents : arabe à la racine, français sous /fr/ ; les autres : arabe sous /ar/ ; annuaires : accueil, gouvernorats, métiers seulement)
{
  const ICI73 = "voiture.clicvia.com";
  const AR_SOUS_AR = new Set(["clicvia.com", "immobilier.clicvia.com", "prix-eau.clicvia.com", "hygiene.clicvia.com", "concours.clicvia.com",
    "appels-offres.clicvia.com", "tendances.clicvia.com", "code.clicvia.com", "outils.clicvia.com", "voiture.clicvia.com", "comptes.clicvia.com", "eau.clicvia.com"]);
  const ANNU = new Set(["pros.clicvia.com", "auto-ecoles.clicvia.com", "avocats.clicvia.com", "comptables.clicvia.com", "mariage.clicvia.com", "entreprises.clicvia.com"]);
  const malLangue = (href, l, ici) => {
    let u; try { u = new URL(href); } catch (e) { return false; }
    if (u.host === ici || u.search) return false;
    const p = u.pathname, a = p.startsWith("/ar/"), f = p.startsWith("/fr/");
    if (u.host === "documents.clicvia.com") return l === "ar" ? f : !f;
    if (AR_SOUS_AR.has(u.host) || (ANNU.has(u.host) && /^\/(?:ar\/)?(?:(?:gouvernorat|metier|chiffres)\/.*)?$/.test(p))) return l === "ar" ? !a : a;
    return false;
  };
  const mal73 = [];
  (function voir(d) {
    for (const n of readdirSync(join(root, d))) {
      if (["node_modules", ".git", "tools", "donnees", "data"].includes(n)) continue;
      const p = d ? d + "/" + n : n;
      if (statSync(join(root, p)).isDirectory()) voir(p);
      else if (n.endsWith(".html")) {
        const h = readFileSync(join(root, p), "utf8"), l = ((h.match(/<html\b[^>]*\blang="([a-z]{2})/) || [])[1] || "fr");
        if (l !== "fr" && l !== "ar") continue;
        for (const m of h.matchAll(/<a\b[^>]*?\shref="(https:\/\/[^"]+)"/g)) if (malLangue(m[1], l, ICI73)) mal73.push(`${p} -> ${m[1]}`);
      }
    }
  })("");
  check(`§ 73 : liens vers nos autres sites dans la langue de la page (${mal73.length} : ${mal73.slice(0, 3).join(" ; ")})`, !mal73.length);
}

// clicvia-ds (§ 91, lot 3 du 17/12/2026) : design system commun chargé AVANT style.css (même ?v=), <html class="ds">, police hébergée dans
// le site (aucun Google Fonts : pages + CSP font-src 'self'), police de la langue préchargée, couleur d'identité --p, langue et pied communs
{ const ds = [], pagesDs = [];
  const tour = d => { for (const n of readdirSync(join(root, d))) { const r = d ? d + "/" + n : n;
    if (/^(node_modules|tools|assets|donnees|captures|robot|\.git)$/.test(n)) continue;
    if (statSync(join(root, r)).isDirectory()) tour(r); else if (n === "index.html") pagesDs.push(r); } };
  tour("");
  for (const p of pagesDs) { const h = readFileSync(join(root, p), "utf8");
    if (/fonts\.(googleapis|gstatic)\.com/.test(h)) ds.push(p + " : Google Fonts");
    if (!/<link rel="stylesheet" href="[^"]*assets\/style\.css/.test(h)) continue;
    const m = h.match(/<link rel="stylesheet" href="[^"]*assets\/clicvia-ds\/clicvia-ds\.css(\?v=\w+)?">\n<link rel="stylesheet" href="[^"]*assets\/style\.css(\?v=\w+)?">/);
    if (!m || m[1] !== m[2]) ds.push(p + " : module pas juste avant style.css (même ?v=)");
    if (/Content-Security-Policy/.test(h) && !/font-src 'self'/.test(h)) ds.push(p + " : CSP sans font-src 'self'");
    if (p.startsWith("video/")) continue;
    if (!/<html [^>]*class="ds"/.test(h)) ds.push(p + " : <html class=\"ds\"> absent");
    if (!new RegExp(`clicvia-ds/fonts/${/<html [^>]*lang="ar"/.test(h) ? "noto-kufi-arabic" : "figtree-latin"}\\.woff2" as="font"`).test(h)) ds.push(p + " : police de la langue non préchargée"); }
  check(`clicvia-ds (§ 91) : ${pagesDs.length} pages branchées (module avant style.css, class="ds", police hébergée, CSP font-src 'self') ${ds.slice(0, 4).join(" | ")}`, pagesDs.length > 0 && !ds.length);
  const cssDs = readFileSync(join(root, "assets/style.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""), jsDs = readFileSync(join(root, "assets/page.js"), "utf8");
  check("clicvia-ds (§ 91) : fichiers du module présents, couleur --p du site, polices du module (plus de pile Figtree / Noto Kufi dans style.css)",
    ["clicvia-ds.css", "fonts/figtree-latin.woff2", "fonts/noto-kufi-arabic.woff2"].every(f => existsSync(join(root, "assets/clicvia-ds", f)))
    && /--p:/.test(cssDs) && !/Figtree,|"Noto Kufi Arabic",/.test(cssDs));
  check("clicvia-ds (§ 91) : pied signé Clicvia (.ds-signature)" + (true ? " et sélecteur de langue commun (.ds-langues « Fr | ع »)" : ""),
    /class="ds-signature"/.test(jsDs) && (!true || /class="ds-langues"/.test(jsDs))); }
// ---- 27/12/2026 (Ahmed : « les visiteurs devront être capables de faire leur annonce et d'ajouter leurs photos », module prêt pour tout site d'annonces, § 103)
{
  const CODE = "0123456789", une = { code: CODE, date: "2099-01-01", fin: "2026-11-08", cat: "voiture", tr: "vente", etat: "occasion", marque: "renault", modele: "Clio", annee: 2018, km: 90000, prix: 38000, gouv: "ben-arous", deleg: "Ezzahra", titre: "Clio très <b>propre</b>",
    texte: "Première main", zone: [36.744, 10.308], tel: 1, photos: 2 };
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  // faux service : garde les demandes ; tout le reste = fichiers du site
  const service = (vus, liste = [une]) => (w) => { const fichiers = w.fetch;
    w.HTMLElement.prototype.scrollIntoView = () => {};
    w.crypto.getRandomValues || Object.defineProperty(w, "crypto", { value: { getRandomValues: (t) => t.fill(7) } });
    w.URL.createObjectURL = () => "blob:affiche";
    w.fetch = async (u, o) => { u = String(u); if (u.startsWith("https://api-email.clicvia.com")) { vus.push(["email" + u.slice(29), JSON.parse(o.body)]); return { ok: true, json: async () => ({ ok: true }) }; }
      if (!u.startsWith("https://photos.clicvia.com")) return fichiers(u, o);
      const c = o && o.body ? JSON.parse(o.body) : null; vus.push([u.slice(26), c]);
      if (u.endsWith("/annonces/voiture.json")) { if (!liste) throw new Error("panne"); return { ok: true, json: async () => ({ ok: true, annonces: liste }) }; }
      if (u.includes("/annonce/voiture/")) return liste && liste.length ? { ok: true, json: async () => ({ ok: true, annonce: liste[0] }) } : { ok: false, status: 404, json: async () => ({ erreur: "absente" }) };
      if (u.endsWith("/numero")) return { ok: true, json: async () => ({ ok: true, numero: "20123456" }) };
      return { ok: true, json: async () => ({ ok: true, fin: "2026-11-08" }) }; }; };
  for (const lang of ["fr", "ar"]) {
    const vus = [], { w, d, js } = await page("deposer/index.html", { lang, avant: service(vus) }), f = d.getElementById("depot-form"), mettre = (n, v) => { const x = f.elements[n]; x.value = v; x.dispatchEvent(new w.Event("input", { bubbles: true })); x.dispatchEvent(new w.Event("change", { bubbles: true })); };
    const envoyer = () => f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
    envoyer(); await attendre(5);
    const cond = f.elements.conditions.closest("label");
    check(`deposer/ (${lang}) : cases vides = rien envoyé, chaque case qui manque est dite, marquée en rouge et clignote (31/12/2026)`, vus.length === 0 && /:/.test(d.getElementById("depot-statut").textContent) && f.querySelectorAll(".faux").length >= 5
      && cond.classList.contains("df-manque") && [...f.querySelectorAll(".faux")].every((x) => x.closest("label").classList.contains("df-vide")) && /\.df-manque\{animation:df-clignote/.test(lire("assets/formulaire-depot.css")));
    mettre("email", "faux"); envoyer(); check(`deposer/ (${lang}) : e-mail mal écrit = « À corriger »`, f.elements.email.closest("label").classList.contains("df-corriger"));
    mettre("cat", "piece"); const cache = f.elements.km.closest("label").hidden; mettre("km", "5"); mettre("cat", "piece"); const vide = f.elements.km.value === ""; mettre("cat", "voiture");
    check(`deposer/ (${lang}) : une pièce n'a ni kilométrage ni boîte (cachés et vidés)`, cache && vide && !f.elements.km.closest("label").hidden);
    mettre("marque", "Renault"); mettre("modele", "Clio"); mettre("annee", "2018"); mettre("prix", "38000"); mettre("gouv", "ben-arous"); mettre("telephone", "20 123 456"); mettre("email", "a@b.tn"); f.elements.conditions.checked = true;
    const titre = f.elements.titre.value;
    envoyer(); await attendre(20);
    const ap = d.querySelector(".df-apercu"), bs = () => d.querySelectorAll(".df-apercu .df-actions button"), vu = ap ? ap.textContent : "";
    check(`deposer/ (${lang}) : aperçu complet avant la publication, rien n'est envoyé`, !!ap && f.hidden && !vus.length && /Renault Clio 2018/.test(vu) && /38\s000/.test(vu) && !/a@b\.tn/.test(vu) && !f.querySelector(".faux"));
    bs()[1].click(); const revenu = !f.hidden && !d.querySelector(".df-apercu") && f.contains(d.getElementById("depot-statut")) && f.elements.titre.value === titre;
    envoyer(); bs()[0].click(); await attendre(20);
    check(`deposer/ (${lang}) : « Modifier » rend le formulaire rempli ; après publication : merci + lien complet à copier`, revenu && f.hidden && !d.querySelector(".df-apercu") && !d.getElementById("depot-fini").hidden && /Merci|شكر/.test(d.getElementById("depot-fini").textContent)
      && new RegExp("^voiture\\.clicvia\\.com/(ar/)?annonce/\\?id=[0-9a-f]{10}$").test(d.querySelector("#depot-fini .df-adresse").textContent));
    const c = (vus.find((x) => x[0] === "/annonce") || [])[1] || {};
    check(`deposer/ (${lang}) : titre proposé, annonce envoyée au service (code, clé, champs, sans point GPS), lien vers l'annonce`, titre === "Renault Clio 2018" && c.site === "voiture" && /^[0-9a-f]{10}$/.test(c.code) && /^[0-9a-f]{32}$/.test(c.cle)
      && c.champs.gouv === "ben-arous" && c.champs.prix === 38000 && c.zone === "" && c.conditions === true && c.afficher === true && !d.getElementById("depot-fini").hidden && d.getElementById("depot-voir").getAttribute("href") === "../annonce/?id=" + c.code && !js.length);
    // affiche « À vendre / À louer » (27/12/2026, « oui » d'Ahmed)
    const q = (vus.find((x) => x[0] === "email/affiche") || [])[1] || {}, z = d.getElementById("depot-affiche"), im = decodeURIComponent(z.querySelector("img").src), attendue = w.PANNEAU.svg({ site: "voiture", transaction: "vente", cat: "voiture", marque: "Renault", modele: "Clio", annee: 2018, telephone: "20 123 456", url: "https://voiture.clicvia.com/annonce/?id=" + c.code + "&ref=affiche" });
    check(`deposer/ (${lang}) : affiche montrée, PDF à télécharger, e-mail demandé (jamais le prix), annoncée AVANT le formulaire`, !z.hidden && im.endsWith(attendue) && z.querySelector("a").download === "affiche-a-vendre.pdf" && !d.getElementById("affiche-mail").hidden
      && q.site === "voiture" && q.langue === lang && q.code === c.code && q.email === "a@b.tn" && q.telephone === "20 123 456" && !/38000|prix/.test(JSON.stringify(q)) && d.querySelector(".da-promo").compareDocumentPosition(f) & 4 && d.querySelector(".da-promo").textContent.length > 40);
    check(`deposer/ (${lang}) : la clé reste dans le téléphone (retrait en un geste)`, JSON.parse(w.localStorage.getItem("clicvia-mes-annonces"))["voiture:" + c.code] === c.cle);
    const v2 = [], p2 = await page("annonce/index.html", { lang, recherche: "?id=" + CODE, avant: service(v2) }); await attendre(20); const e = (i) => p2.d.getElementById(i);
    check(`annonce/ (${lang}) : titre écrit comme du texte (jamais du HTML), 2 photos, prix, zone ; numéro demandé seulement au toucher`, e("fi-titre").textContent === une.titre && !e("fi-titre").querySelector("b") && e("fi-photos").children.length === 2 && /38 000/.test(e("fi-prix").textContent)
      && /openstreetmap/.test(e("fi-lieu").innerHTML) && !v2.some((x) => x[0] === "/numero") && !p2.js.length);
    e("fi-appeler").click(); await attendre(10);
    check(`annonce/ (${lang}) : « Appeler » montre le numéro ; « Retirer » seulement dans le téléphone du vendeur`, p2.d.querySelector('a[href="tel:+21620123456"]') && e("fi-retirer").hidden && !e("fi-signaler").hidden);
    const p3 = await page("annonce/index.html", { lang, recherche: "?id=" + CODE, stockage: { "clicvia-mes-annonces": JSON.stringify({ ["voiture:" + CODE]: "c".repeat(32) }) }, avant: service(v2) }); await attendre(20); const r = p3.d.getElementById("fi-retirer");
    r.click(); const avantOui = v2.some((x) => x[0] === "/retirer"); r.click(); await attendre(10);
    check(`annonce/ (${lang}) : le vendeur retire son annonce en deux touchers (confirmation)`, !avantOui && (v2.find((x) => x[0] === "/retirer") || [])[1].cle === "c".repeat(32) && p3.d.getElementById("fi-corps").hidden);
    const p4 = await page("annonce/index.html", { lang, recherche: "?id=" + CODE, avant: service([], []) }); await attendre(20);
    check(`annonce/ (${lang}) : annonce finie = dit clairement`, p4.d.getElementById("fi-corps").hidden && !p4.d.getElementById("fi-etat").hidden);
    // LIEN PRIVÉ (31/12/2026, Ahmed) : modifier ou supprimer soi-même, sans compte
    { const cle = "ab".repeat(16), vg = [], prive = (w) => { service(vg)(w); const f0 = w.fetch; w.fetch = async (u, o) => { u = String(u); const r = await f0(u, o); return u.endsWith("/mienne") ? { ok: true, json: async () => ({ ok: true, annonce: une, telephone: "20123456" }) } : r; }; };
      const p7 = await page("deposer/index.html", { lang, recherche: "?gerer=" + CODE + "#cle=" + cle, avant: prive }); await attendre(30); const f7 = p7.d.getElementById("depot-form"), m7 = (n) => f7.elements[n];
      check(`lien privé (${lang}) : formulaire rempli, e-mail et photos cachés, compteur de caractères`, vg.some((x) => x[0] === "/mienne" && x[1].cle === cle) && !f7.hidden && m7("prix").value === "38000" && m7("marque").value === "renault" && m7("telephone").value === "20123456" && !!m7("email").closest("[hidden]") && p7.d.getElementById("depot-photos").hidden && /1187/.test(f7.querySelector(".df-reste").textContent));
      m7("prix").value = "35000"; f7.dispatchEvent(new p7.w.Event("submit", { bubbles: true, cancelable: true })); const rien = !vg.some((x) => x[0] === "/modifier"); p7.d.querySelector(".df-publier").click(); await attendre(20);
      const mo = (vg.find((x) => x[0] === "/modifier") || [])[1] || { champs: {} };
      check(`lien privé (${lang}) : aperçu, puis changement envoyé avec la clé ; aucune nouvelle annonce`, rien && mo.cle === cle && mo.code === CODE && mo.champs.prix === 35000 && !vg.some((x) => x[0] === "/annonce") && f7.hidden && !!p7.d.querySelector(".df-gestion .df-lien a"));
      const p8 = await page("deposer/index.html", { lang, recherche: "?gerer=" + CODE + "#cle=" + cle, avant: prive }); await attendre(30); const b8 = p8.d.querySelector(".df-supprimer"); b8.click(); const pas = !vg.some((x) => x[0] === "/retirer"); b8.click(); await attendre(20);
      check(`lien privé (${lang}) : supprimer en deux touchers`, pas && vg.some((x) => x[0] === "/retirer" && x[1].cle === cle) && p8.d.getElementById("depot-form").hidden);
      check(`lien privé (${lang}) : la clé va au service d'e-mail avec le code`, vus.some((x) => x[0] === "email/affiche" && /^[0-9a-f]{32}$/.test(x[1].cle))); }
    // la liste de l'accueil : la nôtre en premier, lien dans le site ; service muet = la liste d'avant marche
    const p5 = await page("index.html", { lang, avant: service([]) }); clic(p5.d, "#voir-tout"); await attendre(400); const h = p5.d.querySelector("#liste").innerHTML;
    check(`accueil (${lang}) : l'annonce publiée chez nous est dans la liste tout de suite, son lien reste dans le site`, new RegExp(`href="[^"]*annonce/\\?id=${CODE}"`).test(h) && h.includes(`https://photos.clicvia.com/voiture/${CODE}/0.jpg`));
    const p6 = await page("index.html", { lang, avant: service([], null) }); clic(p6.d, "#voir-tout"); await attendre(400);
    check(`accueil (${lang}) : service en panne = toutes les autres annonces quand même`, p6.d.querySelectorAll("#liste .an").length >= 10);
  }
  check("annonce/ : noindex et hors du plan du site ; deposer/ : dans le plan, carte permise ; photos permises partout", /noindex/.test(lire("annonce/index.html")) && !/\/annonce\//.test(lire("sitemap.xml")) && /\/deposer\//.test(lire("sitemap.xml"))
    && /script-src 'self' https:\/\/cdnjs/.test(lire("deposer/index.html")) && !/cdnjs/.test(lire("index.html")) && ["index.html", "ar/index.html", "annonce/index.html"].every((p) => (lire(p).match(/img-src[^;]*/) || [""])[0].includes("https://photos.clicvia.com")));
  check("« Publier mon annonce gratuite » visible sur l'accueil et dans le menu", /class="btn-publier" href="deposer\/"/.test(lire("index.html")) && /\["deposer\/"/.test(lire("assets/page.js")));
  const PA = process.env.PROJETS_AHMED || join(root, "..", "projets-ahmed"), copies = [["depot-annonces/depot-annonces.js", "depot-annonces.js"], ["depot-annonces/formulaire-depot.js", "formulaire-depot.js"], ["depot-annonces/formulaire-depot.css", "formulaire-depot.css"], ["position-bien/position.js", "position.js"], ["email-clients/panneau.js", "panneau.js"]].filter(([m]) => existsSync(join(PA, "outils communs", m)));
  if (copies.length) check("modules communs (dépôt d'annonces, position) : copies exactes de projets-ahmed", copies.every(([m, c]) => readFileSync(join(PA, "outils communs", m), "utf8") === lire("assets/" + c)));
}
// 02/01/2027 : toucher « ع » ou « Cette page en arabe » ramenait au français (le choix n'était pas gardé ; les tests ne regardaient que l'adresse)
{ const J9 = JSDOM, pj = lire("assets/page.js");
  const essai = (choix, clic) => { const w = new J9('<!doctype html><html lang="fr" data-langue-fixe="fr" data-autre-langue="ar/x/" data-racine="" data-site=""><body data-page="x"><header id="entete"></header><p class="autre-langue"><a href="/ar/x/" hreflang="ar">ع</a></p><footer id="pied"></footer></body></html>',
      { url: "https://essai.test/x/", referrer: "https://essai.test/", runScripts: "outside-only" }).window;
    w.allerVers = () => {}; w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, addListener() {} })); w.localStorage.setItem("langue", choix);
    try { w.eval(pj); w.document.dispatchEvent(new w.Event("DOMContentLoaded")); } catch (e) {}
    if (clic) { const a = w.document.querySelector(clic); if (!a) return "pas de lien"; a.addEventListener("click", e => e.preventDefault()); a.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true })); w.document.dispatchEvent(new w.Event("DOMContentLoaded")); }
    const r = w.localStorage.getItem("langue"); w.close(); return r; };
  const r = [essai("fr", ".autre-langue a"), essai("fr", ".langue"), essai("ar", "")];
  check("langue : le choix est gardé quand on touche le lien du bas ou le bouton, et une page que l'on quitte ne l'efface pas (" + r.join(", ") + ")", r.every(x => x === "ar")); }
console.log(`\n${erreurs ? erreurs + " PROBLÈME(S)" : "TOUT PASSE"} (${total} vérifications)`);
process.exit(erreurs ? 1 : 0);
