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

import vehicules as V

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


# ---------------------------------------------------------------- annonces à prix ABERRANT écartées (03/12/2026, décision d'Ahmed)
FOIS_MODELE = 3.5        # plus de 3,5 fois le 9e décile des AUTRES annonces du même modèle (au moins MIN_MODELE annonces) = un zéro de
MIN_MODELE = 5           # trop (mesure du 03/12/2026 : les fautes sont à 4,4 à 13,7 fois ; Polo GTI 139 500 DT = 3,2 fois -> gardée)
RATIO_IA = (0.35, 3.0)   # IA fiable (au moins MIN_COMPARABLES semblables) : prix < 35 % ou > 3 fois le prix estimé = écarté
# (mesure du 03/12/2026 : les 124 annonces estimées sont toutes entre 0,74 et 1,43 fois l'estimation ; la marge laisse les vraies affaires)


def ranger_pieces(annonces):
    """Annonce mise en voiture / utilitaire / moto dont le titre COMMENCE par une pièce -> rangée en pièce (faits du véhicule effacés,
    comme vehicules.faits pour une pièce). Renvoie le nombre d'annonces rangées."""
    n = 0
    for a in annonces:
        if a.get("cat") in ("voiture", "utilitaire", "moto"):
            tp = V.piece_dans_titre(a.get("titre"))
            if tp:
                a.update(cat="piece", tp=tp, tr="vente", etat="occasion", marque=None, modele=None, annee=None, km=None, energie=None,
                         boite=None, cv=None, clim=None, pl=None, po=None, ca=None, co=None, cc=None, fl=0, eq=0)
                n += 1
    return n


def ecarter(annonces, an):
    """Sépare les annonces gardées et les annonces à prix aberrant (chaque écartée reçoit « raison », clé de vehicules.RAISONS).
    1) règles de l'annonce seule (vehicules.raison_aberrante) ; 2) plus de 5 fois le prix médian du même modèle ; 3) trop loin de
    l'estimation de l'IA quand elle est fiable. Renvoie (gardées, écartées). Les gardées n'ont plus d'estimation : appeler estimer()."""
    gardees, ecartees = [], []
    for a in annonces:
        a.pop("raison", None)
        r = V.raison_aberrante(a, an)
        if r:
            a["raison"] = r
            ecartees.append(a)
        else:
            gardees.append(a)
    groupes = {}
    for a in gardees:
        if a.get("tr") == "vente" and a.get("prix") and a.get("marque") and a.get("modele") and a.get("cat") != "piece":
            groupes.setdefault((a["cat"], a["marque"], a["modele"]), []).append(a)
    for g in groupes.values():
        if len(g) < MIN_MODELE:
            continue
        for a in g:
            autres = sorted(b["prix"] for b in g if b is not a)
            if a["prix"] > FOIS_MODELE * autres[int(0.9 * (len(autres) - 1))]:
                a["raison"] = "modele"
    estimer([a for a in gardees if not a.get("raison")])
    for a in gardees:
        if not a.get("raison") and a.get("est") and a.get("nc", 0) >= MIN_COMPARABLES                 and not RATIO_IA[0] <= a["prix"] / a["est"] <= RATIO_IA[1]:
            a["raison"] = "ia"
    ecartees += [a for a in gardees if a.get("raison")]
    gardees = [a for a in gardees if not a.get("raison")]
    for a in gardees:
        for k in ("est", "n", "nc", "ec"):
            a.pop(k, None)
    return gardees, ecartees


def bilan_ecartees(ecartees, rangees=0):
    """Compte des annonces écartées (pour marche.json et le contrôle)."""
    par_cat, par_raison = {}, {}
    for a in ecartees:
        par_cat[a.get("cat")] = par_cat.get(a.get("cat"), 0) + 1
        par_raison[a["raison"]] = par_raison.get(a["raison"], 0) + 1
    return {"total": len(ecartees), "par_cat": dict(sorted(par_cat.items())),
            "par_raison": {V.RAISONS[k]: v for k, v in sorted(par_raison.items(), key=lambda x: -x[1])},
            "rangees_en_pieces": rangees}
