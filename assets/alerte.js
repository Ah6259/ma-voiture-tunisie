/* Auto Moto Tunisie — « Être alerté » (24/12/2026, règle d'Ahmed : tout site d'annonces a une alerte « nouvelles annonces »).
   Les filtres choisis deviennent un lien Telegram ; la personne appuie sur « Démarrer » et le robot du dépôt PRIVÉ voiture-pass
   (tools/alertes.py) lui signale les annonces nouvelles. Le site ne demande et ne garde aucune donnée personnelle.
   ROBOT vide = robot pas encore créé chez Telegram : AUCUN bouton n'est montré (jamais une alerte qui ne marche pas).
   CODE (même format dans tools/alertes.py, lire_code ; le changer = un nouveau numéro, l'ancien reste lu) :
     a1_<cat>_<marque>_<modele>_<gouv>_<prix max>_<annee min>_<km max en milliers>_<energie><boite>     « x » = indifférent
     64 caractères au plus (Telegram), langue « _ar » comprise ; trop long : km, puis année, puis énergie/boîte, puis modèle retirés. */
(function () {
  const ROBOT = "AlerteAutoMotoTunisieBot";
  const bouton = document.getElementById("voir-n"), main = document.querySelector('main.vo[data-mode="vente"]');
  if (!main || !bouton || !window.voAnnonces) return;
  const AR = document.documentElement.lang === "ar", T = (fr, ar) => (AR ? ar : fr), $ = (id) => document.getElementById(id);
  const CAT = { voiture: "vo", moto: "mo", utilitaire: "ut", camion: "ca", bus: "bu", camping: "cp", chantier: "ch", agricole: "ag", chariot: "cr", piece: "pi" };
  const EN = { essence: "e", diesel: "d", hybride: "h", electrique: "l", "essence+gpl": "g" }, BO = { manuelle: "m", automatique: "a" };
  const G2 = { tunis: "tu", ariana: "an", "ben-arous": "ba", manouba: "mn", nabeul: "na", zaghouan: "za", bizerte: "bz", beja: "be", jendouba: "je", "le-kef": "ke",
    siliana: "si", sousse: "so", monastir: "mo", mahdia: "md", sfax: "sf", kairouan: "ka", kasserine: "ks", "sidi-bouzid": "sb", gabes: "gb", medenine: "me",
    tataouine: "ta", gafsa: "gf", tozeur: "to", kebili: "kb" };
  const inverse = (o, v) => Object.keys(o).find((k) => o[k] === v) || "";
  const slug = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const entier = (v, max) => { const n = Math.floor(+v); return n > 0 && n <= max ? String(n) : "x"; };

  function code(c, max) {
    const p = ["a1", CAT[c.cat] || "x", slug(c.marque) || "x", (slug(c.marque) && slug(c.modele)) || "x", G2[c.gouv] || "x", entier(c.pmax, 99999999),
      entier(c.amin, 2100), entier(c.kmax / 1000, 9999), (EN[c.energie] || "x") + (BO[c.boite] || "x")];
    for (const i of [7, 6, 8, 3]) if (p.join("_").length > (max || 64)) p[i] = i === 8 ? "xx" : "x";
    return p.join("_");
  }
  function lire(k) {
    const p = String(k || "").replace(/_(ar|fr)$/, "").split("_");
    if (p.length !== 9 || p[0] !== "a1") return null;
    const v = (x) => (x === "x" ? "" : x);
    return { cat: inverse(CAT, p[1]), marque: v(p[2]), modele: v(p[3]), gouv: inverse(G2, p[4]), pmax: v(p[5]), amin: v(p[6]), kmax: v(p[7]) && p[7] + "000", energie: inverse(EN, p[8][0]), boite: inverse(BO, p[8][1]) };
  }
  const val = (id) => { const e = $(id); return e && !e.closest("[hidden]") ? e.value : ""; };
  const choix = () => ({ cat: voAnnonces.etat.cat, marque: val("f-marque"), modele: val("f-modele"), gouv: val("f-gouv") || voAnnonces.etat.moi, pmax: val("f-pmax"),
    amin: val("f-amin"), kmax: val("f-kmax"), energie: val("f-energie"), boite: val("f-boite") });
  const mot = (id) => { const s = $(id); return s && s.value ? s.options[s.selectedIndex].textContent.replace(/ \([^)]*\)$/, "").trim() : ""; };
  const nb = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  function resume(c) {
    const cat = document.querySelector('#cats button[aria-pressed="true"]');
    const g = c.gouv && [...$("moi").options].find((o) => o.value === c.gouv);
    return [cat ? cat.textContent.trim() : "", [mot("f-marque"), mot("f-modele")].filter(Boolean).join(" "), g ? g.textContent : T("toute la Tunisie", "كل تونس"),
      +c.pmax > 0 ? T(`${nb(c.pmax)} DT au plus`, `\u2066${nb(c.pmax)}\u2069 د على الأكثر`) : "", c.amin ? T(`${c.amin} ou plus récente`, `\u2066${c.amin}\u2069 أو أحدث`) : "",
      +c.kmax > 0 ? T(`${nb(c.kmax)} km au plus`, `\u2066${nb(c.kmax)}\u2069 كم على الأكثر`) : "", mot("f-energie"), mot("f-boite")].filter(Boolean).join(" · ");
  }
  window.ALERTE = { code, lire, choix };       // crochet des tests

  // lien d'un message du robot (« ?alerte=CODE ») : mêmes filtres, les plus récentes d'abord
  let recu = null;
  try { recu = lire(new URLSearchParams(location.search).get("alerte")); } catch (e) { recu = null; }
  if (recu) voAnnonces.charger().then((d) => {
    if (!d) return;
    const b = document.querySelector(`#cats button[data-cat="${recu.cat}"]`);
    if (b) b.click();
    const mettre = (id, v) => { const e = $(id); if (!e || !v) return;
      e.value = e.tagName === "SELECT" ? ([...e.options].find((o) => o.value === v || slug(o.value || o.textContent) === v) || { value: "" }).value : v;
      if (e.tagName === "SELECT") e.dispatchEvent(new Event("change", { bubbles: true })); };
    mettre("f-marque", recu.marque);
    ["modele", "gouv", "pmax", "amin", "kmax", "energie", "boite"].forEach((k) => mettre("f-" + k, recu[k]));
    voAnnonces.lancer();
  });

  const robot = window.ROBOT_ALERTE_ESSAI || ROBOT;     // _ESSAI : tests seulement
  if (!/^[A-Za-z]\w{4,31}$/.test(robot)) return;
  bouton.insertAdjacentHTML("afterend", `<button type="button" class="btn-alerte" id="btn-alerte" aria-expanded="false" aria-controls="alerte">${T("Créer mon alerte avec ces filtres", "أنشئ تنبيهي بهذه التصفية")}</button>
    <div class="alerte" id="alerte" hidden><p class="note">${T("Choisissez d’abord la marque, le modèle ou le prix, juste au-dessus.", "اختر أولاً الماركة أو الطراز أو السعر، في الأعلى مباشرة.")}</p><p><b>${T("Votre alerte :", "تنبيهك:")}</b> <span id="alerte-resume"></span></p>
    <p class="note">${T("Gratuit, sans inscription.", "مجاناً ودون تسجيل.")}</p>
    <a class="btn-principal" id="alerte-lien" target="_blank" rel="noopener">${T("Recevoir sur Telegram", "استلم على تيليغرام")}</a>
    <p class="note">${T("Dans Telegram, appuyez sur « Démarrer ». La confirmation arrive en moins de 24 heures.", "في تيليغرام اضغط على «ابدأ». يصلك التأكيد في أقل من 24 ساعة.")}</p></div>`);
  const zone = $("alerte"), btn = $("btn-alerte");
  function maj() {
    const c = choix(), s = AR ? "_ar" : "";
    $("alerte-resume").textContent = resume(c);
    $("alerte-lien").href = "https://t.me/" + robot + "?start=" + code(c, 64 - s.length) + s;
  }
  const ouvrir = (oui) => { zone.hidden = !oui; btn.setAttribute("aria-expanded", String(oui)); voAnnonces.charger().then(maj); maj(); };
  btn.addEventListener("click", () => ouvrir(zone.hidden));
  // bandes « Être alerté » sous la recherche et sous la liste (24/12/2026, Ahmed : « il est caché, je ne l'ai pas trouvé ») : elles ouvrent l'alerte et montrent les filtres
  document.querySelectorAll("[data-ouvrir-alerte]").forEach((b) => b.addEventListener("click", () => {
    ouvrir(true);
    const f = $("f-marque") && $("f-marque").offsetParent ? $("f-marque") : bouton;
    if (f.scrollIntoView) f.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    try { window.goatcounter.count({ path: "/ma-voiture-tunisie/bouton/alerte-bande" + (b.classList.contains("bas") ? "-bas" : ""), title: "Bande alerte", event: true }); } catch (x) { /* rien */ }
  }));
  ["input", "change", "click"].forEach((e) => main.addEventListener(e, () => { if (!zone.hidden) setTimeout(maj, 0); }));
  $("alerte-lien").addEventListener("click", () => { try { window.goatcounter.count({ path: "/ma-voiture-tunisie/bouton/alerte-telegram", title: "Alerte Telegram", event: true }); } catch (x) { /* rien */ } });
})();
