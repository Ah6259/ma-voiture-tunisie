/* FORMULAIRE DE DÉPÔT (31/12/2026, Ahmed). MODULE COMMUN : copie exacte dans assets/ de chaque site d'annonces, avec formulaire-depot.css
   (projets-ahmed, « outils communs/depot-annonces ») ; ne pas le modifier là-bas. Le style se charge tout seul (même dossier, même ?v=).
   DEPOT_FORM.verifier(form, statut) -> true si tout est rempli ; sinon chaque case qui manque est rouge, clignote, et la liste est dite.
   DEPOT_FORM.marquer(cases, statut) : la même chose pour des cases choisies (réponse du service).
   DEPOT_FORM.apercu({ form, statut, badge, titre, prix, faits, lieu, texte, contact, photos, publier }) -> { occupe(oui), fermer(garderCache) }
   DEPOT_FORM.lien(url, libelle, classe) -> bloc « Voir mon annonce » + adresse + « Copier le lien ». */
(function () {
  "use strict";
  var src = (document.currentScript && document.currentScript.src) || "";
  if (src) { var css = document.createElement("link"); css.rel = "stylesheet"; css.href = src.replace("formulaire-depot.js", "formulaire-depot.css"); document.head.appendChild(css); }
  var T = function (fr, ar) { return document.documentElement.lang === "ar" ? ar : fr; };
  function el(nom, classe, texte) { var e = document.createElement(nom); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; }
  function bouton(classe, texte, f) { var b = el("button", classe, texte); b.type = "button"; b.addEventListener("click", f); return b; }
  function voir(e, ou) { if (e && e.scrollIntoView) e.scrollIntoView({ behavior: "smooth", block: ou }); }

  function nom(c) {
    var l = c.closest("label"), s = l && l.querySelector("span"), t = s ? s.textContent.replace(/\s*\([^)]*\)/g, "").trim() : c.name;
    if (c.type !== "checkbox") return t;
    var mots = t.split(/\s+/);
    return T("la case « ", "الخانة « ") + mots.slice(0, 5).join(" ") + (mots.length > 5 ? "…" : "") + " »";
  }
  function demarquer(c) {
    c.classList.remove("faux"); c.removeAttribute("aria-invalid");
    var l = c.closest("label"); if (l) l.classList.remove("df-manque", "df-vide", "df-corriger");
  }
  function marquer(cases, statut) {
    var phrase = function (debut, l) { return l.length ? debut + l.map(nom).join(", ") + "." : ""; };
    var vide = function (c) { return c.type === "checkbox" ? !c.checked : !c.value && !(c.validity && c.validity.badInput); };
    cases.forEach(function (c) {
      var l = c.closest("label");
      demarquer(c);
      if (l) { void l.offsetWidth; l.classList.add("df-manque", vide(c) ? "df-vide" : "df-corriger"); }   // relue : le clignotement recommence à chaque clic
      c.classList.add("faux"); c.setAttribute("aria-invalid", "true");
    });
    if (statut) statut.textContent = [phrase(T("Il manque : ", "ينقص: "), cases.filter(vide)), phrase(T("À corriger : ", "للتصحيح: "), cases.filter(function (c) { return !vide(c); }))].filter(Boolean).join(" ");
    var un = cases[0], l1 = un && un.closest("label"), cible = l1 && l1.querySelector(".sj-bouton") || un;   // .sj-bouton : liste dessinée par le site
    if (cible) { cible.focus({ preventScroll: true }); voir(l1 || un, "center"); }
  }
  function verifier(form, statut) {
    if (!form.getAttribute("data-df")) {
      form.setAttribute("data-df", "1");
      var suivre = function (e) {
        if (!e.target.classList.contains("faux") || !e.target.checkValidity()) return;
        demarquer(e.target);
        if (statut && !form.querySelector(".faux")) statut.textContent = "";
      };
      form.addEventListener("input", suivre); form.addEventListener("change", suivre);
    }
    [].forEach.call(form.querySelectorAll(".faux"), demarquer);
    if (form.checkValidity()) return true;
    // une liste encore grisée (délégation avant le gouvernorat) manque aussi : dite tout de suite, pas au 2e essai
    marquer([].filter.call(form.elements, function (c) { return c.name && (!c.checkValidity() || (c.disabled && c.required && !c.value)); }), statut);
    return false;
  }

  function apercu(o) {
    var z = el("section", "df-apercu"), carte = el("article", "df-carte"), place = document.createComment("statut"), h = el("h2", "", T("Aperçu de votre annonce", "معاينة إعلانك"));
    h.tabIndex = -1;
    z.appendChild(h);
    z.appendChild(el("p", "df-aide", o.modifier ? T("Rien n’est encore changé.", "لم يتغير شيء بعد.") : T("Rien n’est encore publié.", "لم يُنشر شيء بعد.")));
    if (o.photos && o.photos.length) {
      var ph = el("div", "df-photos");
      o.photos.forEach(function (x, i) {
        var im = el("img"); im.alt = T("Photo ", "صورة ") + (i + 1); im.src = x.mini;
        try { var r = new FileReader(); r.onload = function () { im.src = r.result; }; r.readAsDataURL(x.blob); } catch (e) { /* la petite photo reste */ }
        ph.appendChild(im);
      });
      carte.appendChild(ph);
    }
    if (o.badge) carte.appendChild(el("span", "df-badge", o.badge));
    if (o.prix) carte.appendChild(el("p", "df-prix", o.prix));
    carte.appendChild(el("h3", "", o.titre));
    [[o.lieu, "df-lieu"], [(o.faits || []).filter(Boolean).join(" · "), "df-faits"], [o.texte, "df-texte"], [o.contact, "df-contact"]].forEach(function (x) { if (x[0]) carte.appendChild(el("p", x[1], x[0])); });
    z.appendChild(carte);
    var envoyer = bouton("df-publier", o.modifier ? T("Enregistrer", "حفظ") : T("Publier mon annonce", "انشر إعلاني"), function () { if (!envoyer.disabled) o.publier(); });
    var modifier = bouton("df-modifier", T("Modifier", "تعديل"), function () { o.statut.textContent = ""; moi.fermer(); voir(o.form, "start"); });
    var actions = el("div", "df-actions"); actions.appendChild(envoyer); actions.appendChild(modifier); z.appendChild(actions);
    // la ligne d'état (« Envoi… ») suit le visiteur dans l'aperçu, puis reprend sa place
    o.statut.textContent = ""; o.statut.parentNode.insertBefore(place, o.statut); z.appendChild(o.statut);
    o.form.parentNode.insertBefore(z, o.form.nextSibling); o.form.hidden = true;
    h.focus({ preventScroll: true }); voir(z, "start");
    var moi = {
      occupe: function (oui) { envoyer.disabled = modifier.disabled = !!oui; },
      fermer: function (garderCache) { if (!z.parentNode) return; place.parentNode.replaceChild(o.statut, place); z.parentNode.removeChild(z); o.form.hidden = !!garderCache; }
    };
    return moi;
  }

  function lien(url, libelle, classe) {
    var z = el("div", "df-lien"), a = el("a", classe, libelle), adresse = el("p", "df-adresse", url.replace(/^https:\/\//, "")), ok = T("Lien copié", "تم نسخ الرابط");
    a.href = url; adresse.dir = "ltr";
    var b = bouton("df-modifier", T("Copier le lien", "نسخ الرابط"), function () {
      var choisir = function () { var s = window.getSelection(), r = document.createRange(); r.selectNodeContents(adresse); s.removeAllRanges(); s.addRange(r); };   // copie refusée : l'adresse est sélectionnée
      try { navigator.clipboard.writeText(url).then(function () { b.textContent = ok; }, choisir); } catch (e) { choisir(); }
    });
    var actions = el("div", "df-actions"); if (libelle) actions.appendChild(a); actions.appendChild(b);
    z.appendChild(actions); z.appendChild(adresse);
    return z;
  }
  // « Il reste N caractères » sous un texte (31/12/2026, Ahmed)
  function compteur(c) {
    var max = +c.getAttribute("maxlength"), p = el("span", "df-reste"), n = Number(max).toLocaleString("fr-FR");
    function dire() { var r = max - c.value.length; p.textContent = r === max ? T(n + " caractères au plus", n + " حرف على الأكثر") : T("Il reste " + r + " caractère" + (r > 1 ? "s" : ""), "بقي " + r + " حرف"); }
    c.addEventListener("input", dire); if (c.form) c.form.addEventListener("reset", function () { setTimeout(dire, 0); });
    c.parentNode.insertBefore(p, c.nextSibling); dire();
    return dire;
  }
  /* Page « Modifier ou supprimer » (lien privé). o : { form, titre (h1), cacher: [éléments], supprimer() -> promesse { ok }, erreur(code) } */
  function gestion(o) {
    var z = el("div", "df-gestion"), s = el("p", "df-etat"), sur = false;
    s.setAttribute("role", "status");
    var b = bouton("df-supprimer", T("Supprimer mon annonce", "حذف إعلاني"), function () {
      if (!sur) { sur = true; b.textContent = T("Oui, supprimer définitivement", "نعم، حذف نهائي"); return; }
      b.disabled = true;
      o.supprimer().then(function (r) {
        if (!r.ok) { b.disabled = false; s.textContent = o.erreur(r.erreur); return; }
        b.hidden = true; o.form.hidden = true; s.textContent = o.supprimee; voir(z, "center");
      });
    });
    z.appendChild(el("p", "df-aide", T("Changez ce que vous voulez, puis enregistrez.", "غيّر ما تريد ثم احفظ."))); z.appendChild(b); z.appendChild(s);
    if (o.titre) o.titre.textContent = T("Modifier ou supprimer votre annonce", "تعديل إعلانك أو حذفه");
    (o.cacher || []).forEach(function (x) { if (x) { x.hidden = true; [].forEach.call(x.matches("input,select,textarea") ? [x] : x.querySelectorAll("input,select,textarea"), function (c) { c.required = false; }); } });
    o.form.parentNode.insertBefore(z, o.form);
    return { fini: function (t) { b.hidden = true; z.firstChild.hidden = true; o.form.hidden = true; s.textContent = t; voir(z, "center"); } };
  }
  window.DEPOT_FORM = { verifier: verifier, marquer: marquer, apercu: apercu, lien: lien, compteur: compteur, gestion: gestion };
})();
