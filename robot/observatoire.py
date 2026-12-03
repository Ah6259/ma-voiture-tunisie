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

MIN_ANNONCES_MODELE = 10          # un modèle entre dans les courbes avec au moins 10 annonces de vente avec prix et année
MIN_PAR_ANNEE = 3                 # une année-modèle compte dans l'indice avec au moins 3 annonces
MIN_GOUV = 3                      # prix par gouvernorat : au moins 3 annonces semblables
CATS = ("voiture", "utilitaire", "moto")


def semaine(jour):
    a, s, _ = dt.date.fromisoformat(jour).isocalendar()
    return f"{a}-S{s:02d}"


def _ventes(annonces):
    return [a for a in annonces if a.get("tr") == "vente" and a.get("cat") in CATS and a.get("marque") and a.get("modele")
            and a.get("etat") == "occasion"]


def nom(a):
    return f"{a['marque']} {a['modele']}"


def releve(annonces):
    """Relevé de la semaine : {modèle: {année: [médiane, nombre]}}."""
    par = {}
    for a in _ventes(annonces):
        if a.get("prix") and a.get("annee"):
            par.setdefault(nom(a), {}).setdefault(str(a["annee"]), []).append(a["prix"])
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
    """Ajoute (ou remplace) le relevé de la semaine du jour dans l'historique {"debut", "semaines": {semaine: relevé}}."""
    historique.setdefault("debut", jour)
    historique.setdefault("semaines", {})[semaine(jour)] = releve(annonces)
    historique["maj"] = jour
    return historique


def synthese(annonces, historique, jour):
    """Ce que montrent les pages : classement par nombre d'annonces, hausses (si l'historique le permet), prix par gouvernorat."""
    ventes = _ventes(annonces)
    compte = {}
    for a in ventes:
        compte[nom(a)] = compte.get(nom(a), 0) + 1
    top = sorted(compte.items(), key=lambda x: -x[1])[:15]
    semaines = sorted(historique.get("semaines", {}))
    hausses, rapides = [], []
    for m in {m for s in semaines for m in historique["semaines"][s]}:
        serie = [(s, historique["semaines"][s][m]) for s in semaines if m in historique["semaines"][s]]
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
    hausses.sort(key=lambda h: -max(h["var"].values()))
    rapides.sort(key=lambda h: -h["pente"])
    # prix par gouvernorat : modèle + année les plus fréquents, kilométrage proche (même écart que l'IA du prix, règle d'Ahmed du 02/12 nuit)
    from prix_ia import ECART_KM
    groupes = {}
    for a in ventes:
        if a.get("prix") and a.get("annee") and a.get("km") is not None:
            groupes.setdefault((nom(a), a["annee"]), []).append(a)
    par_gouv = []
    for (m, an), g in sorted(groupes.items(), key=lambda x: -len(x[1]))[:40]:
        kmed = ST.median([a["km"] for a in g])
        proches = [a for a in g if abs(a["km"] - kmed) <= ECART_KM]
        pg = {}
        for a in proches:
            pg.setdefault(a["gouv"], []).append(a["prix"])
        lignes = {gv: [int(round(ST.median(p) / 100) * 100), len(p)] for gv, p in pg.items() if len(p) >= MIN_GOUV}
        if len(lignes) >= 2:
            par_gouv.append({"modele": m, "annee": an, "km": int(round(kmed / 1000) * 1000), "gouv": lignes})
        if len(par_gouv) >= 8:
            break
    nb_semaines = len(semaines)
    return {"maj": jour, "debut": historique.get("debut", jour), "semaines": nb_semaines, "top": top,
            "hausses": hausses[:10], "rapides": rapides[:10], "par_gouv": par_gouv,
            "total_ventes": len(ventes)}
