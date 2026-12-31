/* Page d'UNE annonce publiée chez nous (27/12/2026) : annonce/?id=<code>. Le numéro n'est lu qu'au toucher de « Appeler ». */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id); if (!$("fiche")) return;
  const AR = document.documentElement.lang === "ar", T = (fr, ar) => (AR ? ar : fr), D = window.DEPOT_ANNONCES, SITE = "voiture";
  const code = new URLSearchParams(location.search).get("id") || "", nb = (n) => { const t = Number(n).toLocaleString("fr-FR").replace(/[\u202f\u00a0]/g, " "); return AR ? "\u2066" + t + "\u2069" : t; };
  const absente = (t) => { $("fi-etat").textContent = t; };
  const NOMS = { essence: T("Essence", "بنزين"), diesel: T("Diesel", "ديزل"), hybride: T("Hybride", "هجينة"), electrique: T("Électrique", "كهربائية"), "essence+gpl": T("Essence + GPL", "بنزين + غاز"), automatique: T("Automatique", "أوتوماتيك"), manuelle: T("Manuelle", "يدوية"),
    neuf: T("Neuf", "جديد"), occasion: T("Occasion", "مستعمل") };
  const GOUV = { tunis: "تونس", ariana: "أريانة", "ben-arous": "بن عروس", manouba: "منوبة", nabeul: "نابل", zaghouan: "زغوان", bizerte: "بنزرت", beja: "باجة", jendouba: "جندوبة", "le-kef": "الكاف", siliana: "سليانة", kairouan: "القيروان", kasserine: "القصرين", "sidi-bouzid": "سيدي بوزيد",
    sousse: "سوسة", monastir: "المنستير", mahdia: "المهدية", sfax: "صفاقس", gafsa: "قفصة", tozeur: "توزر", kebili: "قبلي", gabes: "قابس", medenine: "مدنين", tataouine: "تطاوين" };
  if (!/^[0-9a-f]{10}$/.test(code)) return absente(T("Cette annonce n’existe pas.", "هذا الإعلان غير موجود."));
  D.lire(SITE, code).then((r) => {
    const a = r && r.annonce;
    if (!a) return absente(r && r.erreur === "reseau" ? T("Pas de connexion. Réessayez.", "لا يوجد اتصال. حاول من جديد.") : T("Cette annonce n’est plus en ligne.", "لم يعد هذا الإعلان منشورًا."));
    $("fi-etat").hidden = true; $("fi-corps").hidden = false;
    $("fi-titre").textContent = a.titre; document.title = a.titre + " | " + T("Auto Moto Tunisie", "أوتو موتو تونس");
    for (let i = 0; i < a.photos; i++) { const im = document.createElement("img"); im.src = D.photo(SITE, code, i); im.alt = a.titre + " (" + (i + 1) + ")"; im.loading = i ? "lazy" : "eager"; im.width = 640; im.height = 480; $("fi-photos").appendChild(im); }
    $("fi-prix").textContent = nb(a.prix) + T(" DT", " د") + (a.tr === "location" ? T(" (location)", " (كراء)") : "");
    [[a.marque, a.modele].filter(Boolean).join(" "), a.annee, a.km != null ? nb(a.km) + T(" km", " كم") : "", NOMS[a.energie], NOMS[a.boite], a.cv ? a.cv + T(" CV", " خيول") : "", NOMS[a.etat]].filter(Boolean)
      .forEach((x) => { const li = document.createElement("li"); li.textContent = x; $("fi-cles").appendChild(li); });
    const g = AR ? GOUV[a.gouv] : String(a.gouv).split("-").map((x) => x[0].toUpperCase() + x.slice(1)).join(" ");
    $("fi-lieu").textContent = [a.deleg, g].filter(Boolean).join(", ");
    if (a.zone) { const l = document.createElement("a"); l.href = `https://www.openstreetmap.org/?mlat=${+a.zone[0]}&mlon=${+a.zone[1]}#map=15/${+a.zone[0]}/${+a.zone[1]}`; l.target = "_blank"; l.rel = "noopener"; l.textContent = T("Voir la zone", "عرض المنطقة"); $("fi-lieu").append(" · ", l); }
    $("fi-texte").textContent = a.texte || ""; $("fi-texte").hidden = !a.texte;
    $("fi-date").textContent = T("Publiée le ", "نُشر في ") + a.date.split("-").reverse().join("/") + (a.nom ? T(" par ", " من طرف ") + a.nom : "");
    const s = $("fi-statut"), ap = $("fi-appeler"); ap.hidden = !a.tel;
    if (!a.tel) s.textContent = T("Le vendeur n’a pas montré son numéro.", "لم يُظهر البائع رقمه.");
    ap.addEventListener("click", () => { ap.disabled = true; D.numero(SITE, code).then((r2) => { ap.disabled = false;
      if (!r2.ok) { s.textContent = D.erreur(r2.erreur); return; }
      const l = document.createElement("a"); l.className = "btn-principal"; l.dir = "ltr"; l.href = "tel:+216" + r2.numero; l.textContent = r2.numero.replace(/(\d\d)(\d{3})(\d{3})/, "$1 $2 $3"); ap.replaceWith(l); l.focus(); }); });
    const mienne = D.mienne(SITE, code), re = $("fi-retirer"), si = $("fi-signaler"); re.hidden = !mienne; si.hidden = mienne;
    if (mienne) { const m = document.createElement("a"); m.className = "da-lien"; m.href = "../deposer/?gerer=" + code; m.textContent = T("Modifier mon annonce", "تعديل إعلاني"); re.before(m); }
    let sur = false;
    re.addEventListener("click", () => {
      if (!sur) { sur = true; re.textContent = T("Oui, retirer définitivement", "نعم، حذف نهائي"); return; }
      re.disabled = true; D.retirer(SITE, code).then((x) => { if (x.ok) { $("fi-corps").hidden = true; $("fi-etat").hidden = false; absente(T("Votre annonce et ses photos sont effacées.", "حُذف إعلانك وصوره.")); } else { re.disabled = false; s.textContent = D.erreur(x.erreur); } });
    });
    si.addEventListener("click", () => { si.disabled = true; D.signaler(SITE, code).then((x) => { s.textContent = x.ok ? T("Merci, c’est noté.", "شكرًا، تم التسجيل.") : D.erreur(x.erreur); if (!x.ok) si.disabled = false; }); });
  });
})();
