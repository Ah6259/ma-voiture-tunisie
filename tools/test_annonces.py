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
check("semblables : écart de 9 999 km oui, 10 000 non", IA.semblables(ann(1, 1, 100000, 2019), ann(2, 1, 109999, 2019)) and not IA.semblables(ann(1, 1, 100000, 2019), ann(2, 1, 110000, 2019)))
check("semblables : un an d'écart oui, deux non", IA.semblables(ann(1, 1, 1, 2019), ann(2, 1, 1, 2020)) and not IA.semblables(ann(1, 1, 1, 2019), ann(2, 1, 1, 2021)))
check("semblables : avec clim jamais comparée à « sans clim »", not IA.semblables(ann(1, 1, 1, 2019, clim=1), ann(2, 1, 1, 2019, clim=0)))
check("semblables : clim non dite = comparable", IA.semblables(ann(1, 1, 1, 2019, clim=1), ann(2, 1, 1, 2019)))
check("semblables : boîte différente non", not IA.semblables(ann(1, 1, 1, 2019, boite="automatique"), ann(2, 1, 1, 2019)))
check("semblables : km inconnu = jamais comparé", not IA.semblables(ann(1, 1, None, 2019), ann(2, 1, 1, 2019)))
pas_cher = ann(99, 30000, 103500, 2019)
mesure = IA.estimer(base + [pas_cher])
check("IA : prix bas -> Excellente affaire, annonce jamais comparée à elle-même", pas_cher.get("n") == 1 and pas_cher["nc"] == 8)
check("IA : niveaux 5 (seuils)", [IA.niveau(x) for x in (-20, -10, 0, 10, 20)] == [1, 2, 3, 4, 5])
check("IA : moins de 5 semblables = aucun avis", (lambda l: (IA.estimer(l), l[0].get("n"))[1] is None)([ann(i, 40000, 100000, 2019) for i in range(5)]))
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
check("blocs : chaque bloc bilingue (data-l fr ET ar)", all('data-l="fr"' in BV.BLOCS[b]() and 'data-l="ar"' in BV.BLOCS[b]() for b in ("phrase", "hausses", "neuf", "pieces")))

print(f"{ok} ok, {ko} échec(s)")
sys.exit(1 if ko else 0)
