/* POSITION D'UN BIEN (27/12/2026, Ahmed : « comme sur la plateforme de l'infirmier et du tabib… c'est une règle générale pour tous les sites d'annonces », § 103).
   MODULE COMMUN (projets-ahmed, « outils communs/position-bien/position.js ») : copie exacte dans assets/ de chaque site, ne pas la modifier là-bas.
   Deux façons : « Je suis sur place » (GPS, meilleure lecture pendant 20 s, à CONFIRMER, § 99.12) ou toucher la carte. Le point exact ne quitte JAMAIS le
   téléphone : valeur() rend le centre d'une case fixe de ~300 m (toujours la même pour le même endroit : renvoyer l'annonce ne révèle rien de plus).
   POSITION_BIEN.installer(zone, { depart: () => Promise -> [lat, lon, zoom], controle: (lat, lon) => Promise -> "" ou nom du lieu choisi }) */
(function () {
  "use strict";
  var LIB = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.",
      SRI = { js: "sha512-puJW3E/qXDqYp9IfhAI54BJEaWIfloJ7JWs7OeD5i6ruC9JZL1gERT1wjtwXFlh7CjE7ZJ+/vcRZRkIYIb6p4g==", css: "sha512-h9FcoyWjHcOcmEVkxOfTLnmZFWIH0iZhZT1H2TbOq55xssQGEJHEaIm+PgoUaZbRvQTNTluNOEfb1ZRy6D3BOw==" };
  var PAS = 0.003, T = function (fr, ar) { return document.documentElement.lang === "ar" ? ar : fr; }, attente = null;
  function flouter(la, lo) { return (Math.round(la / PAS) * PAS).toFixed(3) + "," + (Math.round(lo / PAS) * PAS).toFixed(3); }
  function enTunisie(la, lo) { return la > 30.2 && la < 37.6 && lo > 7.4 && lo < 11.7; }
  function km(a, b, c, d) { var y = (a - c) * 111, x = (b - d) * 111 * Math.cos((a + c) * Math.PI / 360); return Math.sqrt(x * x + y * y); }
  function leaflet() {
    if (window.L && window.L.map) return Promise.resolve();
    if (!attente) attente = Promise.all(["css", "js"].map(function (t) { return new Promise(function (ok, ko) {
      var e = document.createElement(t === "js" ? "script" : "link");
      if (t === "css") e.rel = "stylesheet";
      e.integrity = SRI[t]; e.crossOrigin = "anonymous"; e.onload = ok; e.onerror = function () { attente = null; ko(new Error("carte")); };
      e[t === "js" ? "src" : "href"] = LIB + t; document.head.appendChild(e); }); }));
    return attente;
  }
  function installer(z, o) {
    var q = function (s) { return z.querySelector(s); }, carte = null, epingle = null, rond = null, veille = null, minuterie = null, point = null, confirme = false, ouverture = null;
    var bloc = q(".pb-bloc"), dire = function (t) { q(".pb-etat").textContent = t; };
    function arreter() { clearTimeout(minuterie); if (veille !== null && navigator.geolocation) navigator.geolocation.clearWatch(veille); veille = null; }
    function effacer() {
      arreter(); point = null; confirme = false; q(".pb-ok").hidden = true;
      if (carte && epingle) { carte.removeLayer(epingle); epingle = null; } if (carte && rond) { carte.removeLayer(rond); rond = null; }
      bloc.hidden = true; dire("");
    }
    function valider() {
      confirme = true; arreter(); q(".pb-ok").hidden = true;
      var p = point, bon = T("✓ Position notée. Les visiteurs verront le cercle, pas le point.", "✓ سُجّل الموقع. يرى الزوار الدائرة لا النقطة.");
      var c = flouter(p[0], p[1]).split(",");
      if (rond) rond.setLatLng([+c[0], +c[1]]).setRadius(300); else rond = window.L.circle([+c[0], +c[1]], { radius: 300, weight: 2, color: "#B4532F", fillOpacity: .15 }).addTo(carte);
      carte.fitBounds(rond.getBounds(), { maxZoom: 16 });
      dire(bon);
      Promise.resolve(o.controle ? o.controle(p[0], p[1]) : "").then(function (nom) {
        if (nom && point === p && confirme) dire(T("⚠ Ce point semble loin de « " + nom + " » choisi plus haut. Vérifiez le point ou le lieu.", "⚠ تبدو هذه النقطة بعيدة عن « " + nom + " » المختار أعلاه. تحقق من النقطة أو من المكان."));
      }, function () {});
    }
    // precision (mètres) = lecture du GPS, à confirmer ; sans precision = point touché ou déplacé par la personne = confirmé
    function poser(la, lo, precision) {
      if (!enTunisie(la, lo)) { dire(T("Ce point n’est pas en Tunisie.", "هذه النقطة ليست في تونس.")); return; }
      point = [la, lo];
      if (!epingle) {
        epingle = window.L.marker(point, { draggable: true, keyboard: false, icon: window.L.divIcon({ className: "pb-epingle", iconSize: [30, 40], iconAnchor: [15, 38],
          html: '<svg viewBox="0 0 30 40" width="30" height="40" aria-hidden="true"><path d="M15 39C15 39 28 24 28 14A13 13 0 1 0 2 14C2 24 15 39 15 39Z" fill="#B4532F" stroke="#fff" stroke-width="2"/><circle cx="15" cy="14" r="5" fill="#fff"/></svg>' }) }).addTo(carte);
        epingle.on("dragend", function () { var x = epingle.getLatLng(); poser(x.lat, x.lng); });
      } else epingle.setLatLng(point);
      if (!precision) return valider();
      confirme = false; q(".pb-ok").hidden = false; carte.setView(point, precision > 150 ? 15 : 17);
      var m = Math.max(5, Math.round(precision));
      dire(m > 50 ? T("Position à ± " + m + " m. Déplacez l’épingle sur le bien si besoin, puis confirmez.", "الموقع بدقة ± ⁨" + m + "⁩ م. حرّك الدبوس إلى العقار إن لزم ثم أكّد.")
                  : T("L’épingle est-elle sur le bien ? Déplacez-la si besoin, puis confirmez.", "هل الدبوس على العقار؟ حرّكه إن لزم ثم أكّد."));
    }
    function ouvrir() {
      bloc.hidden = false;
      if (carte) { carte.invalidateSize(); return Promise.resolve(); }
      if (ouverture) return ouverture;
      dire(T("Chargement de la carte…", "جارٍ تحميل الخريطة…"));
      ouverture = Promise.all([leaflet(), Promise.resolve(o.depart ? o.depart() : null).catch(function () { return null; })]).then(function (r) {
        var d = r[1] || [34.6, 9.6, 6];
        carte = window.L.map(q(".pb-carte"), { maxZoom: 18, scrollWheelZoom: false }).setView([d[0], d[1]], d[2]);
        window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap</a>' }).addTo(carte);
        carte.on("click", function (e) { poser(e.latlng.lat, e.latlng.lng); });
      });
      ouverture.catch(function () { ouverture = null; });
      return ouverture;
    }
    function panne() { dire(T("La carte ne s’ouvre pas (connexion ?). Vous pouvez envoyer l’annonce sans elle.", "تعذّر فتح الخريطة (الاتصال؟). يمكنك إرسال الإعلان دونها.")); }
    function parCarte() {
      ouvrir().then(function () {
        arreter();
        if (!point && o.depart) Promise.resolve(o.depart()).then(function (d) { if (d && !point) carte.setView([d[0], d[1]], d[2]); }, function () {});
        if (!point) dire(T("Zoomez, puis touchez la carte à l’endroit du bien.", "قرّب ثم المس الخريطة في مكان العقار."));
      }, panne);
    }
    function parGps() {
      var refus = function (e) {
        arreter();
        if (point) return;
        dire(e && e.code === 1 ? T("Le téléphone refuse la position pour ce site. Touchez plutôt la carte à l’endroit du bien.", "الهاتف يرفض تحديد الموقع لهذا الموقع. المس الخريطة في مكان العقار.")
                               : T("Position non trouvée. Touchez plutôt la carte à l’endroit du bien.", "لم يُعثر على الموقع. المس الخريطة في مكان العقار."));
      };
      ouvrir().then(function () {
        if (!navigator.geolocation) return refus();
        arreter(); point = null; confirme = false; dire(T("Recherche de votre position…", "جارٍ البحث عن موقعك…"));
        var mieux = Infinity;
        veille = navigator.geolocation.watchPosition(function (p) {
          var m = p.coords.accuracy || 999;
          if (confirme || m >= mieux) return;
          mieux = m; poser(p.coords.latitude, p.coords.longitude, m); if (m <= 20) arreter();
        }, function (e) { if (e.code === 1 || mieux === Infinity) refus(e); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
        minuterie = setTimeout(function () { if (mieux === Infinity) refus(); else arreter(); }, 20000);
      }, panne);
    }
    q('[data-pb="gps"]').addEventListener("click", parGps);
    q('[data-pb="carte"]').addEventListener("click", parCarte);
    q(".pb-ok").addEventListener("click", function () { if (point) valider(); });
    q(".pb-retirer").addEventListener("click", effacer);
    return { effacer: effacer, valeur: function () { return point && confirme ? flouter(point[0], point[1]) : ""; }, aConfirmer: function () { return !!point && !confirme; }, poser: poser, ouvrir: ouvrir };
  }
  window.POSITION_BIEN = { installer: installer, flouter: flouter, km: km };
})();
