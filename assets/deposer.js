/* Page « Publier mon annonce » (27/12/2026, Ahmed) : formulaire -> module commun depot-annonces.js -> service photos.clicvia.com ; en ligne tout de suite. */
(function () {
  "use strict";
  const f = document.getElementById("depot-form"); if (!f) return;
  const AR = document.documentElement.lang === "ar", T = (fr, ar) => (AR ? ar : fr), D = window.DEPOT_ANNONCES, F = window.DEPOT_FORM, $ = (id) => document.getElementById(id);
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
  let envoi = false;
  F.compteur(c("texte"));
  // LIEN PRIVÉ reçu par e-mail (31/12/2026, Ahmed) : modifier ou supprimer sa propre annonce, sans compte
  const g = D.gerer("voiture"); let page = null, mienne = null;
  if (g) {
    f.hidden = true;
    D.lireMienne("voiture", g).then((r) => {
      const ph = $("depot-photos"), h1 = document.querySelector(".da h1");
      page = F.gestion({ form: f, titre: h1, erreur: D.erreur, supprimer: () => D.supprimer("voiture", g), supprimee: T("Votre annonce et ses photos sont supprimées.", "حُذف إعلانك وصوره."),
        cacher: [document.querySelector(".da-promo"), h1.nextElementSibling, ph, ph.previousElementSibling, $("depot-position"), c("email").closest("label"), c("duree").closest("label"), c("conditions").closest("label")] });
      if (!r.ok) { page.fini(D.erreur(r.erreur)); return; }
      mienne = r.annonce; sien = true;
      ["cat", "tr", "etat", "marque", "modele", "annee", "km", "energie", "boite", "cv", "prix", "gouv", "deleg", "titre", "texte", "nom"].forEach((n) => { c(n).value = mienne[n] == null ? "" : mienne[n]; });
      cases(); c("telephone").value = r.telephone; c("afficher").checked = !!mienne.tel; c("texte").dispatchEvent(new Event("input", { bubbles: true }));
      f.querySelector("[type=submit]").textContent = T("Voir l’aperçu, puis enregistrer", "المعاينة ثم الحفظ"); f.hidden = false;
    });
  }
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    if (envoi) return;
    if (photos.enCours()) { statut.textContent = T("Un instant : vos photos se préparent.", "لحظة: صورك قيد التجهيز."); return; }
    if (!F.verifier(f, statut)) return;      // module commun formulaire-depot.js : cases qui manquent en rouge, qui clignotent (31/12/2026, Ahmed)
    if (!mienne && pos && pos.aConfirmer()) { statut.textContent = T("Confirmez la position sur la carte, ou retirez-la.", "أكّد الموقع على الخريطة أو احذفه."); $("depot-position").scrollIntoView({ block: "center" }); return; }
    const champs = {}; ["cat", "tr", "etat", "marque", "modele", "energie", "boite", "gouv", "deleg", "titre", "texte", "nom"].forEach((n) => { champs[n] = v(n); });
    ["annee", "km", "cv", "prix"].forEach((n) => { champs[n] = v(n) === "" ? "" : Math.round(+v(n)); });
    const ph = mienne ? Array.from({ length: mienne.photos }, (_, i) => ({ mini: D.photo("voiture", g.code, i) })) : photos.liste(), choix = (n) => { const s = c(n); return v(n) && !s.closest("[hidden]") ? s.options[s.selectedIndex].textContent.trim() : ""; }, nb = (n) => (+n).toLocaleString("fr-FR");
    // APERÇU avant la publication (31/12/2026, Ahmed) : rien ne part avant « Publier mon annonce »
    const vue = F.apercu({ form: f, statut, modifier: !!mienne, badge: champs.tr === "location" ? T("À louer", "للكراء") : T("À vendre", "للبيع"), titre: champs.titre, prix: nb(champs.prix) + T(" DT", " د"),
      faits: [choix("cat"), choix("etat"), champs.marque, champs.modele, champs.annee, champs.km === "" ? "" : nb(champs.km) + T(" km", " كم"), choix("energie"), choix("boite"), champs.cv === "" ? "" : champs.cv + T(" CV", " خيول")],
      lieu: [champs.deleg, choix("gouv")].filter(Boolean).join(", "), texte: champs.texte, photos: ph, publier: () => publier(vue, champs, ph),
      contact: (champs.nom ? champs.nom + " · " : "") + (c("afficher").checked ? T("Numéro visible en touchant « Appeler » : ", "الرقم يظهر عند لمس «اتصل»: ") + v("telephone") : T("Numéro caché", "الرقم مخفي")) });
  });
  function publier(vue, champs, ph) {
    if (envoi) return;
    envoi = true; vue.occupe(true); statut.textContent = T("Envoi…", "جارٍ الإرسال…");
    const refus = (r) => { const x = f.elements[{ lien: "texte", mot: "texte", numero: "texte" }[r.erreur] || r.erreur]; if (x && x.focus) { vue.fermer(); F.marquer([x]); } statut.textContent = D.erreur(r.erreur); };
    if (mienne) {
      D.modifier("voiture", g, { champs, telephone: v("telephone"), afficher: c("afficher").checked }).then((r) => {
        envoi = false; vue.occupe(false); if (!r.ok) return refus(r);
        vue.fermer(true); page.fini(T("C’est enregistré : vos changements sont en ligne.", "تم الحفظ: تغييراتك منشورة."));
        document.querySelector(".df-gestion").append(F.lien("https://voiture.clicvia.com/" + (AR ? "ar/" : "") + "annonce/?id=" + g.code, T("Voir mon annonce", "عرض إعلاني"), "btn-principal"));
      });
      return;
    }
    D.envoyer({ site: "voiture", champs, email: v("email"), telephone: v("telephone"), afficher: c("afficher").checked, conditions: c("conditions").checked, duree: +v("duree"), zone: pos ? pos.valeur() : "", piege: v("_gotcha") }, ph,
      (i, n) => { statut.textContent = T(`Envoi des photos : ${i} sur ${n}…`, `إرسال الصور: ${i} من ${n}…`); })
      .then((r) => {
        envoi = false; vue.occupe(false);
        if (!r.ok) return refus(r);
        vue.fermer(true);
        $("depot-voir").href = "../annonce/?id=" + r.code;
        $("depot-voir").after(F.lien("https://voiture.clicvia.com/" + (AR ? "ar/" : "") + "annonce/?id=" + r.code));
        $("depot-fini-texte").textContent = (r.recues < ph.length ? T(r.recues ? `Seulement ${r.recues} photo(s) sur ${ph.length} sont arrivées. ` : "Les photos ne sont pas arrivées. ", r.recues ? `وصلت ${r.recues} من ${ph.length} صور فقط. ` : "لم تصل الصور. ") : "")
          + T("Tout le monde peut la voir jusqu’au ", "يمكن للجميع رؤيته حتى ") + String(r.fin || "").split("-").reverse().join("/") + ".";
        affiche(r.code, champs, r.cle);
        document.querySelector(".da-promo").hidden = true; $("depot-fini").hidden = false; $("depot-fini").scrollIntoView({ block: "start" });
      });
  }
  // AFFICHE « À vendre / À louer » (27/12/2026, « oui » d'Ahmed) : panneau.js = module commun (jamais modifié ici) ; jamais de prix ; téléphone seulement si la case
  // « Montrer mon numéro » est cochée. À l'écran tout de suite, et par e-mail (api-email.clicvia.com relit la marque et le modèle sur l'annonce). Jamais bloquant.
  // 27/12/2026 (Ahmed : « combien de fois le PDF est téléchargé ? ») : nombres anonymes, lus par le tableau de bord privé
  const compterAffiche = (quoi) => { try { window.goatcounter.count({ path: "/ma-voiture-tunisie/bouton/affiche-" + quoi, title: "Affiche : " + quoi, event: true }); } catch (e) { /* rien */ } };
  function affiche(code, ch, cle) {
    const z = $("depot-affiche"), telephone = c("afficher").checked ? v("telephone") : "", P = window.PANNEAU;
    if (P) try {
      const a = { site: "voiture", transaction: ch.tr, cat: ch.cat, marque: ch.marque, modele: ch.modele, annee: ch.annee, telephone, url: P.adresseVoiture(code) }, b = z.querySelector("a");
      z.querySelector("img").src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(P.svg(a));
      b.href = URL.createObjectURL(new Blob([P.pdf(a)], { type: "application/pdf" })); b.download = P.nom(a);
      compterAffiche("prete"); b.onclick = () => compterAffiche("pdf");
      z.hidden = false;
    } catch (e) { z.hidden = true; }
    fetch("https://api-email.clicvia.com/affiche", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ site: "voiture", langue: AR ? "ar" : "fr", email: v("email"), piege: v("_gotcha"), telephone, code, cle }) })
      .then((r) => { if (r.ok) $("affiche-mail").hidden = false; }, () => {});
  }
})();
