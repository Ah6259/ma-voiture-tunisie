// Test de la page « Voitures neuves » (03/12/2026) : page légère (une ligne par modèle, § 60), versions et fiches techniques
// chargées au 1er geste depuis donnees/neuf.json, filtres en boutons (nombre juste), tri, « Tout effacer » ; FR + AR.
import { JSDOM } from "jsdom"; import { readFileSync } from "fs";
const donnees = JSON.parse(readFileSync("donnees/neuf.json", "utf8"));
let echecs = 0, n = 0;
const ok = (nom, c) => { n++; if (!c) { echecs++; console.log("ÉCHEC", nom); } };
const att = () => new Promise(r => setTimeout(r, 50));
for (const lang of ["", "ar/"]) {
  const brut = readFileSync(lang + "neuf/index.html", "utf8");
  ok(`${lang} page légère (< 4000 balises)`, (brut.match(/<[a-z]/g) || []).length < 4000);
  const dom = new JSDOM(brut.replace(/<script[^>]*src=[^>]*><\/script>/g, ""), { runScripts: "outside-only", url: "https://voiture.clicvia.com/" + lang + "neuf/" });
  const w = dom.window; w.HTMLElement.prototype.scrollIntoView = () => {};
  let appels = 0; w.fetch = () => { appels++; return Promise.resolve({ json: () => Promise.resolve(donnees) }); };
  w.eval(readFileSync("assets/neuf.js", "utf8"));
  const d = w.document, $ = s => d.querySelector(s);
  ok(`${lang} rien chargé avant un geste`, appels === 0 && d.querySelectorAll(".modele-neuf").length === 0 && d.querySelectorAll(".resume-mq li").length > 300);
  $('[data-f="budget"] [data-v="0-60000"]').click(); await att();
  const cartes = [...d.querySelectorAll("#neuf-resultats .modele-neuf")];
  ok(`${lang} budget < 60 000 : des modèles, tous sous 60 000`, cartes.length > 5 && cartes.every(c => [...c.querySelectorAll(".versions li")].some(li => !li.hidden && +li.dataset.p <= 60000)));
  const nEl = $('[data-f="en"] [data-v="el"] .cpt').textContent;
  $('[data-f="en"] [data-v="el"]').click(); await att();
  ok(`${lang} le nombre du bouton = le nombre de résultats`, String(d.querySelectorAll("#neuf-resultats .modele-neuf").length) === nEl);
  $("#neuf-effacer").click(); await att();
  ok(`${lang} Tout effacer remet la page`, !$("#neuf-accueil").hidden && $("#neuf-resultats").hidden && d.querySelectorAll("#neuf-resultats .modele-neuf").length === 0);
  ok(`${lang} fiches techniques écrites`, d.querySelectorAll(".fiche-v").length > 400);
  ok(`${lang} une seule lecture des données`, appels === 1);
}
console.log(echecs ? `${echecs} ÉCHEC(S) sur ${n}` : `TOUT PASSE (${n} vérifications)`);
process.exit(echecs ? 1 : 0);
