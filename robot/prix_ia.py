# -*- coding: utf-8 -*-
"""IA du prix (VO.3, 02/12/2026) : prix habituel d'un véhicule d'après les annonces SEMBLABLES, et étiquette en 5 niveaux.

Règles d'Ahmed (02/12/2026) pour dire que deux annonces sont « semblables » (comparables) :
  - même catégorie, même marque ET même modèle, même état (neuf / occasion), vente seulement ;
  - mêmes caractéristiques : énergie, boîte et climatisation — quand les DEUX annonces les disent, elles doivent être égales
    (une voiture avec climatiseur n'est jamais comparée à une voiture « sans clim ») ;
  - kilométrage : comparables si l'ÉCART entre les deux est de 0 à 29 999 km (décision d'Ahmed du 02/12/2026, nuit ; avant : 9 999) (pas des tranches) — les deux kilométrages doivent être connus ;
  - année : au plus deux ans d'écart (décision d'Ahmed du 02/12/2026, nuit ; avant : un an) ; au moins 3 semblables (avant : 5).
Prix habituel = médiane des prix des annonces semblables (l'annonce elle-même jamais comptée), après retrait des prix aberrants
(hors de la moitié au double de la première médiane). Pas d'étiquette sous MIN_COMPARABLES annonces semblables (règle § 18 : jamais un
avis sans assez de faits). Niveaux (écart du prix demandé au prix habituel) :
  1 Excellente affaire (≤ -15 %), 2 Bonne affaire (≤ -5 %), 3 Prix correct (moins de 5 % d'écart), 4 Un peu cher (< +15 %), 5 Trop cher.
Mesure interne (règle § 23, jamais affichée comme une promesse) : erreur médiane |prix - prix habituel| / prix sur toutes les annonces
estimées (chaque annonce est estimée SANS elle-même : c'est une vraie mesure, pas un score sur des données vues).
"""
import bisect
import statistics as ST

MIN_COMPARABLES = 3
ECART_KM = 29999
ECART_ANNEE = 2
SEUILS = [(-15, 1), (-5, 2), (5, 3), (15, 4)]      # écart en % -> niveau ; au-delà de +15 % : 5
NOMS = {1: "Excellente affaire", 2: "Bonne affaire", 3: "Prix correct", 4: "Un peu cher", 5: "Trop cher"}
NOMS_AR = {1: "صفقة ممتازة", 2: "صفقة جيدة", 3: "سعر معقول", 4: "غالٍ قليلاً", 5: "غالٍ جداً"}
CATS_IA = ("voiture", "utilitaire", "moto", "camion", "bus", "camping", "agricole", "chantier", "chariot")


def niveau(ecart_pct):
    for s, n in SEUILS:
        if (ecart_pct <= s) if n <= 2 else (ecart_pct < s):
            return n
    return 5


def _meme(a, b, cle):
    return a.get(cle) is None or b.get(cle) is None or a[cle] == b[cle]


def semblables(a, b):
    """Les règles d'Ahmed, une par une (fonction pure, testée)."""
    if a is b or a["id"] == b["id"]:
        return False
    if (a["cat"], a["marque"], a["modele"], a["etat"]) != (b["cat"], b["marque"], b["modele"], b["etat"]):
        return False
    if a.get("km") is None or b.get("km") is None or abs(a["km"] - b["km"]) > ECART_KM:
        return False
    if a.get("annee") is None or b.get("annee") is None or abs(a["annee"] - b["annee"]) > ECART_ANNEE:
        return False
    return _meme(a, b, "energie") and _meme(a, b, "boite") and _meme(a, b, "clim")


def utilisable(a):
    return (a.get("tr") == "vente" and a.get("cat") in CATS_IA and a.get("marque") and a.get("modele") and a.get("prix")
            and a.get("annee") is not None and a.get("km") is not None)


def estimer(annonces):
    """Ajoute à chaque annonce utilisable : est (prix habituel), n (niveau 1-5), nc (nombre d'annonces semblables), ec (écart en %).
    Renvoie la mesure interne (dict)."""
    groupes = {}
    for a in annonces:
        for k in ("est", "n", "nc", "ec"):
            a.pop(k, None)
        if utilisable(a):
            groupes.setdefault((a["cat"], a["marque"], a["modele"], a["etat"]), []).append(a)
    erreurs, estimees, total = [], 0, 0
    for g in groupes.values():
        g.sort(key=lambda x: x["km"])
        kms = [x["km"] for x in g]
        for a in g:
            total += 1
            i, j = bisect.bisect_left(kms, a["km"] - ECART_KM), bisect.bisect_right(kms, a["km"] + ECART_KM)
            prix = [b["prix"] for b in g[i:j] if semblables(a, b)]
            if len(prix) < MIN_COMPARABLES:
                continue
            m = ST.median(prix)
            prix = [p for p in prix if m / 2 <= p <= m * 2]
            if len(prix) < MIN_COMPARABLES:
                continue
            est = int(round(ST.median(prix) / 100.0) * 100)
            ec = (a["prix"] - est) / est * 100
            a.update(est=est, nc=len(prix), ec=round(ec), n=niveau(ec))
            estimees += 1
            erreurs.append(abs(a["prix"] - est) / a["prix"] * 100)
    return {"annonces_utilisables": total, "annonces_estimees": estimees,
            "erreur_mediane_pct": round(ST.median(erreurs), 1) if erreurs else None,
            "min_comparables": MIN_COMPARABLES, "ecart_km": ECART_KM, "ecart_annee": ECART_ANNEE,
            "par_niveau": {NOMS[k]: sum(1 for a in annonces if a.get("n") == k) for k in NOMS}}
