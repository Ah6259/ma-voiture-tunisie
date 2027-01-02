# Ma voiture Tunisie (ma-voiture-tunisie)

## EN TOUT PREMIER (24/11/2026, problème vu par Ahmed)
- La mémoire générale, les « update workflow » et le journal de TOUS les sites sont dans le dépôt PRIVÉ **`Ah6259/projets-ahmed`**
  (le dépôt général), PAS ici. Une session ouverte sur ce seul dépôt ne voit donc pas le dernier travail d'Ahmed (le 24/11, une session
  a répondu « dernier update workflow : 22/11 » alors qu'il y en avait deux le jour même dans projets-ahmed).
- **Au début de CHAQUE session, avant de répondre quoi que ce soit** : si `../projets-ahmed` n'existe pas, le brancher
  (`add_repo` Ah6259/projets-ahmed, puis `git clone --depth 30 https://github.com/Ah6259/projets-ahmed ../projets-ahmed`) ; sinon `git pull` ;
  puis `python3 "debut de session.py" voiture` dans `../projets-ahmed` et en résumer le résultat à Ahmed.
- « Dernier workflow / dernière mise à jour » = regarder `git log` de projets-ahmed ET de ce dépôt (toutes branches), jamais un seul.

Fichier lu par Claude Code au début de chaque session. **Dépôt PUBLIC : rien de personnel ni de secret, jamais le nom
d'un site concurrent.** Répondre à Ahmed **en français**, simplement.

## AVANT TOUT
Ahmed travaille depuis le PC ET depuis son téléphone : toujours `git pull` avant de modifier, commit + push à la fin.
Nouveau PC, avant le premier commit : `git config user.name Ah6259` et `git config user.email 200752748+Ah6259@users.noreply.github.com`.
Règles communes à tous les sites d'Ahmed : `../../regles communes a tous les sites.md` (hors de ce dépôt).

## Le site (créé le 09/10/2026, demande d'Ahmed : « ajoute Ma voiture … et tous les services reliés à ma voiture »)
- En ligne : https://ah6259.github.io/ma-voiture-tunisie/ — FR + AR (`?lang=ar`). Nom arabe : « مواعيد سيارتك »
  (« سيارتي » est déjà une marque : ne pas l'utiliser comme nom).
- **Accueil « Mes échéances »** : fiche de la voiture (groupe de la vignette pair / impair / société / location — on ne devine
  PAS la parité depuis la plaque, non confirmée —, carburant, CV, 1re mise en circulation, dernière visite, fin d'assurance,
  dernière vidange, kilométrage) → échéances triées avec jours restants → **fichier agenda .ics** (alarmes 15, 7, 1 jour avant).
  Gardé dans le téléphone : `mv-voitures-v1` (valeurs validées : mémoire partagée par tous les sites d'ah6259.github.io).
- Pages : `vignette/` (barème, date limite, CV estimés depuis les kW), `visite-technique/`, `carburant/` (prix + coût d'un
  trajet), `achat-vente/` (frais de mutation ATTT estimés, papiers, liens Documents, FCR → simulateur de la Douane),
  `entretien/` (repères + **carnet des dépenses**), `pass/`, `pass/conditions/`, `a-propos/`.
  Amendes et permis : PAS de doublon, liens vers le site Code de la route (pages déjà vérifiées).
- **Liens entre sites** : menu (Code de la route et Auto-écoles en premier, bordure dorée), encadré « Gratuit aussi sur nos
  sites » (Code de la route, Auto-écoles, Professionnels, Documents), Outils (crédit) sur achat-vente. Clics comptés « lien-site/… ».
- **Pass Ma voiture** (partie payante) : 9 DT pour 12 mois (l'essai gratuit de 30 jours `mv-essai-v1` est SUPPRIMÉ depuis le 20/10/2026, décision d'Ahmed).
  Gratuit pour toujours : tous les calculateurs + UNE voiture et ses rappels. Pass : jusqu'à 5 voitures + carnet (`mv-carnet-v1`).
  Code d'accès comme Outils pratiques (`assets/pass.js`, `donnees/pass.json` = empreintes seulement). Clients : dépôt PRIVÉ
  `Ah6259/voiture-pass` (bouton « pass » dans l'application GitHub du téléphone).

## Règles officielles : `assets/regles.js` (objet REGLES) — étude du 09/10/2026 dans « etude et plan.md » (dossier privé)
- Vignette : barème LF 2022 inchangé jusqu'en 2026 (4 CV 65/215/390 … 16 CV et + 2 100/2 325/2 500 essence/diesel/GPL),
  électrique −50 %, hybride sans réduction ; dates 5 février / 5 mars (pair) / 5 avril (impair) / 5 mai, report au jour
  ouvrable suivant (dimanche, fériés fixes, Aïds listés dans `religieux` : à compléter chaque janvier).
- Visite technique 36,500 DT (sûr) ; rythme 4 ans puis 2 ans puis 1 an dès 10 ans (À VÉRIFIER → « estimée » sur le site).
- Carburants (inchangés depuis le 24/11/2022) : 2,525 / 2,855 / 2,205 / 2,550 / 1,985 DT. GPL non chiffré.
- Mutation ATTT : 145 DT jusqu'à 5 CV + 15 DT/CV + supplément d'âge (addition À VÉRIFIER → « estimation »).
- Jamais affichés (non confirmés) : pénalités de retard de la vignette, contre-visite, droit d'enregistrement, amende sans visite.

## Fabrication et tests
- Pages : `python tools/construire.py` (gabarits `tools/gabarits/<page>.html`, « __ » = sous-dossier ; en-tête technique
  commun ; **une seule version ?v=** `VERSION` pour tout le site, accueil et video/ compris — la changer à chaque modification d'assets/).
  L'accueil est écrit à la main dans `tools/sources/index.html` (depuis le 21/11/2026, voir « Une adresse par langue »).
- Tests (tout doit être vert avant d'envoyer) : `node tools/test_site.mjs` (date FIXÉE au 09/10/2026, montants et dates de
  référence vérifiés à la main), `node tools/test_sw.mjs`, `node tools/test_avis.mjs`, `python tools/test_robot.py`,
  `python tools/test_sabotage.py` (6 sabotages qui doivent tous être détectés). Tous lancés par `tests.yml` à chaque envoi.
- **Visiteur simulé** (règle générale du 18/10/2026, outil commun copié tel quel) : `python3 tools/visiteur_simule.py` (aussi dans tests.yml) — liens/images morts, pages à 390 px dans Chromium, et `tools/scenarios-visiteur.json` : vignette (CV, énergie, kW), carburant (km, conso, prix, aller-retour), mutation (CV, âge), visite technique, fiche de l'accueil — la LOGIQUE est vérifiée (plus de CV → vignette pas plus basse…). Jamais de « % » dans un scénario (l'outil plante). 18/10 : il a trouvé le barème de la vignette plus large que l'écran (corrigé).
- Icônes : `python tools/icone.py` (Chrome sans écran). Image d'aperçu : `assets/og-image-v1.jpg` (nouveau nom si on la change).

## Robot de surveillance (`surveillance.yml`, chaque jour 6h23)
`tools/surveillance.py` : flux RSS de la presse (titres « carburants / vignette / visite technique » + « hausse, nouveau,
tarif… »), empreinte des montants du tableau de l'ATTT, liens officiels (7 jours de panne → alerte). Il ne change JAMAIS un
montant : alerte = issue « Ma voiture : une règle a peut-être changé » → e-mail à Ahmed → une session Claude vérifie la source
officielle et met à jour `assets/regles.js` + les tests. Rien à signaler → dates « vérifiés le » mises à jour (battement de cœur).
**Depuis le 10/10/2026 (audit des robots, décision d'Ahmed)** : chaque jour, presse SEULE (`--leger` : pas d'ATTT, pas de liens, pas de
tests du site, pas de commit si rien de neuf) ; passage complet le LUNDI ou lancé à la main (ATTT, liens, tests, dates, battement de cœur).

- **Adresse depuis le 11/10/2026 : https://voiture.clicvia.com/** (domaine clicvia.com d'Ahmed, ligne DNS `CNAME voiture → ah6259.github.io` nuage gris, fichier `CNAME`). L'ancienne adresse ah6259.github.io/ma-voiture-tunisie/ redirige seule. Site à la racine « / » : `BASE_SITE` de assets/page.js (sw.js, vidéo) ; GoatCounter garde le préfixe `/ma-voiture-tunisie`. Si l'outil vidéo réécrit le bloc VIDEO_SITE, remettre `"base": BASE_SITE` et l'ORIGINE voiture.clicvia.com.
- **11/10/2026 — aperçu WhatsApp** : `og:url` (adresse canonique) ajouté sur chaque page (sans lui, WhatsApp peut montrer une petite vignette ; règle commune § 14).

- **Visibilité Google (12/10/2026, règle commune § 8)** : liens vers nos autres sites en `https://<site>.clicvia.com/` (jamais `ah6259.github.io`), lien « Tous nos services » → https://clicvia.com/ dans le pied de page, `robots.txt` avec ligne Sitemap, `sitemap.xml` daté, JSON-LD sur l'accueil, clé IndexNow `377f054ba9c5ed40d6796adc8d87d1e8.txt` à la racine (ne pas supprimer : robot `indexnow` du portail). Contrôle : `node "outils visibilite/controle.mjs"` (dépôt projets-ahmed). Sitemap envoyé dans Search Console par Ahmed le 12/10/2026.

- **Google + Bing (12/10/2026)** : sitemap envoyé par Ahmed dans Google Search Console et dans Bing Webmaster Tools (site clicvia.com/), indexation de l'accueil demandée. Pour un nouveau site : mêmes gestes, voir `nouveau site - procedure.md` § 4 étape 5 (dépôt projets-ahmed).

- **13/10/2026 (demande d'Ahmed)** : page Visite technique — bouton « Prendre rendez-vous » vers la page de rendez-vous de l'ATTT (`REGLES.visite.rendezVous`, aussi surveillée par le robot), photo du centre de visite dans le bandeau (`assets/photo-visite-technique.jpg`, image du site officiel de l'ATTT fournie par Ahmed, créditée sous la photo et dans À propos — pas une licence libre). Boutons vers un site officiel (rendez-vous, paiement de la vignette) : classe `btn-officiel` (vert vif). Page Vignette : image en attente (Ahmed doit l'envoyer).

- **13/10/2026 (suite)** : photos dans le bandeau des pages Vignette (`assets/photo-vignette.jpg`) et Carburant (`assets/photo-carburant.jpg`) — images fournies par Ahmed, source inconnue, sans crédit possible (risque de droits signalé à Ahmed) ; Achat-vente : `assets/photo-achat.jpg` (Wikimedia Commons, John Lucas, CC BY-SA 2.0, plaque floutée). Visite technique : on garde la photo de l'ATTT (la 2e image envoyée par Ahmed porte le nom d'un autre site écrit en travers).

- **18/10/2026 (VS.3, « Fais » d'Ahmed)** : voiture de 10 ans ou plus SANS date de dernière visite → plus aucune date devinée (`prochaineVisite` renvoie `date: null, inconnue: true`) : page Visite technique « En retard ? » + « Date de la dernière visite inconnue : votre visite est peut-être déjà en retard » (FR + AR), accueil : échéance en tête « Date inconnue : en retard ? », jamais mise dans le fichier agenda. Tests dans test_site.mjs + scénario du visiteur simulé ; version 20261018b.

- **18/10/2026 (Pass : case du code, leçon de l'immobilier)** : sur `pass/`, la carte « J'ai un code » (`#code-acces`, champ `#code-saisie`, formulaire `#code-form`) est maintenant EN HAUT, juste sous `#pass-etat`, avant l'offre (gabarit `tools/gabarits/pass.html`) — visible quel que soit l'état ; un code tapé remplace l'ancien (`mv-pass-v1`). L'essai de 30 jours est réel (`mv-essai-v1`). Encart des fonctions payantes : titre « Votre Pass Ma voiture est terminé » si un Pass payé a expiré (au lieu de « essai terminé »). Message « code expiré » : « ci-dessous ». VERSION `20261018c`. Tests « Pass : … » dans test_site.mjs.

- **19/10/2026 — Visiteur simulé : contrôle des ESPACES (règle commune § 29)** : nouvelle copie commune installée, 0 anomalie, aucun défaut d'espace sur ce site.

- **20/10/2026 — Rappel de fin du Pass (demande d'Ahmed ; pas de Telegram ni d'e-mail, la page parle au client)** : `afficherRappel()` de `assets/pass.js`
  (accueil, entretien/, pages Pass) met sous l'en-tête un bandeau `#rappel-pass` à J-7 d'un Pass PAYÉ (code), au plus 1 fois par jour (mémoire
  `mv-pass-rappel-v1`) : « Merci pour votre inscription ! Votre Pass Ma voiture se termine le JJ/MM/AAAA à HHhMM », bouton doré « Renouveler mon Pass »
  (`pass/#offre`), lien « Donner mon avis » (`#avis` de l'accueil), croix ; après la fin (≤ 30 jours) : « terminé — merci ! » une fois. Pas pour l'essai
  de 30 jours (sans inscription, son encart existe). FR + AR, tests « rappel du Pass » dans test_site.mjs ; VERSION 20261020b (construire.py).

- **20/10/2026 — Plus AUCUN essai gratuit (décision écrite d'Ahmed : « Enlève tous les essais gratuits », comme l'immobilier le 15/10)** :
  `demarrerEssai()` ne crée plus d'essai ; sans Pass, la 2e voiture et le carnet montrent l'encart « Fonction du Pass Ma voiture ». Un essai déjà
  commencé sur un téléphone (`mv-essai-v1`) va jusqu'à sa fin (note « Pass ouvert sur ce téléphone jusqu'au … »). Mentions retirées des gabarits
  (pass, conditions § 3 devenu « Durée », entretien). Le robot privé voiture-pass n'avait pas d'action « essai ». Test : aucune page ne parle d'essai gratuit.

- **RÈGLE D'AHMED (25/10/2026, règle commune § 44) : la page « Comment fonctionne le site ? » (`a-propos/`, FR + AR, h1 « Comment fonctionne le site ? » / « كيف يعمل الموقع؟ ») est mise à jour à CHAQUE modification visible, dans le même envoi** (nouvelle page, fonction changée ou retirée). Gabarit `tools/gabarits/a-propos.html` (puis `python tools/construire.py`) : cartes `#fonctionnement` (chaque fonction en une ligne), `#gratuit-pass` (une voiture gratuite, Pass Ma voiture), `#mises-a-jour` (robot quotidien, site indépendant), puis méthode / vos données / limites / photos / contact. Liens : pied de page de toutes les pages (`page.js`, « Comment fonctionne le site ? ») et accueil (`#lien-fonctionnement`). **Test `FONCTIONS` dans `tools/test_site.mjs`** (repère dans le code -> phrase attendue dans la page) : fonction présente mais non expliquée = test rouge = publication bloquée. Nouvelle fonction = une ligne dans `FONCTIONS` + son explication FR + AR dans le gabarit. VERSION 20261025a.

- **08/11/2026 — plan SEO d'Ahmed appliqué à ce site (phase 2 ; contrôle commun `outils visibilite/controle_seo.mjs` de projets-ahmed ;
  plan : `consignes des taches/seo-voiture.md`)** : titres des 8 gabarits et de l'accueil ramenés à <= 70 caractères (sans le suffixe
  « | Ma voiture Tunisie » quand il dépasse), descriptions <= 165 ; garde-fous `titre_seo()` / `desc_seo()` dans `page()` de
  tools/construire.py ; test « SEO : titre de 10 à 70 caractères et description de 40 à 170, titres uniques » dans test_site.mjs.
  Avant : titres de 88 à 111 caractères, descriptions de 208 à 234 (Google les coupait). Tous les tests verts.
- **17/11/2026 — page 404 commune + liens Confidentialité / Conditions (liste des « 20 points » d'Ahmed)** : `404.html` + `404.js` à la racine
  (modèle `outils communs/page-404/` de projets-ahmed : le modifier là-bas puis `installer.py site "Ma voiture Tunisie" "#2B3990"`) ;
  pied (assets/page.js) : liens https://clicvia.com/confidentialite/ et /conditions/ (versions ar/ quand la page est en arabe) ;
  test_site.mjs bloque si la 404 ou un lien manque (FR + AR, toutes les pages) ; 404.html exclue de test_sw / test_avis. Version 20261117a.

- **21/11/2026 — mode sombre lisible (Ahmed, tous les sites)** : bloc final de `assets/style.css` : en sombre, texte foncé sur la couleur
  principale devenue claire (menu actif « Mes échéances », `.btn-principal` « Ajouter les rappels à mon agenda », « Envoyer », onglets), `.partage`
  vert plus foncé, fonds blancs codés en dur -> `--carte`. Mode clair inchangé. Contrôle « contraste < 3 » : 3 -> 0 (8 pages). VERSION 20261121a.

- **21/11/2026 — UNE ADRESSE PAR LANGUE (règle commune § 8 point 9, demande d'Ahmed ; méthode d'Outils pratiques et de Code de la route)** :
  chaque page publique (accueil, vignette, visite-technique, carburant, achat-vente, entretien, pass, pass/conditions, a-propos) existe en
  français seul à son adresse et en arabe seul sous `ar/<même chemin>` (lang="ar" dir="rtl", titre / description / titre de partage arabes de
  `tools/textes-ar.json`, canonical et og:url ar/…, og:locale ar_AR, FAQ Google française retirée, alt / placeholders / listes déjà en arabe,
  fichiers communs pris à la racine), hreflang fr / ar / x-default (= français) réciproques. **Sources** : `tools/gabarits/*.html` (bilingues,
  spans data-l), l'accueil `tools/sources/index.html` (bilingue, écrit à la main ; `index.html` à la racine est FABRIQUÉ), `tools/textes-ar.json`.
  `python tools/construire.py` écrit les pages FR + `ar/`, le `sitemap.xml` (FR + AR + video/, lastmod = jour du changement), la version de
  `video/index.html` et `tools/modele-video.html` (À propos bilingue = modèle de `node tools/page_video.mjs` ; video/ garde une seule adresse
  `?lang=ar`). **Modifier les sources/gabarits puis construire, JAMAIS une page ni `ar/` à la main** : `python tools/construire.py --verifier`
  (robot tests) sonne rouge sinon. `assets/page.js` : langue = celle de l'adresse (`data-langue-fixe`), bouton de langue = autre adresse
  (`data-autre-langue`, paramètres et ancre gardés, crochet `window.allerVers` des tests), ancien lien `?lang=ar` renvoyé vers ar/, langue
  gardée renvoyée seulement en venant d'une page du site (jamais robot, Google, lien partagé, cadre) ; liens de pages = `window.racinePages()`
  (aussi dans pass.js), fichiers = `data-racine`. Descriptions françaises sans mots arabes (la page arabe a les siens). Tests : bloc « une adresse
  par langue » de test_site.mjs (88 vérifications), 2 sabotages de plus (8), scénarios arabes du visiteur simulé sur `ar/…`, `page(…, { lang: "ar" })`
  ouvre ar/<chemin>. Boutons WhatsApp (`.partage`, `.btn-wa`) en vert #1A7F45 (contraste 4,5 en clair). VERSION 20261121c, CACHE_VERSION 2 (sw.js : ar/ = pages HTML, réseau d'abord).

## 22/11/2026 — Google + IA (demande d'Ahmed : « que Google et les IA indexent nos sites »)
- État Search Console (21/11) : accueil « Crawled - currently not indexed » (dernière visite de Google le 12/10), vignette/ inconnue de Google ;
  requêtes vues : « vignette tunisie » (position ~48), « prix vignette tunisie », « vignette tunisie 2026 ».
- Accueil (tools/sources/index.html) : JSON-LD WebSite + éditeur `Organization` Clicvia (@id https://clicvia.com/#organisation, page Facebook),
  retiré de la page arabe avec la FAQ (construire.py, comme avant).
- « Comment fonctionne le site ? » (FR + AR, carte « Mises à jour automatiques et site indépendant ») : « Publié par Clicvia… pour nous
  écrire : Votre avis » + ligne `FONCTIONS` (éditeur Clicvia).
- `llms.txt` réécrit à la main SANS chiffre ni année (l'ancien, de l'outil commun du 13/10, écrivait prix des carburants, barème et « 2026 »).
- À revoir en janvier 2027 : « 2026 » est écrit en dur dans la page vignette/ (titre, H1, description, FAQ) et dans la description de l'accueil.

## 24/11/2026 — Pass : e-mail OBLIGATOIRE (règle d'Ahmed, tous les sites à Pass)
- Formulaire `#pass-form` (gabarit `tools/gabarits/pass.html`, FR + ar/) : champ `#pass-email` (`type="email" name="email" required`) après le
  téléphone ; `assets/pass.js` refuse l'envoi sans e-mail ou e-mail invalide, l'envoie à Formspree (et dans `pour_activer`). Conditions § données
  et petit texte du formulaire : e-mail ajouté. Tests test_site.mjs (champ FR + AR, jsdom : rien n'est envoyé sans e-mail). VERSION 20261124a.

## 25/11/2026 — Pass : PARCOURS COMMUN D'ACHAT (règle commune § 70, référence `outils communs/pass-commun/CONSIGNES.md` de projets-ahmed)
- Le **code de commande est créé AU FORMULAIRE** (`nouveauCodeCommande()` de `assets/pass.js`, `crypto.getRandomValues`, MÊME alphabet et
  MÊME longueur que les codes d'accès : 8 caractères sans O/0/I/1) : envoyé à Formspree (champ `code`, sujet, `pour_activer … ; code: X`).
  Bloc « Dernière étape » (`#apres-pass` du gabarit `pass.html`, FR + AR) : code en gros (`#commande-code`), phrase « numéro de commande » (« Vous le recevez aussi par e-mail » CACHÉE tant que `EMAIL_AUTO = false` dans pass.js : e-mail automatique pas encore en service),
  3 étapes du paiement (motif = le code ; AR 24321390 sans espaces), WhatsApp pré-rempli avec le code, « Ensuite », filet « code oublié »,
  bouton « Nouvelle commande ». Mémoire `pass-commande` = { code, formule, date } SEULEMENT (60 jours ; séparée de `mv-voitures-v1`, `mv-pass-v1`…).
  Retour sur pass/ : bandeau `#commande-attente` + code essayé tout seul (`reprendreCommande()`, même vérification que « J'ai un code ») :
  activé = Pass ouvert + mémoire effacée ; sinon « En attente de votre paiement ».
- Activation (dépôt privé voiture-pass) : bouton « pass », action `paye` + **code** (celui de l'e-mail) + nom + téléphone : activé TEL QUEL
  (mauvais format ou déjà utilisé = refusé) ; champ code vide = ancien comportement. Le Pass dure toujours 12 mois à partir de l'activation.
- Textes : motif = code de commande partout (pass, conditions § 4-5, a-propos) ; test « plus aucun motif : nom et téléphone ».
  Tests « parcours commun » de test_site.mjs (FR + AR) + ligne FONCTIONS ; 9 sabotages de plus dans test_sabotage.py (17). VERSION 20261125b.
- **25/11/2026 (soir, demande d'Ahmed)** : WhatsApp de la preuve = code + NOM + formule (nom lu au formulaire, jamais gardé dans `pass-commande` : au retour, code + formule) ; étiquette « E-mail » seule et erreur « Indiquez votre e-mail. » tant que `EMAIL_AUTO = false` (promesse dans `.email-auto`, cachée) ; 2 sabotages de plus (19). VERSION 20261125c.

## 25/11/2026 — Pass : E-MAIL AUTOMATIQUE EN SERVICE (A.17, méthode `outils communs/email-clients/BRANCHER-UN-SITE.md` de projets-ahmed)
- `assets/pass.js` : `EMAIL_AUTO = true`, `envoyerEmail()` (POST JSON à https://api-email.clicvia.com/inscription, keepalive, jamais bloquant ;
  Formspree et le code restent la voie principale), appelé UNE fois juste avant Formspree, après les vérifications, jamais si le piège est rempli.
  JSON = { site: "voiture", langue (fr / ar = langue de la page), nom, email, code (code de commande), formule (valeur exacte du formulaire) }
  = champs de `verifier()` du Worker (clé `voiture` de sites.json, type pass-code). Retour en arrière en un mot : `EMAIL_AUTO = false`.
- Promesses affichées : « (vous y recevez votre code et les étapes du paiement) », « Vous le recevez aussi par e-mail », erreur e-mail vide longue.
  CSP `connect-src` + https://api-email.clicvia.com (construire.py). Resend cité dans pass/, pass/conditions/ et a-propos/ (FR + AR) ; ligne FONCTIONS.
- Tests : test_site.mjs (FR + AR : demande JSON, piège, CSP, JSON ACCEPTÉ par le vrai `verifier()` chargé depuis projets-ahmed s'il existe,
  sauté sur GitHub) ; test_sabotage.py : 23 sabotages (EMAIL_AUTO = false, appel supprimé, champ mal nommé, CSP). VERSION 20261125d.

## 25/11/2026 — Pass : MODULE COMMUN du parcours d'achat (PASS.1, règle commune § 70.8 ; `outils communs/pass-commun/` de projets-ahmed)
- La page pass/ (FR + ar/) charge `assets/pass.js` (codes d'accès, Pass ouvert, rappels : inchangé) puis **`assets/pass-commun.js`**
  (COPIE EXACTE du module de projets-ahmed, empreinte `assets/pass-commun.empreinte` : NE JAMAIS LA MODIFIER ICI ; on améliore le module
  puis `python3 "outils communs/pass-commun/synchroniser.py"`) puis **`assets/pass-reglages.js`** (ce qui est propre à ce site : nom,
  formule unique, code = `PASS.alphabet` / `PASS.longueur`, textes de ce site, `pour_activer`, essai du code au retour par `verifierCode()`,
  ouverture du Pass `passOuvert`, options `apresAuRetour`, `classesEtat`, `focusNouvelle: false`). Gabarit `pass.html` : `tete: pass.js, pass-commun.js,
  pass-reglages.js` et attributs `data-code`, `data-formule`, `data-email-auto`, `data-etat-commande`. Ancien code du formulaire retiré de pass.js.
- Rien ne change pour le visiteur (comparaison avant / après : mêmes textes, mêmes erreurs, même code, même Formspree, même WhatsApp, même
  mémoire) ; différences voulues du module : e-mail automatique UNE fois par commande (même après un échec de Formspree), piège anti-robot
  rempli = commande pas gardée. Retour en arrière de l'e-mail : `emailAuto: false` dans pass-reglages.js.
- Tests : test_site.mjs (empreinte, copie identique au module si projets-ahmed est à côté — variable `PROJETS_AHMED` pour une autre copie —,
  scripts dans l'ordre, module branché) ; test_sabotage.py : 20 sabotages (11 du réglage / module). VERSION 20261125e (module 2026-11-25c : 20261125f).

## 25/11/2026 — Vers le Pass Ma voiture : un seul nom, encadrés, clics comptés ; PAS de gratuité (décision d'Ahmed)
- **Un seul nom : « Pass Ma voiture » / « باقة سيارتك »** partout (avant : « Pass Rappels » / « باقة التذكير » dans le bouton de l'en-tête des pages
  du Pass et le lien du pied, et « باقة سيارتي » dans la page arabe « Comment fonctionne le site ? »). Le service d'e-mail (sites.json de projets-ahmed,
  bloc voiture) disait déjà « Pass Ma voiture » / « باقة سيارتك ». Test : plus aucun ancien nom dans les pages, assets ni gabarits.
- **Encadré** sur `vignette/` et `visite-technique/` (FR + ar/, gabarits, juste sous le résultat, entre `<!--encadre-pass-->`) : « Vous avez plusieurs
  voitures ? Rappels pour 5 voitures et carnet des dépenses : Pass Ma voiture, 9 DT par an. » / « لديك أكثر من سيارة؟ تذكيرات لـ5 سيارات ودفتر المصاريف:
  باقة سيارتك، 9 د في السنة. » + vrai bouton doré « Voir le Pass Ma voiture » -> pass/ (« 12 mois, sans renouvellement automatique »). Prix inchangés,
  rien de gratuit en plus ; rien de nouveau sur l'accueil ni dans l'en-tête.
- **Clics vers pass/ comptés** (page.js, tout lien `data-clic`) : événements GoatCounter `/ma-voiture-tunisie/clic/pass-vignette`, `…/pass-visite`,
  `…/pass-2e-voiture` (encart de la 2e voiture de l'accueil), `…/pass-entretien` (encart du carnet), `…/pass-pied`, `…/pass-entete` (pages du Pass),
  `…/pass-rappel` (« Renouveler mon Pass »), `…/pass-a-propos`. Rien si GoatCounter est bloqué. Dans GoatCounter : chercher « clic/ ».
  `htmlEncartPass(quoi, clic)` / `htmlBoutonPass(id, clic)` de pass.js prennent le nom du clic.
- « Comment fonctionne le site ? » (FR + AR) : ligne de l'encadré + clics dans « Vos données » ; FONCTIONS. Tests (bloc « 25/11/2026 » de test_site.mjs)
  + 5 sabotages (25). VERSION 20261125i.
- **28/11/2026 (audit, règle commune § 71, « fais tout » d'Ahmed)** : encadré du Pass AUSSI sur `carburant/` et `achat-vente/` (FR + ar/, gabarits,
  sous le résultat, mêmes repères `<!--encadre-pass-->`, même style, statique comme les deux autres : visible même avec un Pass) :
  carburant « Suivez vos pleins et toutes vos dépenses de voiture dans le carnet des dépenses : Pass Ma voiture, 9 DT par an. » / « تابع تعبئاتك وكل
  مصاريف سيارتك في دفتر المصاريف: باقة سيارتك، 9 د في السنة. » ; achat-vente « Vous changez de voiture ou en avez plusieurs ? Rappels pour 5 voitures et
  carnet des dépenses : Pass Ma voiture, 9 DT par an. » / « تغيّر سيارتك أو لديك أكثر من سيارة؟ تذكيرات لـ5 سيارات ودفتر المصاريف: باقة سيارتك، 9 د في السنة. »
  Clics `clic/pass-carburant` et `clic/pass-achat-vente` (titres dans `TITRES_CLIC` de page.js). Prix inchangés, rien de gratuit, rien sur l'accueil
  ni dans l'en-tête. « Comment fonctionne le site ? » (FR + AR) : ligne des 4 pages avec encadré ; FONCTIONS ; bloc « 25/11/2026 » de test_site.mjs
  étendu (4 pages × 2 langues, lien, clic compté avec faux GoatCounter, rien sans lui) ; 5 sabotages de plus (30). VERSION 20261128a.

## 25/11/2026 — plan Google (B.2, « fais » d'Ahmed après la chute Google d'octobre)
- **lastmod HONNÊTE** : tools/construire.py passe le plan du site par `tools/lastmod.py` (outil COMMUN, copié tel quel) : date du dernier
  VRAI changement du contenu de chaque page (empreinte du titre, de la description, du texte et des images, SANS menus, pied, scripts,
  ?v= ni dates) gardée dans `donnees/lastmod.json` (enregistré avec les pages) ; page noindex = hors du plan ; `--verifier` contrôle aussi
  les dates. Test : `python tools/test_lastmod.py donnees/lastmod.json` (tests.yml ; données inventées + vrai plan ; vérifié par sabotage).
  Aucune page maigre (19 adresses, toutes gardées).

## 30/11/2026 — textes COMMUNS du parcours d'achat (Ahmed : « tous les sites ont la même chose ; on modifie à UN endroit »)
- Bouton « J'ai payé : envoyer la capture du reçu », phrase « Sans capture… », numéro de commande, « Vous le recevez aussi par e-mail », filet « code oublié »,
  « Nouvelle commande », étapes du paiement D17 / IZI et message WhatsApp : écrits UNE fois dans le bloc `PARCOURS` du module commun
  (`outils communs/pass-commun/pass-commun.js` de projets-ahmed, copie `assets/pass-commun.js`). Ici : seulement des éléments `data-pc="<clé>"` dont le
  texte est écrit à la construction (`tools/pass_commun_textes.py|.mjs`, COPIES du module : ne pas les modifier ici) et réécrit par le module ; bouton de
  preuve `href="https://wa.me/21624321390"` sans message (le module l'écrit). **Modifier un de ces textes = le module, puis `synchroniser.py`,
  reconstruire, tests, envoyer** (robot `pass-commun.yml`). Le test du site (`verifierSite`) refuse un texte commun écrit à la main ou différent du module.

## 30/11/2026 — Étape de paiement : nouveau modèle (module commun, règle § 74)
- L'étape de paiement des Pass / Alertes est maintenant ÉCRITE PAR LE MODULE COMMUN (bloc `PAIEMENT` de `assets/pass-commun.js`, copie du module de
  projets-ahmed) : 4 applications sur une ligne (D17, izi, Flouci, Wafacash, logo complet + « Ouvrir › », Google Play ; App Store sur iPhone),
  « ? » jaune animé sur D17 et izi (écran de transfert de CETTE application : `assets/paiement/transfert2-d17.svg` / `transfert2-izi.svg`,
  vérifiés sur les captures d'Ahmed du 30/11), « Faites un transfert : » puis « Numéro : [24 321 390] » et « Montant : [prix] » en cases jaunes
  sur deux lignes, « Motif : [CODE] (n° de commande) », nouvelle phrase de confiance (4 applications). Après une commande, le montant devient
  celui de la formule choisie. Plus de « ? » sous le montant, ni « Sur iPhone : … », ni « Dans D17 : Transfert d'argent… ».
- Balisage : `etape_paiement` / `etapePaiement` de `tools/pass_commun_textes.py|.mjs` (COPIES du module) ; ici seulement le MONTANT et le MOTIF
  « avant commande » propres au site. Style : bloc `/*PAIEMENT-COMMUN-DEBUT*/ … /*PAIEMENT-COMMUN-FIN*/` à la fin de `assets/style.css` ; images :
  `assets/paiement/` (logos WebP, PNG de l'e-mail `email-*.png`, écrans) — tous recopiés par `synchroniser.py` : NE JAMAIS LES MODIFIER ICI.
- Garde-fou : le test du site (`verifierSite`) refuse une étape écrite à la main ou différente du module, un style ou un logo différent du module.
  Améliorer l'étape = le module (projets-ahmed), puis `synchroniser.py`, reconstruire, tests, envoyer (robot `pass-commun.yml`).
- Gabarit `tools/gabarits/pass.html` : chaque `<div class="paie" data-paie="…">` est REFAIT d'après le module par `construire.py`
  (`PCT.remplir_paiement`) ; seuls le montant et le motif « avant » du gabarit sont gardés. VERSION 20261130c.

## 02-03/12/2026 — GRAND SITE DES VÉHICULES (VO.2 à VO.10, PUBLIÉ le 03/12/2026, contrôle complet ANOMALIES 0)
- **Robot `annonces.yml`** (chaque nuit 1h47) : `robot/collecter.py` lit les pages de LISTE des sites d'annonces autorisés (`robot/sources.py` ;
  identifiant `ClicviaVoitureBot/1.0`, 2 s entre deux pages, robots.txt lu avec NOTRE identifiant, arrêt au moindre 401/403/429/503/protection),
  garde seulement des faits (marque, modèle, année, km, énergie, boîte, CV, clim, gouvernorat, prix, date, lien, photo = adresse chez la source ;
  jamais texte, téléphone ni nom). Lecture des faits : `robot/vehicules.py` (10 catégories de véhicules). Source en panne : anciennes annonces gardées
  (≤ 60 jours), rouge après 2 jours (§ 51). Fichiers : `donnees/annonces.json` (compact cols + a, chargé au 1er geste, § 60), `annonces-accueil.json`
  (30 bonnes affaires écrites dans la page), `annonces-location.json`, `marche.json`, `historique-modeles.json` (jamais effacé), `ia-mesure.json`,
  `sources-etat.json`. `python robot/collecter.py --hors-ligne` refait IA + observatoire sans réseau.
- **IA du prix** (`robot/prix_ia.py`, règles d'Ahmed) : semblables = même catégorie, marque, modèle, état ; écart de km 0 à 29 999 (les deux connus) ;
  deux ans d'écart au plus ; énergie / boîte / clim égales quand les deux sont dites (avec clim jamais comparée à sans) ; ≥ 3 semblables sinon aucun avis (règles assouplies par Ahmed le 02/12 (nuit) : avant 9 999 km, un an, 5) ;
  médiane sans les prix aberrants ; 5 niveaux (≤ -15 %, ≤ -5 %, < +5 %, < +15 %, au-delà). Mesure interne (erreur médiane) dans ia-mesure.json.
- **Observatoire** (`robot/observatoire.py`) : relevé hebdomadaire modèle × année, indice à échantillon constant, variations 1/3/6/12 mois, pente %/mois,
  prix par gouvernorat (même modèle + année, ≥ 3 annonces). Historique depuis le 02/12/2026.
- **Pages** (gabarits bilingues, maquette C « marché d'abord ») : `annonces/`, `marche/`, `location/`, `neuf/`, `pieces-reparateurs/` ; blocs
  `<!--BLOC:nom-->` remplis par `tools/blocs_vo.py` à la construction (HTML en clair pour Google) ; `assets/annonces.css|js`. CSP img-src élargie aux
  photos des sources. Prix du neuf : `robot/neuf.py` (lancé à la main, sites officiels AUTORISÉS seulement : étude `../prix du neuf - etude 2026-12-02.md`)
  -> `donnees/neuf.json` ; pièces et réparateurs : `donnees/pieces.json` (liens simples, FR + AR, réparateurs = pros.clicvia.com).
- Tests : `python tools/test_annonces.py` (hors ligne) + lignes FONCTIONS (a-propos FR + AR) ; le test des noms concurrents de test_site.mjs ignore les
  `href`/`src` et la CSP (liens et photos vers l'annonce d'origine), jamais le texte visible.
- 03/12/2026 (décisions d'Ahmed) : IA = 3 semblables, km 0 à 29 999, deux ans d'écart (prix par gouvernorat au même écart) ; prix du neuf = site officiel
  s'il le permet, sinon catalogue spécialisé avec accord (`type_source` officiel / catalogue, nom du catalogue JAMAIS dans le texte visible) ; Google Trends
  ne donne aucun modèle de voiture en Tunisie -> recherches de modèles comptées sur NOTRE site (GoatCounter `recherche/<marque-modèle>`, assets/annonces.js) ;
  moins de 6 bonnes affaires -> la page montre « Dernières annonces » (`genre` de annonces-accueil.json).

## 03/12/2026 — ACCUEIL = ANNONCES, « Mes échéances » à /echeances/ (décisions d'Ahmed)
- Accueil `/` = page des annonces (gabarit `tools/gabarits/accueil.html`, maquette C) + encart « Mes échéances » ; JSON-LD WebSite/Clicvia
  (`tools/gabarits/accueil-site.jsonld`) ajouté par `page()` sur l'accueil. L'ancienne page /annonces/ (publiée une heure) est supprimée.
- « Mes échéances » (ancien accueil) = `tools/sources/echeances.html` -> `/echeances/` (+ ar/) ; « Votre avis » y est (`echeances/#avis`).
- Menu : Annonces, Prix du marché, Voitures neuves, Location, Pièces et garages, Mes échéances. Code de la route et Auto-écoles RETIRÉS du menu
  (Ahmed : « qui achète une voiture a déjà son permis ») : au pied de page (clics comptés) et dans l'encadré « Gratuit aussi » de Mes échéances.
  Pages secondaires (vignette, visite, carburant, achat-vente, entretien, Pass) : pied de page et page Mes échéances.
- Clic sur un modèle (classement, hausses, phrase) -> `/?modele=Marque Modèle` (assets/annonces.js lit le paramètre) ; phrase d'en-tête sur 2 lignes
  avec le modèle EXACT (génération écrite dans les titres, ex. « Golf 7 », sinon l'année la plus fréquente : `le_plus_frequent()` de blocs_vo.py).
- Tests : `ACC = "echeances/index.html"` dans test_site.mjs, `PAGE_AVIS` dans test_avis.mjs, scénarios du visiteur sur echeances/. VERSION 20261203a.

## 03/12/2026 — PANNEAU DE FILTRES COMPLET (reproche d'Ahmed : « nombre de places » manquait ; étude `../etude design 2026-12-02/…` § 3)
- Faits lus dans le titre + le texte (`criteres()` de `robot/vehicules.py`, FR + AR + dialecte, rien deviné ; seule table : carrosserie des modèles
  courants `MODELES_CARRO`) ; source qui dit « boutique » (`metadata.publisher.isShop`) -> vendeur pro. Colonnes courtes de `donnees/annonces.json` : `pl` places,
  `po` portes, `ca` carrosserie / type de moto, `fl` drapeaux (1 4x4, 2 populaire, 4 1re main, 8 FCR), `co` couleur, `px` 1 à débattre / 0 fixe,
  `eq` bits des équipements, `cc` cylindrée, `vd` p / i (2,2 -> 2,4 Mo).
- Panneau écrit UNE fois dans `tools/panneau-filtres.html` (repère `<!--BLOC:panneau-->` des gabarits accueil et location) ; `data-cats` / `data-sans-neuf`
  = critère masqué et remis à zéro ; puces `#puces` retirables ; nombre sur `#voir-n` et `#nf`. Liste de contrôle (fait / non fait chiffré) en tête de
  `assets/annonces.js`. Tests : test_annonces.py (phrases réelles FR / AR), bloc « panneau des filtres » de test_site.mjs (FR + AR). VERSION 20261203b.

## 03/12/2026 — VOITURES NEUVES refaite (remarques d'Ahmed : « pas bien organisé, pas de logos, liste trop longue », « améliorer le filtre », « le plus d'infos possible »)
- Logos : `assets/marques/<slug>.svg` (Simple Icons CC0 + Wikimedia Commons, licences dans `assets/marques/LICENCES.md`, crédit Changan dans a-propos) ;
  `logo_marque()` de blocs_vo.py (pastille initiale sinon). Aussi dans le classement des modèles, avec la photo d'une annonce récente (`tete_modele()`).
- Page /neuf/ (`bloc_neuf()` + `assets/neuf.js`) : recherche, filtres en BOUTONS avec nombre (budget, énergie, carrosserie ; « Plus de critères » : boîte,
  places, 4x4, équipements), tri (prix, puissance, conso), les moins chères, grille de logos (12 plus présentes + toutes), une marque à la fois.
  **§ 60** : la page ne contient qu'UNE ligne par modèle ; versions + fiches techniques écrites par neuf.js depuis `donnees/neuf.json` au 1er geste
  (avant : 42 000 éléments, 6,5 s). Test `node tools/test_neuf.mjs` (tests.yml). Fiche technique : clés documentées en tête de `robot/neuf.py`
  (504 versions du catalogue ; jamais texte, photo ni avis ; jamais pour l'IA du prix, ai-train=no). Photos du neuf : décision d'Ahmed attendue (droits).
- Accueil : grand bouton « Filtres » à la place de l'encart « Mes échéances » (déjà dans le menu). Phrase d'en-tête sur 3 lignes.

## 03/12/2026 — NOUVEAU NOM « Auto Moto Tunisie » / « أوتو موتو تونس » + logo « K » (décisions d'Ahmed) — EN LIGNE le 03/12/2026
- Nom affiché partout (en-tête, pied, ©, titres, og:site_name, JSON-LD, manifeste « Auto Moto », 404, llms.txt, vidéo, Formspree `site`) ;
  ADRESSE INCHANGÉE voiture.clicvia.com (dépôt, dossiers, GoatCounter, mémoires `mv-…` inchangés). Jamais « Clicvia » dans le nom.
  Le **« Pass Ma voiture » / « باقة سيارتك » garde son nom**. « مواعيد سيارتك » reste seulement comme PHRASE (« les échéances de votre voiture »).
- Petite phrase sous le nom (écran ≥ 641 px) : « Voitures · Motos · Camions · Pièces — annonces et vrai prix » (remplace « N annonces lues cette nuit »).
- En-tête téléphone : nom ENTIER à 17 px (jamais coupé, vérifié à 360 px FR/AR, pages du Pass comprises), logo 32 px (34 px sur PC).
- Logo : roue + pastille dorée avec moteur (icônes Tabler MIT, crédit a-propos + `assets/marques/LICENCES.md` + `LICENCE-tabler-icons.txt`),
  fabriqué par `python tools/icone.py` : `assets/logo.svg` (tuile #121A33) et `assets/logo-sombre.svg` (tuile blanche, `<picture>` en mode sombre),
  icônes PNG, apple-touch-icon, favicon.ico. Image d'aperçu : `assets/og-image-v4.jpg` depuis le 03/12/2026 (source `tools/og-image-v4.html` ; og:image + twitter:image de toutes les pages
  par `page()` de construire.py et `tools/sources/echeances.html` ; v3 supprimée). og:title de l'accueil : « Auto Moto Tunisie : annonces de voitures,
  motos, camions et pièces, avec le vrai prix » (AR dans textes-ar.json) — l'ancien « Combien vaut vraiment ce véhicule ? » est retiré (demande d'Ahmed).
- Grille de design (règles vérifiables seulement) : zones à toucher ≥ 44 px (zones invisibles `::after` dans l'en-tête et le menu, filtres 44 px),
  contour clavier visible, recherche avec contour au focus, « Accueil » du fil d'Ariane invisible sur marche/ et neuf/ corrigé. VERSION 20261203n.

## 03/12/2026 — FILTRES SUR PLACE comme l'Immobilier (Ahmed : « pourquoi le filtre ouvre une nouvelle fenêtre ? ») — EN LIGNE le 03/12/2026 (version 20261203r, ANOMALIES 0)
- Plus de panneau plein écran (accueil, location, neuf) : bloc commun `coquille_filtres()` de `tools/blocs_vo.py` = essentiels visibles (marque, modèle,
  prix min / max) + `<details class="plus-filtres" id="plus-filtres">` « + Plus de filtres » (nombre `#nf` des choix faits dedans, « Tout effacer » `#effacer`)
  + bouton `#voir-n` « Voir les N annonces / versions » DESSOUS. Annonces : `tools/panneau-filtres.html` (essentiels avant `<!--PLUS-->`, groupes `fieldset.groupe-f`
  après ; marques écrites dès le serveur). Neuf : `bloc_filtres_neuf()` (critères = clés de la fiche de neuf.json, un choix seulement si une version l'a ;
  libellés des équipements = `EQ_NEUF`, repris par neuf.js pour les fiches). Puces retirables + puce « Tout effacer » (2 filtres ou plus), « Trier » au-dessus
  de la liste ; données au 1er geste dans le bloc (§ 60). Neuf : lignes des modèles à UN span (3 800 -> 2 900 éléments). Photo du modèle si neuf.json a
  `photo` (+ `photo_credit` texte ou {auteur, licence, lien}), lazy / no-referrer, sinon logo ; image qui ne charge pas -> logo.
  Tests : test_neuf.mjs (48), bloc « filtres sur place » de test_site.mjs, FONCTIONS. VERSION 20261203q.
- **Photos des voitures neuves (03/12/2026, décision d'Ahmed)** : catalogue spécialisé AVEC accord d'abord (photo par son LIEN, jamais copiée ;
  `python robot/neuf.py --photos`, `robot/neuf_photos.py`), Wikimedia libre en DERNIER recours (`--photos-commons`, crédit auteur + licence sous la photo).
  351 modèles sur 352 (DFSK E5 sans photo -> logo). À revoir : BYD Tang (photo de 2016). CSP img-src : catalogue + upload.wikimedia.org.
  Cartes neuf : nom de marque = `vs[0].marque` (les marques sans logo ont une pastille d'initiale dans le titre).

## 05/12/2026 — DESIGN.1 accueil (grille UI UX Pro Max, avant / après validé par Ahmed : « oui »)
- Titre `h1.titre-vo` VISIBLE (avant caché) ; noms des modèles du classement sur 2 lignes (plus « Volkswag… ») ; « ce mois » sans retour à la ligne ; photo qui ne se charge pas = vignette neutre `.ph-vide` (écouteur `error` de fin d'assets/annonces.js, jamais d'image cassée) ; ordinateur ≥ 1024 px : page de 1 120 px, catégories sur une ligne, annonces sur 2 colonnes. Bloc « DESIGN.1 » de fin d'assets/annonces.css ; test « DESIGN.1 » de tools/test_site.mjs (vérifié par sabotage). VERSION 20261205a. Points 6-7 faits le 05/12 (VERSION 20261205b) : liens du pied à 44 px ; rangée qui défile (menu, catégories) estompée au bout (`deborde-fin`, fin de assets/page.js, aussi en arabe) ; le menu et les boutons Partager / langue avaient déjà leur zone invisible de 44 px (03/12). Reste : 13 tailles de texte (point 8).

## 06/12/2026 — « Neuf » de la recherche des annonces = page « Voitures neuves » (capture d'Ahmed : « X1 » + « Neuf » ne donnait pas le même résultat)
- Avant : « Neuf » filtrait les ANNONCES (champ etat = neuf) au lieu du catalogue du neuf. Maintenant (assets/annonces.js `adresseNeuf`, `lienNeuf`) :
  voitures / utilitaires -> « Neuf » ouvre neuf/ (ar/neuf/) avec ?q=&marque=&modele=&pmin=&pmax=&energie=&carro=&boite= (lus par la fin d'assets/neuf.js,
  valeur inconnue ignorée) ; motos, camions… (absents de donnees/neuf.json) -> annonces « neuf » + phrase honnête ; « Les deux » -> lien « prix du neuf »
  de la même recherche. Test « Neuf » de tools/test_site.mjs (FR + AR, vraies données du neuf, vérifié par 2 sabotages) + FONCTIONS. VERSION 20261206a.

## 06/12/2026 — « Plus de confiance » sur le Pass (étude « Pass sans achat » d'Ahmed ; EN LIGNE le 06/12/2026, tests verts)
- Vendeur nommé dans l'étape de paiement (module commun 2026-12-06b, texte `paieVendeur` : « Vendu par Clicvia (clicvia.com), éditeur de sites web en Tunisie »).
- pass/ (gabarit `tools/gabarits/pass.html`) : formulaire juste sous l'offre (avant « Comment ça marche ? », qui dit maintenant « ci-dessus ») ; « J'ai un code » reste en haut.
  À 390 px : formulaire à 1 563 px au lieu de 2 057 (FR), 1 395 au lieu de 1 839 (AR). Tests « juste sous l'offre » et « vendeur nommé » (FR + AR). VERSION 20261206b.
- Carte de prix = vrai bouton (`button.tarif[data-choisir-formule]`, module commun `cartesFormules`) : elle amène au formulaire (curseur dans « nom ») ;
  test « la carte de prix est un vrai bouton » (FR + AR).
- « Comment ça marche ? » COMPACT (règle commune § 66.6, Ahmed 06/12/2026) : `section.comment-pass` > `details.comment-pli` replié, titre + pastille « N étapes » ;
  style en fin d'assets/style.css (avant PAIEMENT-COMMUN) ; test « compact (§ 66) » (vérifié par sabotage).
- **06/12/2026 (suite)** : « Neuf » d'une recherche « Mercedes » : les annonces écrivent « Mercedes », le catalogue « Mercedes-Benz » -> la marque était ignorée.
  Fin d'assets/neuf.js : une marque absente de la liste prend la SEULE marque du catalogue qui commence pareil (« mercedes » -> « mercedes-benz ») ;
  test « neuf/?marque=mercedes » (FR + AR) de tools/test_site.mjs. VERSION 20261206d, EN LIGNE le 06/12/2026 (tests verts).
- **06/12/2026 — DESIGN.1 point 8 (« fais tous » d'Ahmed)** : accueil ramené de 13 tailles de texte à 7 au téléphone (12 · 13 · 14 · 16 · 17 nom du site · 18 · 21 px ;
  + 24 px pour le titre sur ordinateur) : bloc « DESIGN.1 point 8 » de fin d'assets/annonces.css + pied 13 px, petite ligne sous le nom 12 px, barème mobile 12 px
  (style.css). Test « DESIGN.1 point 8 » de tools/test_site.mjs. VERSION 20261206e, EN LIGNE le 06/12/2026 (capture avant / après validée par Ahmed).

## 10/12/2026 — LANGUES.LIENS (Bing : la bonne langue pour chaque recherche, même réparation que Documents)
- Cause : le <head> était juste (hreflang, canonical, lang) mais aucune page n'avait de lien <a> lisible SANS script vers l'autre langue
  (bouton de langue fabriqué par assets/page.js) ; ni <meta http-equiv="content-language">, ni xhtml:link dans le plan du site ;
  des titres > 60 et descriptions > 155 caractères. Bing ne prend hreflang que comme indice faible.
- Réparation (générateur) : tools/construire.py (tete_langues + lien_autre_langue, titre_seo/desc_seo sans « … », plan du site), titres et descriptions FR réécrits dans tools/gabarits/ et tools/sources/echeances.html, style .autre-langue (assets/style.css, version 20261210a). Chaque page FR porte « Cette page en arabe », chaque page AR « هذه الصفحة بالفرنسية »
  (<a href hreflang rel="alternate">, avant le pied de page, 44 px) ; content-language = lang ; titre FR <= 60 (AR <= 70), description 40-155, jamais « … ».
- Test qui bloque : tools/test_site.mjs (bloc LANGUES.LIENS) — vérifié par sabotage. Contrôle en ligne commun : `outils visibilite/liens_langues.py <site> --pages 4`.

## 15/12/2026 — COMPTEUR.TOUS : 2 appareils au plus par code (§ 77, oui d'Ahmed ; 2 et non 3 : décision d'Ahmed 15/12)
- Compteur GRATUIT https://pass-compteur.clicvia.com (projets-ahmed : `outils communs/pass-compteur/`) appelé par le module commun (`PassCommun.compteur`, version 2026-12-15a) depuis le bloc « COMPTEUR.TOUS » de `assets/pass.js` : à l'activation d'un code (refusé = rien gardé, message « déjà utilisé sur 3 appareils » / « bloqué pour 7 jours ») et à chaque revérification (refusé / bloqué = code effacé de l'appareil) ; Pass de 24 h compté par le réglage `compteur` de `pass-reglages.js`. Envoyé : début de l'empreinte du code + numéro d'appareil au hasard + formule. Panne = Pass ouvert. Module chargé à la demande sur les pages sans lui. CSP `connect-src` + `https://pass-compteur.clicvia.com` sur toutes les pages qui chargent pass.js (test). Ligne dans « Comment fonctionne le site ? ».

## 15/12/2026 — Liens vers Documents Tunisie dans la bonne langue (LIENS.SITES)
- achat-vente : cartes « Contrat de vente de voiture » et « Procuration pour conduire » doublées en `<a data-l="fr">` (-> documents.clicvia.com/fr/…) et
  `<a data-l="ar">` (-> racine arabe) ; + ligne « Aussi, gratuits à remplir » (vente-moto, procuration). Accueil : ligne sous les annonces (contrat voiture / moto).
  Location : ligne « procuration de conduite ». Clics `lien-site/documents-…`. Test dans test_site.mjs. Reste : /echeances/ (lien racine arabe sur la page
  française) — page tenue par un autre assistant le 15/12, à corriger de la même façon.

## 16/12/2026 — Photos vides (capture d'Ahmed)
- 16/12/2026 — Photos vides (capture d'Ahmed) : une source d'annonces renvoie (301) ses photos vers un autre sous-domaine, bloqué par la CSP img-src -> vignettes vides ; le sous-domaine a été ajouté à la CSP (construire.py, 27 pages) + test « la CSP autorise les photos de cette source » de test_site.mjs. Nouvelle source d'images = l'ajouter à la CSP ET au test. (Nom du site jamais écrit ici : le test des noms concurrents lit ce fichier.)

## 16/12/2026 — Couleur dans les filtres visibles (Ahmed : « ajouter couleur dans le filtre »)
- Le filtre Couleur existait dans « + Plus de filtres » : il est maintenant parmi les filtres TOUJOURS visibles (repère `ess-couleur` de
  `tools/panneau-filtres.html`, avant `<!--PLUS-->` ; toute la largeur au téléphone, 5 colonnes sur ordinateur, fin d'assets/annonces.css).
- Aucune source ne donne la couleur dans un champ à part sur ses pages de liste (vérifié le 16/12) : ~9 % des annonces l'écrivent ; on ne la devine jamais.
  `couleur_de()` : salon, habitacle, moquette, « Rose Blanche » (entreprise) ne sont plus la couleur ; tests test_annonces.py + test_site.mjs. VERSION 20261216b.
- **Design system commun clicvia-ds (§ 91, lot 3, 17/12/2026)** : `assets/clicvia-ds/` = copie du module de projets-ahmed (JAMAIS modifiée ici :
  `python "outils communs/design-system/synchroniser.py" --site voiture`). Gabarit construire.py + `tools/sources/echeances.html` : `<html class="ds">`,
  module chargé juste avant style.css (même `?v=` VERSION), police hébergée (Noto Kufi Arabic préchargée sur les pages arabes), plus de Google
  Fonts (CSP `font-src 'self'`). Couleur du site = `--p` (bleu nuit #2B3990, clair en sombre) ; arrondis / ombres / polices = jetons `--ds-*` ;
  sélecteur de langue commun `.ds-langues` « Fr | ع » (page.js) ; pied `.ds-pied` signé Clicvia. Test « clicvia-ds (§ 91) » dans test_site.mjs.

## 24/12/2026 — ALERTE « nouvelles annonces » (Ahmed : « ajoute aussi alerte à annonce voiture ») — PRÊTE, CACHÉE tant que le robot Telegram n'existe pas
- `assets/alerte.js` : bouton « Être alerté des nouvelles annonces » sous « Voir les N annonces » (accueil FR + AR), lien Telegram fait avec les filtres (catégorie, marque,
  modèle, gouvernorat, prix max, année min, km max, énergie, boîte) ; `?alerte=CODE` rouvre les mêmes filtres. `ROBOT` vide = aucun bouton. Gratuite, comme l'Immobilier.
- Robot d'envoi : dépôt privé `voiture-pass` (`tools/alertes.py`) ; même format de code des deux côtés (tests croisés). Mise en service : README de voiture-pass, « Alertes »
  (dont la ligne « alerte » à écrire dans « Comment fonctionne le site ? » + FONCTIONS au moment où `ROBOT` est rempli). Tests : bloc « ALERTE » de tools/test_site.mjs. VERSION 20261224a.
- **24/12/2026 (soir) : EN SERVICE** (`ROBOT = "AlerteAutoMotoTunisieBot"`, créé par Ahmed) ; envois à 8h après la mise à jour de la nuit + un passage à 18h (Worker reveil-publications, sinon horaire du robot `alertes` de voiture-pass). Bande « Être alerté » jaune SOUS LA RECHERCHE et sous la liste (Ahmed : « il est caché, je ne l'ai pas trouvé »). VERSION 20261224c.
- **24/12/2026 (nuit, Ahmed : « tu as oublié la règle : la cloche doit bouger »)** : § 19 des règles communes : cloches des deux bandes « Être alerté » animées en continu (`cloche-secoue`, fin d'assets/annonces.css ; immobiles si « réduire les animations ») ; test qui bloque dans test_site.mjs. VERSION 20261224d.
- **24/12/2026 (nuit, Ahmed : « pourquoi 3 lignes ? le bouton est trop grand »)** : bande d'alerte à 2 lignes au plus (titre court « Alerte nouvelles annonces » + petite ligne, jamais coupées en deux ; ~52 px de haut) ; test qui bloque. VERSION 20261224e.

## 27/12/2026 — PUBLIER UNE ANNONCE avec photos (Ahmed : « les visiteurs devront être capables de faire leur annonce et d'ajouter leurs photos ; ce module doit être prêt pour tout autre nouveau site d'annonces »)
- `deposer/` (formulaire, sans compte, 4 photos au plus, position facultative à 300 m) et `annonce/?id=<code>` (une annonce, noindex, hors du plan du site : `HORS_PLAN` de construire.py), FR + ar/. En ligne TOUT DE SUITE.
- `assets/depot-annonces.js` et `assets/position.js` = COPIES des modules communs de projets-ahmed (« outils communs/depot-annonces », « position-bien ») : jamais modifiés ici (test). Service : `https://photos.clicvia.com`
  (Worker « outils communs/depot-photos » : règles, 3 annonces par numéro, 2 signalements = cachée, 15 à 60 jours). La clé pour retirer reste dans le téléphone (`clicvia-mes-annonces`) ; e-mail et téléphone jamais dans ce dépôt public.
- Liste : `avecLesNotres()` d'assets/annonces.js lit la liste en direct (4 s au plus ; service muet = la liste de la nuit) ; robot : `clicvia_page()` de robot/sources.py (source « clicvia », 0 annonce = normal) -> IA du prix, alertes Telegram, Google.
- CSP : photos.clicvia.com partout ; cdnjs + OpenStreetMap seulement sur deposer/ (`csp: carte` du gabarit). Tests : bloc « 27/12/2026 » de test_site.mjs, test_annonces.py. VERSION 20261227a (2 sabotages). 
- **Affiche « À vendre / À louer » (27/12/2026, « oui » d'Ahmed)** : `assets/panneau.js` = COPIE du module commun (projets-ahmed « outils communs/email-clients/panneau.js »), jamais modifiée ici (test). Exemple avant le formulaire
  (`assets/panneau-exemple.svg`), affiche + PDF dès la publication (`affiche()` de deposer.js), e-mail dans les 15 minutes (api-email.clicvia.com/affiche relit marque, modèle et année sur l'annonce). Jamais de prix ni d'arabe ;
  téléphone seulement si « Montrer mon numéro » est coché. VERSION 20261227b.

## 27/12/2026 — RAPPELS TELEGRAM dans le Pass Ma voiture (« oui » d'Ahmed)
- Page Mes échéances, sous « Ajouter les rappels à mon agenda » : `rappelsTelegram()` / `lienRappels()` d'assets/accueil.js. Code ACTIF = bouton « Recevoir ces rappels sur Telegram » (une voiture par lien) ;
  24 h d'attente = une phrase ; sans Pass = lien vers le Pass (`clic/pass-rappels-telegram`). L'agenda (.ics) reste gratuit pour tous.
- Robot : dépôt privé voiture-pass (`tools/rappels.py`), même robot Telegram que l'alerte (`PASS.robotRappels`). Format du lien `r1_…` identique des deux côtés, même exemple dans les deux tests.
- Textes changés : Pass (4 avantages au plus), conditions § 1, 9, 10, « Comment fonctionne le site ? » (+ FONCTIONS) : les dates quittent le téléphone SEULEMENT si le client appuie. VERSION 20261227c.
- **3 voitures au plus** (Ahmed : « une famille n'a jamais 5 voitures ») sur le site, le robot et l'e-mail ; page du Pass : d'abord le rappel Telegram, puis le carnet, puis « Jusqu'à 3 voitures ». « J'ai déjà un code » lisible. VERSION 20261227d.
- **30/12/2026 — page du Pass (§ 104)** : paragraphe sous le titre et titre de la carte « Ce que vous recevez » retirés ; titre 2 lignes « Pass Ma voiture » / « rappels pour 3 voitures et carnet des dépenses » (`.titre-alerte`, sans logo). VERSION 20261230a.
- **31/12/2026 — deposer/ (Ahmed)** : module commun `assets/formulaire-depot.js/.css` (jamais modifié ici, § 107) : cases qui manquent en rouge et clignotantes, aperçu avant publication, « Merci » avec lien à copier ; lien privé `?gerer=<code>#cle=…` reçu par e-mail pour modifier ou supprimer ; compteur de caractères. VERSION 20261231a.

## 01/01/2027 — ancienne adresse /annonces/ et annonces juste après la recherche (§ 109, adresses ouvertes par les visiteurs)
- `/annonces/` et `/ar/annonces/` (page publiée une heure le 03/12, devenue l'accueil) donnaient « Page introuvable » : petite page `noindex`, hors du plan du site, qui mène tout de suite à `/` ou `/ar/`
  (recherche de l'adresse gardée : `assets/ancienne-adresse.js` ; sans script : meta refresh). Fabriquée par `ANCIENNES` / `page_ancienne()` de tools/construire.py : une autre adresse retirée = une ligne.
- Accueil (FR + AR) : 1re annonce à 1,6 écran de téléphone au lieu de 2,4 : classement des modèles, hausses, prix par gouvernorat et phrase des chiffres sont SOUS les annonces (gabarit accueil.html).
  Ne rien remettre entre le bloc des filtres et `entete-liste` : le test « accueil … tout de suite les annonces » bloque.
- **02/01/2027 — langue (§ 110)** : toucher « ع » ou « Cette page en arabe » ramenait le visiteur à l'ancienne langue : le choix n'était pas gardé. Il est gardé au toucher de tout lien `a[hreflang]` (début d'assets/page.js), et une page que l'on quitte (`partie`) ne le réécrit plus. Test « langue : le choix est gardé » de test_site.mjs (vérifié par sabotage).
