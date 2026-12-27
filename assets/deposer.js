/* Page « Publier mon annonce » (27/12/2026, Ahmed) : formulaire -> module commun depot-annonces.js -> service photos.clicvia.com ; en ligne tout de suite. */
(function () {
  "use strict";
  const f = document.getElementById("depot-form"); if (!f) return;
  const AR = document.documentElement.lang === "ar", T = (fr, ar) => (AR ? ar : fr), D = window.DEPOT_ANNONCES, $ = (id) => document.getElementById(id);
  const c = (n) => f.elements[n], v = (n) => String(c(n).value || "").trim(), statut = $("depot-statut");
  // centre de chaque gouvernorat : la carte s'ouvre au bon endroit
  const CENTRES = { tunis: [36.8, 10.18], ariana: [36.9, 10.14], "ben-arous": [36.73, 10.25], manouba: [36.81, 9.95], nabeul: [36.55, 10.7], zaghouan: [36.4, 10.14], bizerte: [37.15, 9.75], beja: [36.73, 9.18], jendouba: [36.55, 8.72], "le-kef": [36.1, 8.72],
    siliana: [36.05, 9.35], kairouan: [35.6, 9.95], kasserine: [35.2, 8.8], "sidi-bouzid": [34.95, 9.5], sousse: [35.85, 10.55], monastir: [35.68, 10.75], mahdia: [35.35, 10.8], sfax: [34.74, 10.7], gafsa: [34.42, 8.78], tozeur: [33.92, 8.13], kebili: [33.7, 8.97],
    gabes: [33.88, 10.05], medenine: [33.4, 10.6], tataouine: [32.93, 10.45] };
  const photos = D.photos($("depot-photos"));
  const pos = window.POSITION_BIEN ? window.POSITION_BIEN.installer($("depot-position"), {
    depart: () => { const g = CENTRES[v("gouv")]; return Promise.resolve(g ? [g[0], g[1], 11] : null); },
    controle: (la, lo) => { const g = CENTRES[v("gouv")], s = c("gouv"); return Promise.resolve(g && window.POSITION_BIEN.km(la, lo, g[0], g[1]) > 130 ? s.options[s.selectedIndex].textContent : ""); }
  }) : null;
  if (!pos) $("depot-position").hidden = true;
  // les cases qui n'ont pas de sens pour la catégorie sont cachées et vidées (règle commune : un champ caché n'est jamais envoyé)
  function cases() { f.querySelectorAll("[data-cats]").forEach((l) => { const oui = l.dataset.cats.split(" ").includes(v("cat")); l.hidden = !oui; if (!oui) l.querySelector("input,select").value = ""; }); }
  c("cat").addEventListener("change", cases); cases();
  // titre proposé d'après la marque, le modèle et l'année, tant que la personne n'a pas écrit le sien
  let sien = false;
  c("titre").addEventListener("input", () => { sien = !!v("titre"); });
  ["marque", "modele", "annee"].forEach((n) => c(n).addEventListener("input", () => { if (!sien) c("titre").value = [v("marque"), v("modele"), v("annee")].filter(Boolean).join(" ").slice(0, 70); }));
  f.addEventListener("input", (e) => e.target.classList.remove("faux"));
  let envoi = false;
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    if (envoi) return;
    if (photos.enCours()) { statut.textContent = T("Un instant : vos photos se préparent.", "لحظة: صورك قيد التجهيز."); return; }
    const faux = [...f.elements].filter((x) => x.name && !x.checkValidity());
    if (faux.length) { faux.forEach((x) => x.classList.add("faux")); statut.textContent = T("Il manque : ", "ينقص: ") + faux.map((x) => nom(x)).join(", ") + "."; faux[0].focus(); return; }
    if (pos && pos.aConfirmer()) { statut.textContent = T("Confirmez la position sur la carte, ou retirez-la.", "أكّد الموقع على الخريطة أو احذفه."); $("depot-position").scrollIntoView({ block: "center" }); return; }
    const champs = {}; ["cat", "tr", "etat", "marque", "modele", "energie", "boite", "gouv", "deleg", "titre", "texte", "nom"].forEach((n) => { champs[n] = v(n); });
    ["annee", "km", "cv", "prix"].forEach((n) => { champs[n] = v(n) === "" ? "" : Math.round(+v(n)); });
    envoi = true; f.querySelector("[type=submit]").disabled = true; statut.textContent = T("Envoi…", "جارٍ الإرسال…");
    const ph = photos.liste();
    D.envoyer({ site: "voiture", champs, email: v("email"), telephone: v("telephone"), afficher: c("afficher").checked, conditions: c("conditions").checked, duree: +v("duree"), zone: pos ? pos.valeur() : "", piege: v("_gotcha") }, ph,
      (i, n) => { statut.textContent = T(`Envoi des photos : ${i} sur ${n}…`, `إرسال الصور: ${i} من ${n}…`); })
      .then((r) => {
        envoi = false; f.querySelector("[type=submit]").disabled = false;
        if (!r.ok) { statut.textContent = D.erreur(r.erreur); const x = f.elements[r.erreur]; if (x && x.focus) { x.classList.add("faux"); x.focus(); } return; }
        $("depot-voir").href = "../annonce/?id=" + r.code;
        $("depot-fini-texte").textContent = (r.recues < ph.length ? T(r.recues ? `Seulement ${r.recues} photo(s) sur ${ph.length} sont arrivées. ` : "Les photos ne sont pas arrivées. ", r.recues ? `وصلت ${r.recues} من ${ph.length} صور فقط. ` : "لم تصل الصور. ") : "")
          + T("Tout le monde peut la voir jusqu’au ", "يمكن للجميع رؤيته حتى ") + String(r.fin || "").split("-").reverse().join("/") + ".";
        affiche(r.code, champs);
        f.hidden = true; document.querySelector(".da-promo").hidden = true; $("depot-fini").hidden = false; $("depot-fini").scrollIntoView({ block: "start" });
      });
  });
  // AFFICHE « À vendre / À louer » (27/12/2026, « oui » d'Ahmed) : panneau.js = module commun (jamais modifié ici) ; jamais de prix ; téléphone seulement si la case
  // « Montrer mon numéro » est cochée. À l'écran tout de suite, et par e-mail (api-email.clicvia.com relit la marque et le modèle sur l'annonce). Jamais bloquant.
  // 27/12/2026 (Ahmed : « combien de fois le PDF est téléchargé ? ») : nombres anonymes, lus par le tableau de bord privé
  const compterAffiche = (quoi) => { try { window.goatcounter.count({ path: "/ma-voiture-tunisie/bouton/affiche-" + quoi, title: "Affiche : " + quoi, event: true }); } catch (e) { /* rien */ } };
  function affiche(code, ch) {
    const z = $("depot-affiche"), telephone = c("afficher").checked ? v("telephone") : "", P = window.PANNEAU;
    if (P) try {
      const a = { site: "voiture", transaction: ch.tr, cat: ch.cat, marque: ch.marque, modele: ch.modele, annee: ch.annee, telephone, url: P.adresseVoiture(code) }, b = z.querySelector("a");
      z.querySelector("img").src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(P.svg(a));
      b.href = URL.createObjectURL(new Blob([P.pdf(a)], { type: "application/pdf" })); b.download = P.nom(a);
      compterAffiche("prete"); b.onclick = () => compterAffiche("pdf");
      z.hidden = false;
    } catch (e) { z.hidden = true; }
    fetch("https://api-email.clicvia.com/affiche", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ site: "voiture", langue: AR ? "ar" : "fr", email: v("email"), piege: v("_gotcha"), telephone, code }) })
      .then((r) => { if (r.ok) $("affiche-mail").hidden = false; }, () => {});
  }
  function nom(x) { const l = x.closest("label"), s = l && l.querySelector("span"); return x.type === "checkbox" ? T("la case à cocher", "الخانة") : s ? s.textContent.trim().toLowerCase() : x.name; }
})();
