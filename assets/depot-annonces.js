/* DÉPÔT D'ANNONCES (27/12/2026, Ahmed : « ce module doit être prêt pour tout autre nouveau site d'annonces »). MODULE COMMUN : copie exacte dans assets/ de
   chaque site (projets-ahmed, « outils communs/depot-annonces ») ; ne pas la modifier là-bas. Service : photos.clicvia.com (« outils communs/depot-photos »).
   DEPOT_ANNONCES.photos(zone) : 4 photos au plus, réduites et réécrites dans le téléphone (la position GPS de la photo disparaît).
   DEPOT_ANNONCES.envoyer(annonce, photos, dire) -> { ok, code, recues } ou { erreur } ; la clé de l'annonce reste dans CE téléphone (retrait en 1 geste).
   DEPOT_ANNONCES.lire / numero / signaler / retirer / mienne : page d'une annonce. */
(function () {
  "use strict";
  var API = "https://photos.clicvia.com", MAX = 4, OCTETS = 215 * 1024, CLES = "clicvia-mes-annonces";
  var T = function (fr, ar) { return document.documentElement.lang === "ar" ? ar : fr; };
  var hasard = function (n) { return [].map.call(crypto.getRandomValues(new Uint8Array(n)), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); };
  function ouvrir(f) {
    var secours = function () { return new Promise(function (ok, non) {
      var u = URL.createObjectURL(f), i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { URL.revokeObjectURL(u); non(new Error("image")); }; i.src = u; }); };
    return window.createImageBitmap ? createImageBitmap(f, { imageOrientation: "from-image" }).catch(secours) : secours();
  }
  function dessiner(i, cote) {
    var l = i.width, h = i.height, k = Math.min(1, cote / Math.max(l, h)), c = document.createElement("canvas");
    if (!l || !h) throw new Error("image");
    c.width = Math.max(1, Math.round(l * k)); c.height = Math.max(1, Math.round(h * k));
    var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
    return c;
  }
  function reduire(f) {
    return ouvrir(f).then(function (i) {
      var essais = [[1280, .8], [1280, .68], [1280, .55], [1024, .6], [800, .55], [640, .5]], mini = dessiner(i, 220).toDataURL("image/jpeg", .7);
      function suite(n) {
        if (n >= essais.length) return Promise.reject(new Error("poids"));
        return new Promise(function (ok) { dessiner(i, essais[n][0]).toBlob(ok, "image/jpeg", essais[n][1]); })
          .then(function (b) { return b && b.type === "image/jpeg" && b.size <= OCTETS ? { blob: b, mini: mini } : suite(n + 1); });
      }
      return suite(0);
    });
  }
  /* zone : .dp-liste (ul), input[type=file], .dp-ajouter (label), .dp-note (role=status) */
  function photos(z) {
    var liste = [], enCours = 0, note = function (t) { z.querySelector(".dp-note").textContent = t; };
    function montrer() {
      var l = z.querySelector(".dp-liste"); l.innerHTML = "";
      liste.forEach(function (x, i) {
        var li = document.createElement("li"), im = document.createElement("img"), b = document.createElement("button");
        im.src = x.mini; im.alt = T("Photo " + (i + 1), "صورة " + (i + 1)); b.type = "button"; b.textContent = "✕"; b.setAttribute("aria-label", T("Retirer la photo " + (i + 1), "حذف الصورة " + (i + 1)));
        b.addEventListener("click", function () { liste.splice(i, 1); note(""); montrer(); });
        li.appendChild(im); li.appendChild(b); l.appendChild(li);
      });
      z.querySelector(".dp-ajouter").hidden = liste.length + enCours >= MAX;
    }
    z.querySelector("input").addEventListener("change", function (e) {
      var tous = [].slice.call(e.target.files || []), f = tous.slice(0, Math.max(0, MAX - liste.length - enCours)), rate = 0;
      e.target.value = "";
      if (!f.length) return;
      enCours += f.length; montrer(); note(T("Préparation des photos…", "جارٍ تجهيز الصور…"));
      f.reduce(function (p, x) {
        return p.then(function () { return reduire(x); }).then(function (r) { liste.push(r); }, function () { rate++; }).then(function () { enCours--; montrer(); });
      }, Promise.resolve()).then(function () {
        note(rate ? T("Une photo n’a pas pu être lue : essayez-en une autre.", "تعذّرت قراءة صورة: جرّب صورة أخرى.") : tous.length > f.length ? T("4 photos au plus.", "4 صور على الأكثر.") : "");
      });
    });
    montrer();
    return { liste: function () { return liste.slice(); }, enCours: function () { return enCours > 0; }, vider: function () { liste = []; note(""); montrer(); } };
  }
  function poster(chemin, corps) {
    return fetch(API + chemin, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) })
      .then(function (r) { return Promise.resolve().then(function () { return r.json(); }).catch(function () { return {}; }).then(function (d) { return r.ok ? d : { erreur: d.erreur || "service" }; }); }, function () { return { erreur: "reseau" }; });
  }
  function cles() { try { return JSON.parse(localStorage.getItem(CLES) || "{}") || {}; } catch (e) { return {}; } }
  function garder(c) { try { localStorage.setItem(CLES, JSON.stringify(c)); } catch (e) { /* mémoire bloquée : retrait par « Votre avis » */ } }
  function envoyer(a, ph, dire) {
    var code = hasard(5), cle = hasard(16), recues = 0;
    function une(b, essai) {
      return fetch(API + "/photo?site=" + a.site + "&code=" + code + "&n=" + recues + "&cle=" + cle, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: b })
        .then(function (r) { return r.ok || (essai && r.status === 409) ? true : r.status >= 500 && !essai ? une(b, 1) : false; }, function () { return essai ? false : une(b, 1); });
    }
    return ph.reduce(function (p, x, i) {
      return p.then(function () { dire(i + 1, ph.length); return une(x.blob, 0); }).then(function (ok) { if (ok) recues++; });
    }, Promise.resolve()).then(function () {
      a.code = code; a.cle = cle; a.photos = recues;
      return poster("/annonce", a);
    }).then(function (r) {
      if (!r.ok) return r;
      var c = cles(); c[a.site + ":" + code] = cle; garder(c);
      return { ok: true, code: code, cle: cle, recues: recues, fin: r.fin };
    });
  }
  var ERREURS = { lien: ["Retirez le lien ou l’e-mail du texte.", "احذف الرابط أو البريد من النص."], mot: ["Un mot du texte n’est pas accepté.", "كلمة في النص غير مقبولة."],
    numero: ["Écrivez votre numéro seulement dans la case Téléphone.", "اكتب رقمك في خانة الهاتف فقط."], prix: ["Vérifiez le prix, en dinars.", "تحقق من السعر بالدينار."], annee: ["Vérifiez l’année.", "تحقق من السنة."],
    titre: ["Le titre est trop court.", "العنوان قصير جدًا."], telephone: ["Vérifiez le téléphone : 8 chiffres.", "تحقق من الهاتف: 8 أرقام."], email: ["Vérifiez l’e-mail.", "تحقق من البريد الإلكتروني."],
    doublon: ["Cette annonce est déjà en ligne.", "هذا الإعلان منشور من قبل."], "trop d'annonces": ["3 annonces en ligne au plus par numéro. Retirez-en une d’abord.", "3 إعلانات على الأكثر لكل رقم. احذف واحدًا أولًا."],
    "refusée": ["Ce lien n’est plus valable : l’annonce est terminée ou supprimée.", "هذا الرابط لم يعد صالحًا: الإعلان انتهى أو حُذف."],
    "trop de demandes": ["Trop d’envois aujourd’hui. Réessayez demain.", "محاولات كثيرة اليوم. حاول غدًا."], reseau: ["Pas de connexion. Votre texte est gardé : réessayez.", "لا يوجد اتصال. نصك محفوظ: حاول من جديد."] };
  window.DEPOT_ANNONCES = {
    photos: photos, envoyer: envoyer,
    erreur: function (e) { var x = ERREURS[e] || ["L’envoi n’a pas marché. Vérifiez les cases, puis réessayez.", "تعذّر الإرسال. تحقق من الخانات ثم حاول."]; return T(x[0], x[1]); },
    lire: function (site, code) { return fetch(API + "/annonce/" + site + "/" + code + ".json").then(function (r) { return r.json(); }, function () { return { erreur: "reseau" }; }); },
    photo: function (site, code, i) { return API + "/" + site + "/" + code + "/" + i + ".jpg"; },
    numero: function (site, code) { return poster("/numero", { site: site, code: code }); },
    signaler: function (site, code) { return poster("/signaler", { site: site, code: code }); },
    // LIEN PRIVÉ (31/12/2026, Ahmed) : deposer/?gerer=<code>#cle=<clé>, reçu par e-mail ; la clé (après « # ») n'est jamais envoyée au site ni aux statistiques
    gerer: function (site) {
      var code = (/[?&]gerer=([0-9a-f]{10})(?:&|$)/.exec(location.search) || [])[1], cle = (/^#cle=([0-9a-f]{32})$/.exec(location.hash) || [])[1];
      if (!code) return null;
      cle = cle || cles()[site + ":" + code] || "";
      return { code: code, cle: cle };
    },
    lireMienne: function (site, g) { return poster("/mienne", { site: site, code: g.code, cle: g.cle }); },
    modifier: function (site, g, a) { a.site = site; a.code = g.code; a.cle = g.cle; return poster("/modifier", a); },
    supprimer: function (site, g) { return poster("/retirer", { site: site, code: g.code, cle: g.cle }).then(function (r) { if (r.ok) { var c = cles(); delete c[site + ":" + g.code]; garder(c); } return r; }); },
    controler: function (a) { return poster("/annonce", a); },
    garderCle: function (site, code, cle) { var c = cles(); c[site + ":" + code] = cle; garder(c); },
    mienne: function (site, code) { return !!cles()[site + ":" + code]; },
    retirer: function (site, code) { var c = cles(), k = site + ":" + code; return poster("/retirer", { site: site, code: code, cle: c[k] || "" }).then(function (r) { if (r.ok) { delete c[k]; garder(c); } return r; }); }
  };
})();
