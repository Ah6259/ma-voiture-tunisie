# -*- coding: utf-8 -*-
"""Observatoire du marché (VO.6, 02/12/2026) : modèles qui ont le plus d'annonces, prix par gouvernorat, et courbes de prix par modèle.

Courbes de prix : indice à ÉCHANTILLON CONSTANT (méthode du baromètre de l'Immobilier) : chaque semaine, pour chaque modèle, le prix
médian des annonces de CHAQUE année-modèle ; l'indice compare une semaine à la première semaine connue, année par année (une Clio 2015
avec une Clio 2015), pondéré par le nombre d'annonces. Ainsi une semaine avec plus de voitures récentes ne fait pas croire à une hausse.
Plus fortes hausses : variation de l'indice sur 1, 3, 6 et 12 mois (quand l'historique le permet) ; plus RAPIDES hausses : pente de la
courbe (droite des moindres carrés, en % par mois), demande d'Ahmed du 02/12/2026. L'historique commence le 02/12/2026 : rien n'est
inventé pour le passé ; tant qu'il manque 4 semaines, la page le dit.
"""
import datetime as dt
import statistics as ST

try:
    import vehicules as V
except ImportError:  # pragma: no cover
    V = None

MIN_ANNONCES_MODELE = 10          # un modèle entre dans les courbes avec au moins 10 annonces de vente avec prix et année
MIN_PAR_ANNEE = 3                 # une année-modèle compte dans l'indice avec au moins 3 annonces
MIN_GOUV = 3                      # prix par gouvernorat : au moins 3 annonces semblables
MIN_LIGNE = 3                     # 03/12/2026 : une ligne du classement d'une catégorie = au moins 3 annonces (sinon pas montrée)
MIN_LIGNES = 2                    # une catégorie a un classement quand au moins 2 lignes passent le seuil (sinon une phrase claire)
# 03/12/2026 (Ahmed) : chaque catégorie a son classement, ses hausses et ses prix par gouvernorat (clé « par_categorie » de marche.json) ;
# les clés du haut de marche.json restent celles des VOITURES (avant : voitures + utilitaires + motos mêlées).
# Pièces : regroupées par TYPE de pièce (vehicules.type_piece, lu dans le titre) ; prix par gouvernorat = même type, sans km ni année.
CATS = ("voiture", "utilitaire", "moto", "camion", "bus", "camping", "chantier", "agricole", "chariot", "piece")


def semaine(jour):
    a, s, _ = dt.date.fromisoformat(jour).isocalendar()
    return f"{a}-S{s:02d}"


def nom(a):
    if a.get("cat") == "piece":
        return a.get("tp") or (V.type_piece(a.get("titre")) if V else None)
    return f"{a['marque']} {a['modele']}" if a.get("marque") and a.get("modele") else None


def _toutes(annonces, cat):
    return [a for a in annonces if a.get("tr") == "vente" and a.get("cat") == cat and a.get("etat") == "occasion"]


def _ventes(annonces, cat="voiture"):
    return [a for a in _toutes(annonces, cat) if nom(a)]


def releve(annonces, cat="voiture"):
    """Relevé de la semaine : {modèle: {année: [médiane, nombre]}} ; pièces : {type: {"-": [médiane, nombre]}}."""
    par = {}
    for a in _ventes(annonces, cat):
        if a.get("prix") and (a.get("annee") or cat == "piece"):
            par.setdefault(nom(a), {}).setdefault("-" if cat == "piece" else str(a["annee"]), []).append(a["prix"])
    out = {}
    for m, ans in par.items():
        if sum(len(v) for v in ans.values()) < MIN_ANNONCES_MODELE:
            continue
        r = {an: [int(ST.median(v)), len(v)] for an, v in ans.items() if len(v) >= MIN_PAR_ANNEE}
        if r:
            out[m] = r
    return out


def indice(serie):
    """serie = [(semaine, relevé du modèle)] dans l'ordre -> [(semaine, indice base 100)] (échantillon constant année par année)."""
    if not serie:
        return []
    base = serie[0][1]
    out = []
    for s, r in serie:
        num = den = 0.0
        for an, (med, n) in r.items():
            if an in base and base[an][0]:
                w = min(n, base[an][1])
                num += w * med / base[an][0]
                den += w
        if den:
            out.append((s, round(100 * num / den, 1)))
    return out


def pente_mensuelle(points):
    """Pente de la droite des moindres carrés, en % par mois (4,35 semaines), ou None si moins de 4 points."""
    if len(points) < 4:
        return None
    xs = list(range(len(points)))
    ys = [p[1] for p in points]
    mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
    d = sum((x - mx) ** 2 for x in xs)
    if not d or not my:
        return None
    p = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / d
    return round(p * 4.35 / my * 100, 1)


def mettre_a_jour(historique, annonces, jour):
    """Ajoute (ou remplace) le relevé de la semaine du jour. Voitures : {"debut", "semaines": {semaine: relevé}} (comme avant) ;
    autres catégories (03/12/2026) : historique["categories"][cat] = {"debut", "semaines"}. Rien d'ancien n'est effacé."""
    historique.setdefault("debut", jour)
    historique.setdefault("semaines", {})[semaine(jour)] = releve(annonces, "voiture")
    for cat in CATS[1:]:
        h = historique.setdefault("categories", {}).setdefault(cat, {"debut": jour, "semaines": {}})
        r = releve(annonces, cat)
        if r or semaine(jour) in h["semaines"]:
            h["semaines"][semaine(jour)] = r
    historique["maj"] = jour
    return historique


def _hausses(h):
    semaines = sorted(h.get("semaines", {}))
    hausses, rapides = [], []
    for m in {m for s in semaines for m in h["semaines"][s]}:
        serie = [(s, h["semaines"][s][m]) for s in semaines if m in h["semaines"][s]]
        pts = indice(serie)
        if len(pts) < 2:
            continue
        var = {}
        for mois, nb in ((1, 4), (3, 13), (6, 26), (12, 52)):
            if len(pts) > nb:
                var[str(mois)] = round(pts[-1][1] / pts[-1 - nb][1] * 100 - 100, 1)
        if var:
            hausses.append({"modele": m, "var": var})
        p = pente_mensuelle(pts)
        if p is not None:
            rapides.append({"modele": m, "pente": p})
    hausses.sort(key=lambda x: -max(x["var"].values()))
    rapides.sort(key=lambda x: -x["pente"])
    return hausses[:10], rapides[:10], len(semaines)


def _par_gouv(ventes, cat):
    """Prix habituel par gouvernorat. Véhicules : même modèle + même année, km proche (écart de l'IA du prix) ; pièces : même type."""
    from prix_ia import ECART_KM
    groupes = {}
    for a in ventes:
        if not a.get("prix") or not a.get("gouv"):
            continue
        if cat == "piece":
            groupes.setdefault((nom(a), None), []).append(a)
        elif a.get("annee") and a.get("km") is not None:
            groupes.setdefault((nom(a), a["annee"]), []).append(a)
    out = []
    for (m, an), g in sorted(groupes.items(), key=lambda x: -len(x[1]))[:40]:
        kmed = None
        proches = g
        if cat != "piece":
            kmed = ST.median([a["km"] for a in g])
            proches = [a for a in g if abs(a["km"] - kmed) <= ECART_KM]
        pg = {}
        for a in proches:
            pg.setdefault(a["gouv"], []).append(a["prix"])
        lignes = {gv: [int(round(ST.median(p) / (10 if cat == "piece" else 100)) * (10 if cat == "piece" else 100)), len(p)]
                  for gv, p in pg.items() if len(p) >= MIN_GOUV}
        if len(lignes) >= 2:
            x = {"modele": m, "gouv": lignes}
            if cat != "piece":
                x.update(annee=an, km=int(round(kmed / 1000) * 1000))
            out.append(x)
        if len(out) >= 8:
            break
    return out


def _synthese_cat(annonces, h, cat):
    toutes = _toutes(annonces, cat)
    ventes = [a for a in toutes if nom(a)]
    compte = {}
    for a in ventes:
        compte[nom(a)] = compte.get(nom(a), 0) + 1
    top = [x for x in sorted(compte.items(), key=lambda x: -x[1]) if x[1] >= MIN_LIGNE][:15]
    if len(top) < MIN_LIGNES:
        top = []
    hausses, rapides, nb_semaines = _hausses(h)
    return {"total": len(toutes), "classees": len(ventes), "top": top, "hausses": hausses, "rapides": rapides,
            "par_gouv": _par_gouv(ventes, cat), "semaines": nb_semaines, "debut": h.get("debut")}


def synthese(annonces, historique, jour):
    """Ce que montrent les pages : classement par nombre d'annonces, hausses (si l'historique le permet), prix par gouvernorat ;
    en haut : les voitures (comme avant) ; « par_categorie » : chaque catégorie."""
    par = {}
    for cat in CATS:
        h = historique if cat == "voiture" else (historique.get("categories") or {}).get(cat) or {}
        par[cat] = _synthese_cat(annonces, h, cat)
    v = par["voiture"]
    return {"maj": jour, "debut": historique.get("debut", jour), "semaines": v["semaines"], "top": v["top"],
            "hausses": v["hausses"], "rapides": v["rapides"], "par_gouv": v["par_gouv"],
            "total_ventes": v["classees"], "par_categorie": par}
