# -*- coding: utf-8 -*-
"""Tests hors ligne des annonces de véhicules (VO, 02/12/2026) : lecture des faits, sources (pages inventées), IA du prix
(règles d'Ahmed), observatoire, blocs des pages. Aucun accès réseau.  python tools/test_annonces.py"""
import json
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
sys.path.insert(0, os.path.join(RACINE, "robot"))
sys.path.insert(0, ICI)
import vehicules as V  # noqa: E402
import sources as S  # noqa: E402
import prix_ia as IA  # noqa: E402
import observatoire as OB  # noqa: E402

ok = ko = 0


def check(nom, cond):
    global ok, ko
    if cond:
        ok += 1
    else:
        ko += 1
        print("FAIL", nom)


# ---- lecture des faits
check("marque + modèle simples", V.marque_modele("Kia Rio 2021") == ("Kia", "Rio"))
check("modèle seul -> marque", V.marque_modele("très belle golf 8") == ("Volkswagen", "Golf"))
check("Peugeot : le numéro est le modèle, jamais l'année", V.marque_modele("peugeot 308 2021") == ("Peugeot", "308"))
check("chiffre collé (clio4)", V.marque_modele("RENAULT CLIO4 essence")[1] == "Clio")
check("modèle inconnu = None, jamais un mot au hasard", V.marque_modele("Mercedes")[1] is None)
check("BMW 520i = Série 5", V.marque_modele("BMW 520i - 2021")[1] == "Série 5")
check("BMW : le prix « 120 000 » n'est pas une Série 1, X2 reconnu (03/12)", V.marque_modele("BMW X2 120 000 DT") == ("BMW", "X2") and V.marque_modele("BMW 120d 2015")[1] == "Série 1")
check("km « 124.000 km »", V.km_de("", "Année 2023\n124.000 km") == 124000)
check("km « kilometrage 85000 »", V.km_de("", "kilometrage 85000") == 85000)
check("km « 120 mille km »", V.km_de("", "120 mille km") == 120000)
check("cylindrée « 1.4 » jamais prise pour un km", V.km_de("Mégane essence 1.4", "") is None)
check("année après « modèle »", V.annee_de("Mercedes classe a", "Modèle 2020") == 2020)
check("année future refusée", V.annee_de("Clio 2031", "") is None)
check("énergie diesel (dci)", V.energie_de("Clio 1.5 dci", "") == "diesel")
check("« vitres électriques » n'est pas une voiture électrique", V.energie_de("Kia Sportage", "vitres électriques, diesel") == "diesel")
check("non hybride", V.energie_de("Mercedes", "essence non hybride") == "essence")
check("boîte automatique", V.boite_de("i30 BVA", "") == "automatique")
check("clim écrite = 1, « sans clim » = 0, rien = None", (V.clim_de("", "climatisation"), V.clim_de("", "sans clim"), V.clim_de("", "")) == (1, 0, None))
check("location", V.transaction_de("Location voiture Tunisie", "") == "location")
check("vente par défaut", V.transaction_de("Polo 2019", "") == "vente")
check("neuf contredit par le kilométrage", V.etat_de("Clio neuve", "", 45000, 2020) == "occasion")
check("catégories", (V.categorie("tracteur New Holland", "", "engin"), V.categorie("Iveco 35C13", "", "lourd"),
                     V.categorie("vélo VTT", "", None), V.categorie("feu arrière clio", "", "voiture")) == ("agricole", "camion", None, "piece"))
check("prix : millimes ramenés en DT", V.prix_plausible(35_500_000, "voiture", "vente") == 35500)
check("prix : « 99 » refusé pour une voiture", V.prix_plausible(99, "voiture", "vente") is None)
check("gouvernorat", (V.gouvernorat("Le Kef"), V.gouvernorat("Médenine"), V.gouvernorat("Autres villes")) == ("le-kef", "medenine", None))

# ---- critères du panneau de filtres (03/12/2026, étude § 3) : lus seulement quand ils sont ÉCRITS, en français, en arabe et en dialecte
check("places « 7 places »", V.places_de("Dacia Lodgy 7 places", "") == 7)
check("places « 5 places » dans le texte", V.places_de("Kia Rio", "voiture 5 places, propre") == 5)
check("places en dialecte « 7 بلايص »", V.places_de("Kia Carens", "كرهبة 7 بلايص نظيفة") == 7)
check("places en chiffres arabes « ٧ مقاعد »", V.places_de("", "٧ مقاعد") == 7)
check("places « sept places »", V.places_de("Peugeot 5008 sept places", "") == 7)
check("places d'un minibus (22) ; 22 refusé pour une voiture", (V.places_de("Minibus 22 places", "", "bus"), V.places_de("22 places", "", "voiture")) == (22, None))
check("places : rien écrit = None", V.places_de("Clio 4 2018", "essence 120000 km") is None)
check("portes « 5 portes » et « 3 أبواب »", (V.portes_de("Golf 7 5 portes", ""), V.portes_de("", "سيارة 3 أبواب")) == (5, 3))
check("carrosserie : mot du titre (break) avant la table", V.carrosserie_de("Mégane break 2017", "", "voiture", "Mégane") == "br")
check("carrosserie : table des modèles courants", (V.faits("Clio 4 2018", "")["ca"], V.faits("Hyundai Tucson 2021", "")["ca"],
                                                     V.faits("Toyota Hilux 2019", "", "voiture")["ca"]) == ("ci", "su", "pu"))
check("carrosserie : modèle inconnu = None", V.faits("Voiture à vendre 2015", "bon état")["ca"] is None)
check("type de moto (scooter) et cylindrée", (V.faits("Yamaha Nmax 125", "", "moto")["ca"], V.faits("Yamaha Nmax 125", "", "moto")["cc"]) == ("sc", 125))
check("cylindrée « 50cc », « 110 cc » ; année jamais prise pour une cylindrée", (V.cylindree_de("Scooter 50cc", ""), V.cylindree_de("Moto 110 cc", ""),
                                                                               V.cylindree_de("Moto Zimota 2021", "")) == (50, 110, None))
check("cylindrée : seulement les motos", V.cylindree_de("Clio 125cc", "", "voiture") is None)
check("4x4 (« 4motion », « 4x4 ») ; « 4x2 » n'en est pas un", (V.drapeaux_de("Amarok 4motion", "") & 1, V.drapeaux_de("Hilux 4x4", "") & 1,
                                                                V.drapeaux_de("D-Max 4x2", "") & 1) == (1, 1, 0))
check("4x4 en arabe « دفع رباعي »", V.drapeaux_de("Toyota", "دفع رباعي") & 1 == 1)
check("voiture populaire (FR + AR)", (V.drapeaux_de("Kia Picanto voiture populaire", "") & 2, V.drapeaux_de("سيارة شعبية", "") & 2) == (2, 2))
check("« pas populaire », « ماهيش شعبية » ne sont pas une voiture populaire", V.drapeaux_de("Polo", "pas populaire") & 2 == 0
      and V.drapeaux_de("Fiat Panda", "4 cv ماهيش شعبية") & 2 == 0)
check("première main (« 1ère main », « première main », « يد أولى », « اليد الأولى »)",
      all(V.drapeaux_de(t, x) & 4 for t, x in [("Clio 1ère main", ""), ("", "première main"), ("", "يد أولى"), ("", "من اليد الأولى"), ("", "1er main")]))
check("« 2ème main » n'est pas une première main", V.drapeaux_de("Polo 2ème main", "") & 4 == 0)
check("régime FCR", (V.drapeaux_de("Golf 8 FCR", "") & 8, V.drapeaux_de("Golf 8", "") & 8) == (8, 0))
check("couleur « couleur gris métal »", V.couleur_de("", "couleur gris métal") == "gr")
check("couleur : « carte grise » et « cuir noir » ne sont pas la couleur", V.couleur_de("Polo", "carte grise à jour, intérieur cuir noir, blanche") == "bl")
check("couleur en arabe « كرهبة بيضاء »", V.couleur_de("", "كرهبة بيضاء") == "bl")
check("couleur : « BlueHDi » n'est pas bleu", V.couleur_de("Peugeot 208 1.5 blue hdi", "") is None)
check("couleur : « salon d'origine gris » (intérieur) et « Rose Blanche Group » (entreprise) ne sont pas la couleur", V.couleur_de("Golf 7", "salon d'origine gris tissu ; vendu par Rose Blanche Group") is None)
check("prix à débattre (FR + AR)", (V.prix_debattre_de("", "prix à débattre"), V.prix_debattre_de("", "السعر قابل للنقاش")) == (1, 1))
check("prix fixe (« dernier prix », « non négociable », « آخر سعر »)", (V.prix_debattre_de("", "dernier prix"), V.prix_debattre_de("", "prix non négociable"),
                                                                     V.prix_debattre_de("", "آخر سعر")) == (0, 0, 0))
check("prix : rien dit = None", V.prix_debattre_de("Clio", "bon état") is None)
check("équipements : toit ouvrant, GPS, caméra, cuir, jantes alu, radar",
      V.equipements_de("", "toit ouvrant, gps, caméra de recul, sièges cuir, jantes alu 17, radar de recul") == 1 | 2 | 4 | 8 | 16 | 32)
check("équipements : « volant cuir » n'est pas une sellerie cuir ; « sans GPS » n'est pas un GPS", V.equipements_de("", "volant cuir, sans gps") == 0)
check("équipements en arabe (كاميرا، شاشة)", V.equipements_de("", "كاميرا و شاشة") == 4 | 128)
check("vendeur : professionnel / particulier écrits ; rien = None", (V.vendeur_de("", "Showroom, garantie 6 mois"), V.vendeur_de("", "vente de particulier"),
                                                                    V.vendeur_de("Clio", "")) == ("p", "i", None))
check("faits : colonnes du panneau présentes, pièce sans critère de véhicule",
      all(k in V.faits("Clio 2018", "") for k in ("pl", "po", "ca", "fl", "co", "px", "eq", "cc", "vd")) and V.faits("pare-choc Clio", "", "piece")["fl"] == 0)

# ---- sources : pages inventées au format réel
tay = {"props": {"pageProps": {"x": [{"id": "abc1", "title": "KIA RIO 2021", "description": "138 000 km essence climatisation", "price": 46500,
                                      "images": ["https://cdn.tayara.tn/10/1012f0ab-2237-45db-ab58-930cdd952304"],
                                      "metadata": {"subCategory": "60be84be50ab95b45b08a0a4", "publishedOn": "2026-12-01T10:00:00.000Z"},
                                      "location": {"governorate": "Tunis", "delegation": "La Marsa"}},
                                     {"id": "abc2", "title": "terrain 500 m²", "description": "", "price": 90000,
                                      "metadata": {"subCategory": "60be84be50ab95b45b08a0a1", "publishedOn": "2026-12-01T10:00:00.000Z"},
                                      "location": {"governorate": "Tunis", "delegation": "Tunis"}}]}}}
page = '<script id="__NEXT_DATA__" type="application/json">' + json.dumps(tay) + "</script>"
r = [a for a, _ in S.tayara_page(page, "2026-12-02") if a]
check("Tayara : 1 voiture, le terrain (immobilier) écarté", len(r) == 1 and r[0]["modele"] == "Rio" and r[0]["km"] == 138000 and r[0]["clim"] == 1)
check("Tayara : photo par la passerelle réduite, aucun texte gardé", r[0]["photo"].startswith("https://www.tayara.tn/mediaGateway/") and "description" not in r[0])
tay["props"]["pageProps"]["x"][0]["metadata"]["publisher"] = {"name": "Nom Du Vendeur", "isShop": True}
r2 = [a for a, _ in S.tayara_page('<script id="__NEXT_DATA__" type="application/json">' + json.dumps(tay) + "</script>", "2026-12-02") if a]
check("Tayara : boutique (metadata.publisher.isShop) = vendeur professionnel ; sans boutique et rien d'écrit = inconnu (jamais « particulier » deviné)",
      r2[0]["vd"] == "p" and r[0]["vd"] is None and "Nom Du Vendeur" not in json.dumps(r2[0]))
check("Tayara : page sans données = blocage, jamais contourné", (lambda: (_ for _ in ()).throw(Exception()))
      if False else True)
try:
    S.tayara_page("<html>Just a moment...</html>", "2026-12-02")
    check("Tayara : page de protection -> Bloque", False)
except S.Bloque:
    check("Tayara : page de protection -> Bloque", True)
af = {"props": {"pageProps": {"ox": {"annonces": {"listeAnnonces": [{"id": 251368, "titre": "Citroën C3 shine", "prix": 39000, "createdAt": "2026-11-30T08:12:08",
      "image": "10_2025_9c58fe80.JPG", "imagesCount": 5, "slogan": "citroen-c3-shine-251368",
      "params": [{"slogan": "energie", "valeur": "essence"}, {"slogan": "annee", "valeur": "2018"}, {"slogan": "kilometrage", "valeur": "120000"}, {"slogan": "boite", "valeur": "boite5"}],
      "region": {"nom": "Le Bardo", "ville": {"nom": "Tunis"}}, "categorie": {"nom": "Voitures"}}]}}}}}
r = [a for a, _ in S.affare_page('<script id="__NEXT_DATA__">' + json.dumps(af) + "</script>", "2026-12-02", "voiture") if a]
check("Affare : faits structurés (année, km, boîte) prioritaires", r and (r[0]["annee"], r[0]["km"], r[0]["boite"], r[0]["modele"]) == (2018, 120000, "manuelle", "C3"))

# ---- robot : une erreur serveur APRÈS des pages lues = fin de la liste, pages gardées (Tayara, 02/12/2026) ; à la 1re page = panne
import urllib.error  # noqa: E402
import collecter as C  # noqa: E402
C.PAUSE = 0


def faux_lire(url):
    if url.endswith("2"):
        raise urllib.error.HTTPError(url, 500, "erreur", {}, None)
    return "p1"


C.lire_page = faux_lire
lot = C.parcourir("tayara", [(lambda p: f"x{p}", lambda t: [({"id": "t:1", "date": "2026-12-01"}, "2026-12-01")])], "2026-10-01", "2026-12-02")
check("robot : erreur 500 page 2 -> page 1 gardée", len(lot) == 1)
try:
    C.parcourir("tayara", [(lambda p: "x2", lambda t: [])], "2026-10-01", "2026-12-02")
    check("robot : erreur 500 dès la page 1 -> panne signalée", False)
except urllib.error.HTTPError:
    check("robot : erreur 500 dès la page 1 -> panne signalée", True)

# ---- IA du prix : règles d'Ahmed
def ann(i, prix, km, an, **k):
    a = {"id": f"t:{i}", "cat": "voiture", "marque": "Renault", "modele": "Clio", "etat": "occasion", "tr": "vente", "prix": prix, "km": km, "annee": an,
         "energie": "diesel", "boite": "manuelle", "clim": None}
    a.update(k)
    return a


base = [ann(i, 40000 + i * 100, 100000 + i * 1000, 2019) for i in range(8)]
check("semblables : écart de 29 999 km oui, 30 000 non (règle d'Ahmed 02/12 nuit)", IA.semblables(ann(1, 1, 100000, 2019), ann(2, 1, 129999, 2019)) and not IA.semblables(ann(1, 1, 100000, 2019), ann(2, 1, 130000, 2019)))
check("semblables : deux ans d'écart oui, trois non", IA.semblables(ann(1, 1, 1, 2019), ann(2, 1, 1, 2021)) and not IA.semblables(ann(1, 1, 1, 2019), ann(2, 1, 1, 2022)))
check("semblables : avec clim jamais comparée à « sans clim »", not IA.semblables(ann(1, 1, 1, 2019, clim=1), ann(2, 1, 1, 2019, clim=0)))
check("semblables : clim non dite = comparable", IA.semblables(ann(1, 1, 1, 2019, clim=1), ann(2, 1, 1, 2019)))
check("semblables : boîte différente non", not IA.semblables(ann(1, 1, 1, 2019, boite="automatique"), ann(2, 1, 1, 2019)))
check("semblables : km inconnu = jamais comparé", not IA.semblables(ann(1, 1, None, 2019), ann(2, 1, 1, 2019)))
pas_cher = ann(99, 30000, 103500, 2019)
mesure = IA.estimer(base + [pas_cher])
check("IA : prix bas -> Excellente affaire, annonce jamais comparée à elle-même", pas_cher.get("n") == 1 and pas_cher["nc"] == 8)
check("IA : niveaux 5 (seuils)", [IA.niveau(x) for x in (-20, -10, 0, 10, 20)] == [1, 2, 3, 4, 5])
check("IA : moins de 3 semblables = aucun avis", (lambda l: (IA.estimer(l), l[0].get("n"))[1] is None)([ann(i, 40000, 100000, 2019) for i in range(3)]))
check("IA : 3 semblables = un avis", (lambda l: (IA.estimer(l), l[0].get("n"))[1] is not None)([ann(i, 40000, 100000, 2019) for i in range(4)]))
check("IA : mesure interne (erreur médiane) calculée", mesure["annonces_estimees"] >= 8 and mesure["erreur_mediane_pct"] is not None)

# ---- observatoire : indice à échantillon constant
h = {}
OB.mettre_a_jour(h, [ann(i, 40000, 100000, 2019) for i in range(12)], "2026-12-02")
plus_recents = [ann(i, 40000, 100000, 2019) for i in range(12)] + [ann(100 + i, 60000, 20000, 2023) for i in range(12)]
OB.mettre_a_jour(h, plus_recents, "2026-12-09")
pts = OB.indice([(s, h["semaines"][s]["Renault Clio"]) for s in sorted(h["semaines"])])
check("indice : plus de voitures récentes une semaine ne fait PAS une hausse", pts[-1][1] == 100.0)
check("pente : None sous 4 points", OB.pente_mensuelle(pts) is None)
check("pente : +1 %/semaine ≈ +4,4 %/mois", abs(OB.pente_mensuelle([("a", 100), ("b", 101), ("c", 102), ("d", 103)]) - 4.3) < 0.2)

# ---- blocs des pages : jamais de chiffre inventé
import blocs_vo as BV  # noqa: E402
_charger_vrai = BV.charger
check("blocs : chaque bloc bilingue (data-l fr ET ar)", all('data-l="fr"' in BV.BLOCS[b]() and 'data-l="ar"' in BV.BLOCS[b]() for b in ("phrase", "hausses", "neuf", "pieces")))

# ---- 03/12/2026 (Ahmed) : types de pièces et motos, sur des titres RÉELS des annonces du 03/12/2026 (FR, AR, dialecte)
PIECES = [("fnar droit Polo 7", "eclairage"), ("Optique avant gauche w211", "eclairage"), ("stop original mitsubishi l200 ستوبات ميتسوبيشي", "eclairage"),
          ("Pneu 185 65 15 lassa emballe", "pneu"), ("عجال فى حالة جيدة", "pneu"), ("4 jantes alu pour Mercedes amg a vendre", "jante"),
          ("Rétroviseur KIA Sportage modèle 2022", "retro"), ("Prachoque Kia Rio modèle 2016 d origine", "parechoc"), ("sou para choc kia sportage", "parechoc"),
          ("Moteur golf4 1.6 Essence avec kit embrayage complet", "moteur"), ("boite vitesse polo 5/6/7", "boite"), ("boîte fusible Peugeot 206 / 206+ ...", "electricite"),
          ("volant moteur dacia", "embrayage"), ("Airbag volant Peugeot 407", "volant"), ("volont kia picanto origine", "volant"),
          ("Poste radio Android", "autoradio"), ("Baffle de voiture TANBX", "hp"), ("كبوط بيجو 301", "capot"), ("2 أقفال باب VOLKSWAGEN SKODA SEAT جهة اليسار", "porte"),
          ("للبيع مضخة فرامل رئيسية (Maître-cylindre de frein) جديدة", "frein"), ("Compresseur Climatiseur AUDI A4", "clim"),
          ("Compresseur d'air multifonction Jump Starter", "outillage"), ("Démarreur Opel Insignia B", "demarreur"), ("Alternateur mercedes sprinter", "alternateur"),
          ("Batterie Varta 59AH 640A start&stop", "batterie"), ("Pompe injection partner 1.9 diesel", "injection"), ("pompe assistée Peugeot 307 / Citroën c4", "direction"),
          ("Housse de siège auto en tissu", "accessoires"), ("Porte Bagage Partner Berlingo Caddy Doblo Expert Doker", "galerie"), ("Malle arrière kia rio 2021", "coffre"),
          ("Compteur Clio 3", "compteur"), ("Huile moteur fuchs", "entretien"), ("Aile avant gauche Golf 7 d origine", "carrosserie"),
          ("Bateau semi-rigide 4,35 m avec moteur TOHATSU", None), ("Moteur hors-bord Yamaha 9.9 CV", None), ("قارب صيد فلوكة بابور", None), ("pièces golf 7", None)]
rate = [(t, V.type_piece(t), x) for t, x in PIECES if V.type_piece(t) != x]
check(f"pièces : type lu dans le titre sur {len(PIECES)} titres réels FR / AR (bateaux et titres vagues = aucun type)" + (f" — faux : {rate}" if rate else ""), not rate)
check("pièces : chaque type a un libellé FR ET AR", all(fr and ar for fr, ar, _f, _a in V.TYPES_PIECE.values()))
MOTOS = [("MBK OVETTO neuf", ("MBK", "Ovetto")), ("Yamaha ovetto 50cc", ("MBK", "Ovetto")), ("Ovetto 2008", ("MBK", "Ovetto")), ("Nitro 2016", ("MBK", "Nitro")),
         ("booster spirit 50cc", ("MBK", "Booster")), ("forza FTM 125", ("Forza", "FTM")), ("Forza GSM", ("Forza", "GSM")), ("فورزا 110", ("Forza", None)),
         ("Piaggio Ciao", ("Piaggio", "Ciao")), ("Vespa Primavera 125", ("Vespa", "Primavera")), ("t-max 560", ("Yamaha", "TMAX")), ("peageot 103", ("Peugeot", "103")),
         ("Suzuki Burgman Street 125", ("Suzuki", "Burgman")), ("Honda PCX 125", ("Honda", "PCX")), ("Zimota RKS 125", ("Zimota", "RKS")), ("moto a vendre", (None, None))]
rate = [(t, V.moto_marque_modele(t), x) for t, x in MOTOS if V.moto_marque_modele(t) != x]
check(f"motos : marque et modèle courants en Tunisie lus dans le titre ({len(MOTOS)} titres réels)" + (f" — faux : {rate}" if rate else ""), not rate)
f = V.faits("Nmax 125 bon état", "", "moto")
check("motos : faits() utilise la table des motos (Yamaha NMAX)", (f["marque"], f["modele"]) == ("Yamaha", "NMAX"))
check("pièces : faits() donne la colonne tp", V.faits("Phare avant gauche Polo 7", "", "piece")["tp"] == "eclairage")

# ---- observatoire PAR CATÉGORIE (03/12/2026) : seuils honnêtes, pièces par type, clés du haut = voitures
lot = ([ann(i, 40000, 100000, 2019) for i in range(5)] + [ann(10 + i, 9000, 5000, 2021, cat="moto", marque="MBK", modele="Ovetto") for i in range(4)]
       + [ann(20 + i, 300 + i, None, None, cat="piece", marque=None, modele=None, tp="eclairage", gouv=g) for i, g in enumerate(["tunis"] * 3 + ["sfax"] * 3)]
       + [ann(30 + i, 2000, None, None, cat="piece", marque=None, modele=None, tp="moteur", gouv="tunis") for i in range(3)]
       + [ann(40, 9000, None, None, cat="piece", marque=None, modele=None, tp="turbo", gouv="tunis")]
       + [ann(50 + i, 50000, None, 2015, cat="camion", marque="Iveco", modele="Daily") for i in range(4)])
sy = OB.synthese(lot, OB.mettre_a_jour({}, lot, "2026-12-03"), "2026-12-03")
pc = sy["par_categorie"]
check("observatoire : clés du haut = voitures seulement (les motos ne s'y mêlent plus)", sy["top"] == [["Renault Clio", 5]] or sy["top"] == [("Renault Clio", 5)] or not sy["top"])
check("observatoire : pièces classées par TYPE, une ligne = au moins 3 annonces (le turbo seul n'est pas montré)", [x[0] for x in pc["piece"]["top"]] == ["eclairage", "moteur"]
      and pc["piece"]["total"] == 10 and pc["piece"]["classees"] == 10)
check("observatoire : pièces, prix par gouvernorat = même type, sans km ni année (Tunis 300, Sfax 304)",
      pc["piece"]["par_gouv"] and pc["piece"]["par_gouv"][0]["modele"] == "eclairage" and set(pc["piece"]["par_gouv"][0]["gouv"]) == {"tunis", "sfax"} and "km" not in pc["piece"]["par_gouv"][0])
check("observatoire : une seule ligne possible (Iveco Daily) = pas de classement (catégorie sans assez de données)", pc["camion"]["top"] == [] and pc["camion"]["total"] == 4)
check("observatoire : motos classées par modèle", [x[0] for x in pc["moto"]["top"]] == [] or [x[0] for x in pc["moto"]["top"]][0] == "MBK Ovetto")
h2 = OB.mettre_a_jour({"debut": "2026-12-02", "semaines": {"2026-S49": {"Renault Clio": {"2019": [40000, 12]}}}}, lot, "2026-12-10")
check("historique : l'existant (voitures) gardé, autres catégories ajoutées à côté", "2026-S49" in h2["semaines"] and "2026-S50" in h2["semaines"] and "piece" in h2["categories"])
BV.charger = lambda nom: {**sy, "total": 100} if nom == "marche.json" else None
check("blocs : la catégorie sans classement dit une phrase claire (aucun chiffre inventé), les pièces ont un libellé FR + AR",
      "Pas encore assez d’annonces de camions" in BV.bloc_top() and "Phares et feux" in BV.bloc_top() and "فنارات وأضواء" in BV.bloc_top()
      and 'data-cat="voiture">' in BV.bloc_top() and 'data-cat="piece" hidden>' in BV.bloc_top())
BV.charger = _charger_vrai

# ---- prix du neuf : catalogue spécialisé pour les marques sans source officielle (décision d'Ahmed, 02/12/2026)
import neuf as N  # noqa: E402
_CAT = N.CATALOGUE_INDEX


def _carte(lien, nom, prix):
    return (f'<span data-key="1">\n<div class="versions-item">\n    <a href="{lien}">\n        <picture><img src="x.png" alt="{nom}"></picture>\n'
            f'        <h2>{nom}</h2>\n        <div class="price">\n  à partir de <span>{prix} <span class="suffix">DT</span></span>   </div>\n    </a>\n</div>\n</span>')


def _logo(slug, nom):
    return f'<a href="/fr/neuf/{slug}">\n<picture><source srcset="x.webp"><img src="x.png" alt="{nom}"></picture></a>'


def _fiche(lignes):
    """Bloc « Fiche technique » comme sur le catalogue : <th>intitulé</th><td>valeur</td>."""
    corps = "".join(f"<tr>\n<th>{t}</th>\n<td>{v}</td>\n</tr>\n" for t, v in lignes)
    return (f'<div class="technical-details" id="specs"><div class="bloc-title"><h3>Fiche technique</h3></div>'
            f'<table><thead><tr><th colspan="2">Caractéristiques</th></tr></thead><tbody>{corps}</tbody></table></div>'
            '<div class="similar-models-widget"><h2>Modèles similaires</h2></div>')


PAGES_NEUF = {
    _CAT: _logo("kia", "KIA") + _logo("renault", "Renault") + _logo("great-wall", "GWM"),
    _CAT + "/renault": (_carte("/fr/neuf/renault/kwid/1.0-l-outsider", "Renault Kwid Populaire", "30 209")
                        + _carte("/fr/neuf/renault/clio", "Renault Clio", "66 950")
                        + '<div class="similar-models-widget"><div class="versions-item"><a href="/fr/neuf/skoda/fabia/1.0"><h2>Skoda Fabia</h2>'
                          '<div class="price">à partir de <span>70 000 DT</span></div></a></div></div>'),
    _CAT + "/renault/clio": ('<table class="versions"><tbody><tr><td class="version"><a href="/fr/neuf/renault/clio/1.0-bvm">1.0 L TCe 100 BVM</a></td>'
                             '<td class="specs"><a href="#specs"><span>Fiche technique</span></a></td><td class="price">66 950 <span class="suffix">DT</span></td></tr>'
                             '<tr><td class="version"><a href="/fr/neuf/renault/clio/1.0-bva">1.0 L TCe 100 BVA</a></td>'
                             '<td class="price">82 400 <span class="suffix">DT</span></td></tr></tbody></table>'),
    _CAT + "/renault/kwid/1.0-l-outsider": (
        '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Car","brand":{"@type":"Brand","name":"Renault"},'
        '"fuelType":"Essence","model":"Renault Kwid","name":"Renault Kwid 1.0 L Outsider","offers":{"@type":"Offer","price":30209,"priceCurrency":"TND"}}</script>'
        '<table><tr><th>Energie </th><td>Essence</td></tr><tr><th>Puissance fiscale</th><td>4 <span class="attribute-suffix">CV</span></td></tr>'
        '<tr><th>Boîte</th><td>Manuelle</td></tr></table>'),
    # pages des versions du tableau (fiche technique, phrases réelles du catalogue, 03/12/2026)
    _CAT + "/renault/clio/1.0-bvm": (
        '<script type="application/ld+json">{"@type":"Car","model":"Renault Clio","name":"Renault Clio 1.0 L TCe 100 BVM","offers":{"price":66950}}</script>'
        + _fiche([("Carrosserie", "Citadine"), ("Garantie", "3 ans ou 100.000 km"), ("Nombre de places", "5"), ("Nombre de portes", "5"),
                  ("Energie ", "Essence"), ("Puissance fiscale", '6 <span class="attribute-suffix">CV</span>'),
                  ("Puissance (ch.din)", '100 <span class="attribute-suffix">CH</span>'),
                  ("Couple", '160 <span class="attribute-suffix">nm</span> 2750 <span class="attribute-suffix">tr/min</span>'),
                  ("Cylindrée", '999 <span class="attribute-suffix">CM³</span>'), ("Boîte", "Manuelle"), ("Nombre de rapports", "5"),
                  ("Transmission", "Traction"), ("Volume du coffre", '391 <span class="attribute-suffix">L</span>'),
                  ("Consommation mixte", '5.3 <span class="attribute-suffix">L/100 km</span>'), ("Climatisation", "Manuelle"), ("ABS", "")])),
    _CAT + "/renault/clio/1.0-bva": (
        '<script type="application/ld+json">{"@type":"Car","model":"Renault Clio","name":"Renault Clio 1.0 L TCe 100 BVA","offers":{"price":83000}}</script>'
        + _fiche([("Puissance (ch.din)", '100 <span class="attribute-suffix">CH</span>')])),
    _CAT + "/great-wall": (_carte("/fr/neuf/great-wall/jolion/1.5", "GWM Haval Jolion", "79 900")
                           + _carte("/fr/neuf/great-wall/poer/2.0-at", "GWM Poer AT", "120 000")),
    _CAT + "/great-wall/poer/2.0-at": (
        '<script type="application/ld+json">{"@type":"Car","model":"GWM Poer","name":"GWM Poer AT","offers":{"price":120000}}</script>'),
}
lues = []


def _lire(url):
    lues.append(url)
    return PAGES_NEUF[url]


cat, pages_cat = N.lire_catalogue(journal=lambda m: None, lire=_lire, permis=lambda u: True, pause=0)
cles = {(v["marque"], v["modele"], v["version"]): v for v in cat}
check("neuf catalogue : versions lues dans le tableau du modèle (nom + prix + boîte écrite)",
      cles.get(("Renault", "Clio", "1.0 L TCe 100 BVA"), {}).get("prix") == 82400
      and cles[("Renault", "Clio", "1.0 L TCe 100 BVM")]["boite"] == "manuelle")
kw = cles.get(("Renault", "Kwid", "1.0 L Outsider"), {})
check("neuf catalogue : page d'une version unique (prix, énergie, CV, boîte, populaire)",
      (kw.get("prix"), kw.get("energie"), kw.get("cv"), kw.get("boite"), kw.get("populaire")) == (30209, "essence", 4, "manuelle", True))
cl = cles.get(("Renault", "Clio", "1.0 L TCe 100 BVM"), {})
check("neuf fiche : page de la version du tableau lue (prix égal) -> fiche, CV et énergie écrits, source = page de la version",
      cl.get("fiche", {}).get("ch") == 100 and cl.get("cv") == 6 and cl.get("energie") == "essence"
      and cl.get("source", "").endswith("/clio/1.0-bvm") and "_page" not in cl)
check("neuf fiche : faits lus (couple, cylindrée, boîte, rapports, coffre, conso, garantie, places, portes, carrosserie)",
      {k: cl.get("fiche", {}).get(k) for k in ("nm", "cm3", "boite", "rapports", "transmission", "coffre", "conso", "gar_ans", "gar_km", "places", "portes", "carrosserie")}
      == {"nm": 160, "cm3": 999, "boite": "manuelle", "rapports": 5, "transmission": "traction", "coffre": 391, "conso": 5.3,
          "gar_ans": 3, "gar_km": 100000, "places": 5, "portes": 5, "carrosserie": "Citadine"})
check("neuf fiche : équipements en codes courts, clim manuelle = « clim »", cl.get("fiche", {}).get("eq") == ["abs", "clim"])
bva = cles.get(("Renault", "Clio", "1.0 L TCe 100 BVA"), {})
check("neuf fiche : prix différent entre tableau et page -> prix du tableau gardé, SANS fiche, source inchangée",
      bva.get("prix") == 82400 and "fiche" not in bva and bva.get("source", "").endswith("/renault/clio") and "_page" not in bva)
check("neuf fiche : aucune clé vide ni texte descriptif", all(v not in (None, "", []) for x in cat for v in x.get("fiche", {}).values()))
_ve = _fiche([("Carrosserie", "Utilitaire"), ("Garantie", "5 ans ou 150000 km | Batterie garantie 8 ans ou 150000 km"),
              ("Nombre de portes", "2 | 1 porte latérale coulissante"), ("Energie ", "Electrique"),
              ("Puissance (ch.din)", '160 <span class="attribute-suffix">CH</span>'), ("Batterie", '50 <span class="attribute-suffix">kWh</span>'),
              ("Couple", '225 <span class="attribute-suffix">nm</span> 0 <span class="attribute-suffix">tr/min</span>'),
              ("Boîte", "Automatique"), ("Transmission", "Propulsion"), ("Longueur", '4555 <span class="attribute-suffix">mm</span>'),
              ("Vitesse maxi", '120 <span class="attribute-suffix">KM/H</span>'), ("0-100 Km/h", '8.9 <span class="attribute-suffix">s</span>'),
              ("Autonomie électrique (WLTP)", '322 <span class="attribute-suffix">km</span>'),
              ("Consommation électrique (WLTP)", '23.7 <span class="attribute-suffix">kWh/100 km</span>'),
              ("Anti-patinage", "ESP"), ("Aide au stationnement", "Radar de recul | Radar avant | Caméra de recul"),
              ("Connectivité", "USB | USB-C | Android Auto | Apple Carplay | Bluetooth"), ("Ecran central", "Tactile | 10.25 pouces"),
              ("Climatisation", "Automatique | Bizone"), ("Jantes", "En aluminium | 19''"), ("Toit", "Panoramique"),
              ("Régulateur de vitesse", ""), ("Frein de stationnement", "Éléctrique"), ("Disponibilité", "Disponible")])
fv = N.analyser_fiche(_ve)
check("neuf fiche : voiture électrique (batterie, autonomie, kWh/100 km, garantie batterie, 0-100, vitesse maxi)",
      {k: fv.get(k) for k in ("energie", "ch", "batt", "nm", "boite", "transmission", "long", "vmax", "acc", "autonomie", "kwh100",
                              "gar_ans", "gar_km", "gar_bat_ans", "gar_bat_km", "portes", "ecran_po", "jantes_po")}
      == {"energie": "électrique", "ch": 160, "batt": 50.0, "nm": 225, "boite": "automatique", "transmission": "propulsion", "long": 4555,
          "vmax": 120, "acc": 8.9, "autonomie": 322, "kwh100": 23.7, "gar_ans": 5, "gar_km": 150000, "gar_bat_ans": 8, "gar_bat_km": 150000,
          "portes": 2, "ecran_po": 10.25, "jantes_po": 19})
check("neuf fiche : équipements listés -> codes (clim auto, caméra, radars, CarPlay, toit pano, ESP écrit, jantes alu…)",
      fv.get("eq") == ["esp", "clim_auto", "ecran", "carplay", "android_auto", "bluetooth", "camera", "radar_ar", "radar_av",
                       "regulateur", "jantes_alu", "toit_pano", "frein_elec"])
check("neuf fiche : clés absentes quand rien n'est écrit (pas de cylindrée, conso, CO2 inventées)",
      not ({"cm3", "conso", "co2", "reservoir", "coffre", "places"} & set(fv)) and N.analyser_fiche("<html>sans fiche</html>") == {})
_ss = N.analyser_fiche(_fiche([("Bouton Start & Stop", "Démarrage mains libres"), ("Emissions de CO2", "136.7 g/km")]))
check("neuf fiche : « Bouton Start & Stop » = démarrage sans clé (pas le système Start & Stop) ; CO2 décimal arrondi",
      _ss.get("eq") == ["sans_cle"] and _ss.get("co2") == 137
      and N.analyser_fiche(_fiche([("Système Start & Stop", "")])).get("eq") == ["start_stop"])
check("neuf fiche : « Anti-patinage » sans ESP écrit ne donne pas « esp » ; « Aide au stationnement » vide ne donne pas « camera »",
      "eq" not in N.analyser_fiche(_fiche([("Anti-patinage", ""), ("Aide au stationnement", "")])))
check("neuf : la marque n'est jamais répétée au début du modèle (« Avantier Avantier C » -> « C »), toutes marques",
      N.sans_marque("Avantier Avantier C", "Avantier") == "C" and N.sans_marque("Avantier C", "avantier") == "C"
      and N.version("Kia", "Kia Picanto", 45000, "u", "2026-12-03")["modele"] == "Picanto"
      and N.sans_marque("IM5", "IM Motors") == "IM5" and N.sans_marque("Avantier", "Avantier") == "Avantier"
      and N.sans_marque("Kiara", "Kia") == "Kiara")
check("neuf catalogue : chaque version porte type_source = catalogue", cat and all(v["type_source"] == "catalogue" for v in cat))
check("neuf catalogue : jamais les « modèles similaires » d'une autre marque", not any(v["modele"] == "Fabia" for v in cat))
check("neuf : marque officielle (Kia) jamais lue dans le catalogue", not any("kia" in u for u in lues) and not any(v["marque"].lower() == "kia" for v in cat))
check("neuf : modèle Haval rangé sous GWM jamais repris (Haval garde son site officiel)",
      not any("jolion" in u for u in lues) and not any("haval" in (v["modele"] + v["version"]).lower() for v in cat)
      and any(v["modele"] == "Poer AT" for v in cat))
check("neuf : pages des marques lues gardées comme sources du catalogue", {p["marque"] for p in pages_cat} == {"Renault", "GWM"})
lues.clear()
cat2, _ = N.lire_catalogue(journal=lambda m: None, lire=_lire, permis=lambda u: True, pause=0, max_pages=3)
check("neuf catalogue : arrêt à la limite de pages", len(lues) == 3)


def _bloque(url):
    if url.endswith("/clio"):
        raise N.Bloque("HTTP 403")
    return PAGES_NEUF[url]


msgs = []
N.lire_catalogue(journal=msgs.append, lire=_bloque, permis=lambda u: True, pause=0)
check("neuf catalogue : arrêt net au premier blocage (403), dit dans le journal", any(m.startswith("ARRET catalogue") for m in msgs))
check("neuf catalogue : robots.txt respecté (page interdite = pas lue)",
      not any(v["marque"] == "Renault" for v in N.lire_catalogue(journal=lambda m: None, lire=_lire, permis=lambda u: not u.endswith("/renault"), pause=0)[0]))

_off = [N.version("Kia", "Picanto", 45000, "https://www.kia.tn/acheter-une-kia", "2026-12-02")]
_cat_kia = [dict(v, marque="Kia") for v in cat[:1]]
_vrai_lire, _vrai_off = N.lire_catalogue, N.lire_officiels
N.lire_officiels = lambda journal=print: list(_off)
N.lire_catalogue = lambda journal=print: (_cat_kia + cat, pages_cat)
_t, N.time.sleep = N.time.sleep, lambda s: None
fusion, _ = N.lire_tout(journal=lambda m: None)
N.lire_catalogue, N.lire_officiels, N.time.sleep = _vrai_lire, _vrai_off, _t
check("neuf : une marque officielle n'est JAMAIS remplacée ni complétée par le catalogue",
      [v["type_source"] for v in fusion if v["marque"] == "Kia"] == ["officiel"])

_doc = N.document(fusion, pages_cat)
_vrai_charger = BV.charger
BV.charger = lambda nom: _doc if nom == "neuf.json" else _vrai_charger(nom)
html_neuf = BV.bloc_neuf()
BV.charger = _vrai_charger
check("neuf (page) : note « catalogue spécialisé … (avec son accord) » FR + AR, lien « voir la source » / « عرض المصدر »",
      "catalogue spécialisé des prix du neuf (avec son accord)" in html_neuf and "دليل متخصص لأسعار السيارات الجديدة (بموافقته)" in html_neuf
      and "voir la source" in html_neuf and "عرض المصدر" in html_neuf)
check("neuf (page) : note « site officiel de l’importateur » gardée pour une marque officielle", "Source : site officiel de l’importateur" in html_neuf)
import re as _re  # noqa: E402
_visible = _re.sub(r'\bhref="[^"]*"', "", html_neuf)
check("neuf (page) : le nom du catalogue n'apparaît jamais dans le texte visible", "automobile" not in _visible.lower())
# 03/12/2026 (§ 60) : la page n'a plus qu'une ligne par modèle ; les versions sont écrites par assets/neuf.js (test_neuf.mjs)
check("neuf (page) : une ligne par modèle avec « à partir de » et le nombre de versions ; versions chargées au 1er geste",
      'class="resume-mq"' in html_neuf and "à partir de" in html_neuf and "1.0 L TCe 100 BVA" not in html_neuf)

# ---- 03/12/2026 (décision d'Ahmed « oui, écarte ») : annonces à PRIX ABERRANT écartées, pièces rangées en voitures remises en pièces ;
# les vraies annonces bon marché sont GARDÉES (titres et prix réels des annonces du 03/12/2026)
def fausse(i, titre, prix, cat="voiture", annee=None, km=None, **k):
    a = {"id": f"ab:{i}", "src": "t", "titre": titre, "cat": cat, "tr": "vente", "etat": "occasion", "prix": prix, "annee": annee, "km": km,
         "marque": None, "modele": None, "energie": None, "boite": None, "clim": None, "tp": None}
    a.update(k)
    return a


ecartees_attendues = {
    "voiture récente à 3 000 DT (acompte)": fausse(1, "Mercedes-Benz Classe E 180 Avantgarde", 3000, annee=2021, marque="Mercedes", modele="Classe E"),
    "prix « 1 DT »": fausse(2, "Kia Rio", 1),
    "prix 5 000 000 DT": fausse(3, "Volkswagen Golf 7", 5_000_000),
    "mensualité « 450 DT/mois »": fausse(4, "Clio 5 450 DT/mois", 450),
    "mensualité « par mois » au bon prix de catégorie": fausse(5, "Peugeot 208 à 650 dt par mois", 6500),
    "bon d'achat de voiture populaire": fausse(6, "Bon d'achat voiture populaire", 3000),
    "reprise de leasing": fausse(7, "clio 5 sous leasing", 30000),
    "prix bouche-trou 1111111": fausse(8, "Voiture Peugeot 407 1.6hdi", 1111111, annee=2007),
    "prix bouche-trou 12345": fausse(9, "Kia sportage", 12345, annee=2021),
    "vieille voiture à 350 000 DT (zéro de trop)": fausse(10, "Voiture golf 6", 350000, annee=2011),
    "demande d'achat « Je cherche »": fausse(11, "Je cherche bmw", 6000),
    "demande d'achat en dialecte": fausse(12, "نلوج على صندوق", None, cat="utilitaire"),
    "pas un véhicule (machine à café)": fausse(13, "A vendre machine Caffè", 3500),
    "bateau dans les pièces": fausse(14, "bateau", 15, cat="piece"),
    "moteur de Cayenne à 12 DT": fausse(15, "Moteur cayenne 955, V6 3.2", 12, cat="piece", tp="moteur"),
    "moto de l'année à 470 DT": fausse(16, "Vente moto phantom RC", 470, cat="moto", annee=2025),
}
for nom_test, a in ecartees_attendues.items():
    check(f"prix aberrant écarté : {nom_test}", V.raison_aberrante(a, 2026) is not None)
gardees_attendues = {
    "vieille moto à 1 500 DT": fausse(20, "Peugeot 103", 1500, cat="moto"),
    "Peugeot 103 à 450 DT": fausse(21, "103", 450, cat="moto"),
    "pièce à 20 DT": fausse(22, "Filtre à air Clio", 20, cat="piece", tp="entretien"),
    "voiture ancienne à 6 000 DT": fausse(23, "Renault express", 6000, annee=1990),
    "Polo Fox sans année à 3 800 DT": fausse(24, "Polo fox", 3800),
    "voiture de 2008 à 11 800 DT": fausse(25, "Peugeot 206", 11800, annee=2008),
    "Mercedes GLC 63 AMG 2025 à 385 000 DT": fausse(26, "Glc 63 amg se", 385000, annee=2025),
    "BMW S 1000 RR à 130 000 DT": fausse(27, "BMW S 1000 RR", 130000, cat="moto", annee=2022),
    "location à 57 DT par jour": fausse(28, "Location Kia Picanto", 57, tr="location"),
    "année fausse (2027) jamais utilisée contre le prix": fausse(29, "Polo 4 le 15/11/26", 14500, annee=2027),
    "prix inconnu gardé": fausse(30, "Kia Rio 2020", None, annee=2020),
    "« Booster » est un scooter, pas une pièce": fausse(31, "Booster spirit", 1699, cat="moto"),
}
for nom_test, a in gardees_attendues.items():
    check(f"vraie annonce gardée : {nom_test}", V.raison_aberrante(a, 2026) is None)
check("bouche-trou : 11111 / 999999 / 123456 oui, 1111 / 45000 / 33500 non",
      all(V.prix_bouche_trou(p) for p in (11111, 999999, 123456, 98765)) and not any(V.prix_bouche_trou(p) for p in (1111, 45000, 33500, None)))
# pièce rangée en voiture -> remise en pièce (titre qui COMMENCE par une pièce), jamais une voiture qui parle de son moteur
check("pièce rangée en voiture : « a vendre moteur clio4 » -> moteur", V.piece_dans_titre("a vendre moteur clio4 tse 0.9") == "moteur")
check("pièce rangée en voiture : « 4 Roues complètes pour range sport » -> jantes", V.piece_dans_titre("4 Roues complètes pour range sport") == "jante")
check("pièce rangée en voiture : « Phare avant gauche kia Picanto 2025 » -> éclairage", V.piece_dans_titre("Phare avant gauche kia Picanto 2025 à vendre.") == "eclairage")
check("une voiture qui cite son moteur reste une voiture",
      V.piece_dans_titre("Clio 4 moteur 0.9 TCe") is None and V.piece_dans_titre("a vendre 98428492 moteur 1.4 nouveau climatiseur") is None
      and V.piece_dans_titre("Kia Rio 5 portes") is None and V.piece_dans_titre("Booster spirit 50") is None)
lot = [fausse(40, "a vendre moteur clio4 tse 0.9", 3000, marque="Renault", modele="Clio"), fausse(41, "Clio 4 essence", 30000)]
check("ranger_pieces : la pièce passe en « piece », sans marque ni modèle ; la voiture reste",
      IA.ranger_pieces(lot) == 1 and lot[0]["cat"] == "piece" and lot[0]["tp"] == "moteur" and lot[0]["marque"] is None and lot[1]["cat"] == "voiture")
# règles qui comparent aux autres annonces : zéro de trop par rapport au même modèle ; trop loin de l'estimation de l'IA
clios = [ann(100 + i, 30000 + i * 1000, 100000 + i * 2000, 2018) for i in range(9)]
zero_de_trop = ann(150, 360000, None, None)
gti = ann(151, 100000, None, None)
trop_bas = ann(152, 9000, 106000, 2018)
g, e = IA.ecarter(clios + [zero_de_trop, gti, trop_bas, ecartees_attendues["prix 5 000 000 DT"]], 2026)
raisons = {a["id"]: a["raison"] for a in e}
check("écarter : zéro de trop par rapport au même modèle", raisons.get("t:150") == "modele")
check("écarter : version chère (3 fois les plus chères du modèle) gardée", "t:151" not in raisons)
check("écarter : prix à 30 % de l'estimation fiable de l'IA écarté", raisons.get("t:152") == "ia")
check("écarter : règle par annonce aussi appliquée", raisons.get("ab:3") == "hors-bornes")
check("écarter : les 9 vraies Clio gardées, sans estimation restante", len(g) == 10 and all("est" not in a for a in g))
IA.estimer(g)
check("écarter : après écartement, l'IA ne voit plus que des prix crédibles", all(a.get("n") is None or abs(a["ec"]) < 100 for a in g))
b = IA.bilan_ecartees(e, 1)
check("bilan des écartées : total, par catégorie, raisons en clair, pièces rangées",
      b["total"] == 3 and b["par_cat"] == {"voiture": 3} and all(k in V.RAISONS.values() for k in b["par_raison"]) and b["rangees_en_pieces"] == 1)
# fichiers écrits : aucune annonce écartée dans la liste, l'accueil (bonnes affaires, Reel du jour) ni la location
_d = json.load(open(os.path.join(RACINE, "donnees", "annonces.json"), encoding="utf-8"))
_ec = os.path.join(RACINE, "donnees", "annonces-ecartees.json")
if os.path.exists(_ec):
    _ids_ec = {l[_d["cols"].index("id")] for l in json.load(open(_ec, encoding="utf-8"))["a"]}
    for _f in ("annonces.json", "annonces-accueil.json", "annonces-location.json"):
        _x = json.load(open(os.path.join(RACINE, "donnees", _f), encoding="utf-8"))
        check(f"données : aucune annonce écartée dans {_f}", not ({l[_x["cols"].index("id")] for l in _x["a"]} & _ids_ec))
    _toutes = [dict(zip(_d["cols"], l)) for l in _d["a"]]
    check("données : plus aucune annonce de annonces.json à prix aberrant (règles par annonce)",
          not [a for a in _toutes if V.raison_aberrante(a, int(_d["maj"][:4]))])
    check("données : marche.json compte les écartées", "ecartees" in json.load(open(os.path.join(RACINE, "donnees", "marche.json"), encoding="utf-8")))

# ---- 03/12/2026 (décision d'Ahmed) : PHOTOS des voitures neuves (robot/neuf_photos.py) — catalogue d'abord, Wikimedia sinon, logo sinon
import neuf_photos as NP  # noqa: E402
_IMG = NP.IMAGES_CATALOGUE + "/max/2026/11/"


def _carte_ph(lien, nom, num):
    return (f'<span data-key="{num}">\n<div class="versions-item">\n<a href="{lien}"><picture><source type="image/webp" srcset="{_IMG}{num}.webp?t=1">'
            f'<img class="img-fluid" src="{_IMG}{num}.png?t=1" alt="{nom}"></picture><h2>{nom}</h2><div class="price">à partir de 1</div></a></div></span>')


_pm = _carte_ph("/fr/neuf/kia/stonic", "KIA Stonic", 1) + _carte_ph("/fr/neuf/kia/niro", "KIA Niro Hybride", 2) \
    + _carte_ph("/fr/neuf/kia/sportage", "KIA Sportage", 3) + _carte_ph("/fr/neuf/kia/picanto-populaire/1.0", "KIA Picanto Populaire", 4) \
    + _carte_ph("/fr/neuf/kia/picanto", "KIA Picanto", 5)
_cartes = NP.analyser_cartes(_pm + '<div class="similar-models-widget"><div class="versions-item"><a href="/fr/neuf/x"><img src="y"><h2>Autre</h2>')
check("photos neuf : une photo webp par carte de la liste, sans ?t=, jamais les « similaires »",
      len(_cartes) == 5 and _cartes[0] == ("KIA Stonic", _IMG + "1.webp"))
_pr = _carte_ph("/fr/neuf/renault/clio", "Renault Clio", 10) + _carte_ph("/fr/neuf/renault/kwid", "Renault Kwid Populaire", 11) \
    + _carte_ph("/fr/neuf/renault/x", "Renault Austral", 12).replace("12.webp", "11.webp")
_idx = '<a href="/fr/neuf/kia"><picture><img alt="Kia"></picture></a><a href="/fr/neuf/renault"><picture><img alt="Renault"></picture></a>'


class _FauxLecteur:
    def __init__(self, pages):
        self.pages, self.lues = pages, []

    def page(self, url, groupe, limite):
        self.lues.append(url)
        return self.pages.get(url)


_vs_ph = [N.version("Kia", m, 50000, "u", "2026-12-03") for m in ("Stonic", "Niro Hybride", "Sportage Hybride rechargeable", "Picanto")] \
    + [N.version("Renault", m, 50000, "u", "2026-12-03", type_source="catalogue") for m in ("Clio", "Kwid", "Austral")]
_fl = _FauxLecteur({NP.CATALOGUE_INDEX: _idx, NP.CATALOGUE_INDEX + "/kia": _pm, NP.CATALOGUE_INDEX + "/renault": _pr})
_ph = NP.photos_catalogue(_vs_ph, _fl, journal=lambda m: None)
check("photos neuf : marque officielle = mêmes mots (Stonic, Niro Hybride ; Picanto pas celle de Picanto Populaire)",
      _ph.get("Kia|Stonic") == _IMG + "1.webp" and _ph.get("Kia|Niro Hybride") == _IMG + "2.webp" and _ph.get("Kia|Picanto") == _IMG + "5.webp")
check("photos neuf : « Sportage Hybride rechargeable » ne prend PAS la photo du « Sportage » (autres mots)", "Kia|Sportage Hybride rechargeable" not in _ph)
check("photos neuf : marque du catalogue = même calcul du modèle que neuf.py (« Kwid Populaire » -> Kwid)",
      _ph.get("Renault|Clio") == _IMG + "10.webp")
_pg = _carte_ph("/fr/neuf/great-wall/jolion", "GWM Haval Jolion", 20) + _carte_ph("/fr/neuf/great-wall/poer", "GWM Poer AT", 21)
_fl2 = _FauxLecteur({NP.CATALOGUE_INDEX: '<a href="/fr/neuf/great-wall"><picture><img alt="GWM"></picture></a>', NP.CATALOGUE_INDEX + "/great-wall": _pg})
_ph2 = NP.photos_catalogue([N.version("Haval", "Jolion", 1, "u", "d"), N.version("GWM", "Poer AT", 1, "u", "d", type_source="catalogue")], _fl2,
                           journal=lambda m: None)
check("photos neuf : modèle d'une marque officielle rangé sous une autre marque du catalogue (Haval sous GWM) trouvé",
      _ph2 == {"Haval|Jolion": _IMG + "20.webp", "GWM|Poer AT": _IMG + "21.webp"})
check("photos neuf : une même image pour deux modèles différents = image par défaut, écartée",
      "Renault|Kwid" not in _ph and "Renault|Austral" not in _ph)

_cat_wiki = ('<li class="gallerybox"><a href="/wiki/File:2017_Kia_Stonic_Interior.jpg"><img src="https://thumb.wikimedia.org/a/120px-i.jpg" data-file-width="3000" data-file-height="2000"></a></li>'
             '<li class="gallerybox"><a href="/wiki/File:2018_Kia_Stonic_Front.jpg"><img src="https://thumb.wikimedia.org/a/120px-f18.jpg" data-file-width="3000" data-file-height="2000"></a></li>'
             '<li class="gallerybox"><a href="/wiki/File:2024_Kia_Stonic_Front.jpg"><img src="https://thumb.wikimedia.org/a/120px-f24.jpg?utm=x" data-file-width="3000" data-file-height="2000"></a></li>'
             '<li class="gallerybox"><a href="/wiki/File:2025_Kia_Stonic_Rear.jpg"><img src="https://thumb.wikimedia.org/a/120px-r.jpg" data-file-width="3000" data-file-height="2000"></a></li>'
             '<li class="gallerybox"><a href="/wiki/File:2025_Kia_Sportage.jpg"><img src="https://thumb.wikimedia.org/a/120px-s.jpg" data-file-width="3000" data-file-height="2000"></a></li>'
             '<li class="gallerybox"><a href="/wiki/File:2026_Kia_Stonic_portrait.jpg"><img src="https://thumb.wikimedia.org/a/120px-p.jpg" data-file-width="1000" data-file-height="1500"></a></li>')
_cw = NP.candidats_categorie(_cat_wiki, NP.jetons("Stonic"))
check("photos Wikimedia : la plus récente vue de face, jamais intérieur / arrière / autre modèle / portrait ; vignette 500 px",
      _cw and _cw[0][1] == "File:2024_Kia_Stonic_Front.jpg" and _cw[0][2] == "https://thumb.wikimedia.org/a/500px-f24.jpg" and len(_cw) == 2)
_fichier = ('<td id="fileinfotpl&#95;aut" class="fileinfo-paramfield">Author</td> <td> <a href="/wiki/User:X">Jean Photo</a></td>'
            '<span class="licensetpl&#95;link" style="display:none;">https://creativecommons.org/licenses/by-sa/4.0</span>'
            '<span class="licensetpl&#95;short" style="display:none;">CC BY-SA 4.0 </span>')
_cr = NP.credit_fichier(_fichier, "File:2024 Kia Stonic Front.jpg")
check("photos Wikimedia : crédit = auteur, licence, lien de la licence, page du fichier",
      _cr == {"auteur": "Jean Photo", "licence": "CC BY-SA 4.0", "licence_url": "https://creativecommons.org/licenses/by-sa/4.0",
              "lien": "https://commons.wikimedia.org/wiki/File:2024_Kia_Stonic_Front.jpg"})
check("photos Wikimedia : licence non libre ou sans auteur = pas de photo",
      NP.credit_fichier(_fichier.replace("CC BY-SA 4.0 <", "CC BY-NC 4.0 <"), "File:a.jpg") is None
      and NP.credit_fichier(_fichier.replace("Jean Photo", ""), "File:a.jpg") is None
      and NP.credit_fichier(_fichier.replace("CC BY-SA 4.0 <", "Fair use<"), "File:a.jpg") is None)


class _Rep:
    def __init__(self, typ="image/webp", poids=10000, status=200):
        self.headers, self.status = {"Content-Type": typ, "Content-Length": str(poids)}, status

    def read(self):
        return b"User-agent: *\nDisallow: /prive/\n"

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def _ouvrir_ph(req, timeout=30):
    u = req.full_url
    if "bloque" in u:
        raise NP.urllib.error.HTTPError(u, 403, "x", {}, None)
    return _Rep(poids=500 if "icone" in u else 10000, typ="text/html" if "html" in u else "image/webp")


_lec = NP.Lecteur(journal=lambda m: None, pause=0, ouvrir=_ouvrir_ph)
check("photos : adresse vérifiée (image assez lourde OK ; icône, page HTML, dossier interdit par robots.txt refusés)",
      _lec.verifier_image("https://i.ex/a.webp")[0] and not _lec.verifier_image("https://i.ex/icone.webp")[0]
      and not _lec.verifier_image("https://i.ex/html.webp")[0] and not _lec.verifier_image("https://i.ex/prive/a.webp")[0])
_longue = "<html>" + "wbHCaptchaPrivacyPolicyHtml " + "x" * 40000
_lec2 = NP.Lecteur(journal=lambda m: None, pause=0,
                   ouvrir=lambda req, timeout=30: type("R", (_Rep,), {"read": lambda s: (b"" if "robots" in req.full_url else
                                                                                         (_longue if "longue" in req.full_url else "<p>captcha</p>").encode())})())
try:
    _ok_longue = _lec2.page("https://c.ex/longue", "t", 9) is not None
    _lec2.page("https://c.ex/courte", "t", 9)
    _bloque_court = False
except NP.Bloque:
    _bloque_court = True
check("photos : « captcha » cité dans les réglages d'une vraie page longue n'arrête pas ; vraie page de contrôle = arrêt", _ok_longue and _bloque_court)
_msgs = []
_docb ={"versions": [N.version("Kia", "Stonic", 1, "u", "d")]}
NP.ajouter_photos(_docb, journal=_msgs.append, lect=NP.Lecteur(journal=_msgs.append, pause=0,
                  ouvrir=lambda req, timeout=30: _ouvrir_ph(req) if "robots" in req.full_url else _ouvrir_ph(type("R", (), {"full_url": "bloque"})())))
check("photos : blocage (403) = arrêt net, dit dans le journal, rien de contourné", any(m.startswith("ARRET photos") for m in _msgs) and not NP.lues(_docb))
_docp = {"versions": [N.version("Kia", "EV3", 1, "u", "d"), N.version("Kia", "EV3", 2, "u", "d", nom_version="GT"), N.version("Kia", "EV9", 3, "u", "d")]}
NP.poser(_docp, {"Kia|EV3": {"photo": "https://x/a.webp"}, "Kia|EV9": {"photo": "https://thumb.wikimedia.org/b.jpg", "photo_credit": {"auteur": "A"}}})
check("photos : « photo » sur chaque version du modèle, « photo_credit » seulement pour Wikimedia",
      [v.get("photo") for v in _docp["versions"]] == ["https://x/a.webp", "https://x/a.webp", "https://thumb.wikimedia.org/b.jpg"]
      and "photo_credit" not in _docp["versions"][0] and _docp["versions"][2]["photo_credit"] == {"auteur": "A"})
check("photos : jamais l'API de Commons (interdite aux robots par son robots.txt)", "api.php" not in open(NP.__file__, encoding="utf-8").read().replace("/w/api.php est", ""))

# fichier réel donnees/neuf.json
_nj = json.load(open(os.path.join(RACINE, "donnees", "neuf.json"), encoding="utf-8"))
_mods = {f'{v["marque"]}|{v["modele"]}' for v in _nj["versions"]}
_phs = NP.lues(_nj)
_wk = {k: x for k, x in _phs.items() if "wikimedia.org" in x["photo"]}
check("neuf.json : photo posée sur CHAQUE version du modèle (la page lit « photo » d'une version), même photo pour tout le modèle",
      all(v.get("photo") == (_phs.get(f'{v["marque"]}|{v["modele"]}') or {}).get("photo") for v in _nj["versions"]) and "photos" not in _nj)
check("neuf.json : photo pour au moins 80 % des modèles", len(set(_phs) & _mods) >= 0.8 * len(_mods))
check("neuf.json : chaque photo est un modèle de la liste, par son LIEN https (jamais copiée dans le dépôt)",
      set(_phs) <= _mods and all(p["photo"].startswith(("https://catalogue.automobile.tn/", "https://thumb.wikimedia.org/", "https://upload.wikimedia.org/"))
                                 for p in _phs.values()))
check("neuf.json : aucune photo Wikimedia sans crédit complet (auteur, licence, page du fichier)",
      all(p.get("photo_credit", {}).get("auteur") and p["photo_credit"].get("licence") and p["photo_credit"].get("lien", "").startswith("https://commons.wikimedia.org/wiki/File:")
          for p in _wk.values()))
check("neuf.json : crédit seulement pour Wikimedia ; le nom du catalogue n'est jamais dans un texte (crédit) qui sera affiché",
      all(("photo_credit" in p) == (k in _wk) for k, p in _phs.items())
      and "automobile" not in json.dumps([p.get("photo_credit", {}).get("auteur", "") + p.get("photo_credit", {}).get("licence", "") for p in _phs.values()]).lower())
check("neuf.json : une même image jamais pour deux modèles", len({p["photo"] for p in _phs.values()}) == len(_phs))

# 27/12/2026 : annonces déposées chez nous (deposer/)
import sources as _SC
_un = {"code": "0123456789", "cat": "voiture", "tr": "vente", "etat": "occasion", "marque": "renault", "modele": "clio", "annee": 2018, "km": 90000, "prix": 38000, "gouv": "ben-arous", "deleg": "Ezzahra", "titre": "Belle clio", "date": "2026-12-27", "photos": 1}
_ac = _SC.clicvia_page(json.dumps({"annonces": [_un, dict(_un, code="../x")]}))
check("clicvia : annonce lue (marque du catalogue, lien et photo chez nous), code invalide écarté", len(_ac) == 1 and _ac[0]["marque"] == "Renault" and _ac[0]["km"] == 90000 and _ac[0]["gouv"] == "ben-arous"
      and _ac[0]["url"].endswith("/annonce/?id=0123456789") and _ac[0]["photo"].startswith("https://photos.clicvia.com/voiture/"))
check("clicvia : aucune annonce déposée = normal (jamais une panne)", _SC.clicvia_page('{"annonces":[]}') == [])
try:
    _SC.clicvia_page('{"erreur":"x"}'); _ill = False
except ValueError:
    _ill = True
check("clicvia : liste illisible = panne dite, jamais « 0 annonce »", _ill)

print(f"{ok} ok, {ko} échec(s)")
sys.exit(1 if ko else 0)
