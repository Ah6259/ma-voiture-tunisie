# -*- coding: utf-8 -*-
"""Sources d'annonces de véhicules (VO.2, 02/12/2026) — décision d'Ahmed du 02/12 (étude VO.1 :
`ma voiture Tunisie/sources annonces voitures 2026-12-02.md`, dossier privé) : Tayara, Tunisie Annonce, Affare.

Lecture polie, comme l'Immobilier : User-Agent honnête, 2 s entre deux pages, robots.txt respecté (lu au début), arrêt de la source au
premier blocage (Cloudflare, captcha, 403, 429) SANS contournement. Seules les pages de LISTE sont lues (une page = 25 à 40 annonces) :
on garde les FAITS (vehicules.faits ; 03/12/2026 : Tayara dit si l'annonceur est une boutique, metadata.publisher.isShop
-> vendeur professionnel ; Affare et Tunisie Annonce ne donnent dans leurs listes ni places, ni portes, ni couleur, ni type de vendeur), le titre, le prix, le lieu, la date, le lien et la 1re photo (son LIEN chez la source). Ni le texte,
ni le téléphone, ni le nom du vendeur ne sont gardés.

Chaque source a une fonction PURE `<source>_page(html, jour)` -> liste d'annonces (testée hors ligne par tools/test_annonces.py) et une
fonction `<source>_tout(lire, jour)` qui parcourt les pages avec `lire(url) -> texte` (fourni par collecter.py).
"""
import html as H
import json
import re

import vehicules as V

UA = "ClicviaVoitureBot/1.0 (+https://voiture.clicvia.com/a-propos/)"
MAX_AGE_JOURS = 60                       # annonces publiées depuis 60 jours au plus


class Bloque(Exception):
    """La source refuse (Cloudflare, captcha, 403, 429) : on s'arrête, sans contournement."""


def _next_data(page):
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', page, re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(1))
    except ValueError:
        return None


def _objets(x):
    if isinstance(x, dict):
        yield x
        for v in x.values():
            yield from _objets(v)
    elif isinstance(x, list):
        for v in x:
            yield from _objets(v)


def annonce(src, num, url, titre, texte, prix, gouv, deleg, date, photo=None, indice=None, annee_jour=2026, extra=None):
    """Annonce au format commun, ou None (pas un véhicule, lieu inconnu)."""
    f = V.faits(titre, texte, indice, annee_jour)
    if f is None:
        return None
    for k, v in (extra or {}).items():               # faits STRUCTURÉS de la source : prioritaires sur le texte
        if v not in (None, ""):
            f[k] = v
    if f["cat"] != "piece" and f.get("km") is not None:
        f["etat"] = V.etat_de(titre, texte, f["km"], f.get("annee"), annee_jour)
    g = V.gouvernorat(gouv) or V.gouvernorat(deleg)
    if not g:
        return None
    a = {"id": f"{src}:{num}", "src": src, "url": url, "titre": " ".join(str(titre).split())[:90],
         "prix": V.prix_plausible(prix, f["cat"], f["tr"]), "gouv": g, "deleg": (" ".join(str(deleg or "").split()) or None),
         "date": date, "photo": photo}
    if a["deleg"] and (V.sans_accents(a["deleg"]) in ("autres villes", "autre", "toute la ville") or V.gouvernorat(a["deleg"]) == g):
        a["deleg"] = None
    a.update(f)
    return a


# ---------------------------------------------------------------- Tayara (rubrique Véhicules, ~8 600 annonces, ~232 pages)
TAYARA = "https://www.tayara.tn/listing/c/v%C3%A9hicules/?page={}"
# code de sous-rubrique (metadata.subCategory) -> indice de catégorie ; None = jamais lue (vélos) ; absent = lu au titre
TAYARA_CODES = {"60be84be50ab95b45b08a0a4": "voiture", "60be84be50ab95b45b08a0a5": "moto", "60be84bf50ab95b45b08a0a6": "piece",
                "60be84bf50ab95b45b08a0a7": "piece", "60be84bf50ab95b45b08a0a9": "piece", "60be84bf50ab95b45b08a0ab": "piece",
                "60be84bf50ab95b45b08a0aa": "engin", "60be84c050ab95b45b08a0ac": "lourd", "60be84c050ab95b45b08a0ad": None}
IMMOBILIER = re.compile(r"^60be84bd|^60be84be50ab95b45b08a0a[0-3]$|^60be84be50ab95b45b08a09")


def tayara_photo(images):
    for u in images or []:
        m = re.fullmatch(r"https://cdn\.tayara\.tn/([0-9a-f]{2}/[0-9a-f-]{20,60})", str(u))
        if m:
            return f"https://www.tayara.tn/mediaGateway/resize-image?img={m.group(1)}&w=400"
    return None


def tayara_page(page, jour, annee_jour=2026):
    """[(annonce ou None, date)] d'une page de liste Tayara."""
    d = _next_data(page)
    if d is None:
        raise Bloque("tayara : page sans données (protection ou forme changée)")
    sortie, vus = [], set()
    for o in _objets(d):
        if not (o.get("id") and o.get("title") and "price" in o and isinstance(o.get("location"), dict)):
            continue
        num = str(o["id"])
        if num in vus:
            continue
        vus.add(num)
        meta = o.get("metadata") or {}
        date = str(meta.get("publishedOn") or "")[:10]
        code = str(meta.get("subCategory") or "")
        if IMMOBILIER.search(code) or (code in TAYARA_CODES and TAYARA_CODES[code] is None):
            sortie.append((None, date))
            continue
        loc = o["location"]
        a = annonce("tayara", num, f"https://www.tayara.tn/item/{num}/", o["title"], o.get("description") or "", o.get("price"),
                    loc.get("governorate"), loc.get("delegation"), date or jour, tayara_photo(o.get("images")),
                    TAYARA_CODES.get(code), annee_jour, {"vd": "p"} if (meta.get("publisher") or {}).get("isShop") is True else None)
        sortie.append((a, date))
    return sortie


# ---------------------------------------------------------------- Tunisie Annonce (~1 100 annonces, 25 par page)
TUNISIE_ANNONCE = ("http://www.tunisie-annonce.com/AnnoncesAuto.asp?rech_cod_cat=2&rech_cod_rub=&rech_cod_typ=&rech_cod_sou_typ="
                   "&rech_cod_pay=TN&rech_cod_reg=&rech_cod_vil=&rech_cod_loc=&rech_prix_min=&rech_prix_max=&rech_surf_min=&rech_surf_max="
                   "&rech_age=&rech_cod_energ=&rech_photo=&rech_order_by=31&rech_page_num={}")


def _bulle(row, cle):
    m = re.search(r"<b>" + cle + r"</b> : ([^<']*)", row)
    return H.unescape(m.group(1)).strip() if m else ""


def ta_page(page, jour, annee_jour=2026):
    sortie = []
    for row in re.split(r"<tr[^>]*class='Tableau1'", page)[1:]:
        m = re.search(r"cod_ann=(\d+)", row)
        if not m:
            continue
        num = m.group(1)
        rub = _bulle(row, "Rubrique")
        ins = re.search(r"Ins&eacute;r&eacute;e le</b> : (\d\d)/(\d\d)/(\d{4})", row)
        maj = re.search(r"Mise &agrave; jour</b> : (\d\d)/(\d\d)/(\d{4})", row)
        dm = maj or ins
        date = f"{dm.group(3)}-{dm.group(2)}-{dm.group(1)}" if dm else jour
        if rub not in ("Automobiles", "Pièces Automobile", "Pi&egrave;ces Automobile", "Motos", "Utilitaires", "Camions") and "Pi" not in rub[:2]:
            sortie.append((None, date))
            continue
        bl = re.search(r"escape\('<b>([^<]*)</b><br/>([^']*)'\);\" href = 'Details_Annonces_Automobiles", row)
        titre = H.unescape(bl.group(1)) if bl else ""
        texte = H.unescape(bl.group(2)) if bl else ""
        marque, modele = _bulle(row, "Marque"), H.unescape(_bulle(row, "Mod&egrave;le"))
        mec = re.search(r">&nbsp;&nbsp;(\d\d)/((?:19|20)\d\d)</td>", row)
        prix = re.search(r"<b>([\d ]+) Dinar Tunisien", row)
        indice = "piece" if rub.startswith("Pi") else ("moto" if rub == "Motos" else "voiture")
        extra = {}
        if indice == "voiture" and marque:
            mq, mo = V.marque_modele(f"{marque} {modele}")
            extra = {"marque": mq or marque.title(), "modele": mo or (modele.title() if modele else None)}
        if mec and indice != "piece":
            extra["annee"] = int(mec.group(2))
        a = annonce("tunisie_annonce", num, f"http://www.tunisie-annonce.com/Details_Annonces_Automobiles.asp?cod_ann={num}",
                    titre or f"{marque} {modele}", f"{marque} {modele} {titre} {texte}", prix.group(1).replace(" ", "") if prix else None,
                    _bulle(row, "Gouvernorat"), _bulle(row, "D&eacute;l&eacute;gation") or _bulle(row, "Délégation"), date, None, indice,
                    annee_jour, extra)
        sortie.append((a, date))
    return sortie


# ---------------------------------------------------------------- Affare (~280 annonces)
AFFARE = "https://www.affare.tn/petites-annonces/tunisie/{}?page={}"
AFFARE_RUBRIQUES = [("voiture-neuve-occassion-prix-tayara-a-vendre", "voiture"), ("vehicule", None),
                    ("pieces-accessoires-auto-moto-a-vendre", "piece")]


def affare_page(page, jour, indice=None, annee_jour=2026):
    d = _next_data(page)
    if d is None:
        raise Bloque("affare : page sans données")
    liste = (((d.get("props") or {}).get("pageProps") or {}).get("ox") or {}).get("annonces") or {}
    sortie = []
    for x in liste.get("listeAnnonces") or []:
        date = str(x.get("createdAt") or "")[:10]
        par = {p.get("slogan"): str(p.get("valeur") or "") for p in x.get("params") or [] if isinstance(p, dict)}
        region = x.get("region") or {}
        cat = str((x.get("categorie") or {}).get("nom") or "")
        ind = indice or ("moto" if re.search(r"moto", cat, re.I) else "piece" if re.search(r"pi[eè]ce", cat, re.I) else
                         "lourd" if re.search(r"camion|utilitaire", cat, re.I) else None)
        if re.search(r"bateau|nautisme|v[ée]lo", cat, re.I):
            sortie.append((None, date))
            continue
        extra = {}
        if par.get("annee", "").isdigit():
            extra["annee"] = int(par["annee"])
        if par.get("kilometrage", "").isdigit():
            extra["km"] = int(par["kilometrage"])
        if par.get("puissance_fiscal", "").isdigit():
            extra["cv"] = int(par["puissance_fiscal"])
        en = V.sans_accents(par.get("energie", ""))
        extra["energie"] = {"essence": "essence", "diesel": "diesel", "gasoil": "diesel", "hybride": "hybride", "electrique": "electrique"}.get(en)
        bo = par.get("boite", "")
        extra["boite"] = "automatique" if "auto" in bo else ("manuelle" if bo.startswith("boite") else None)
        slug = str(x.get("slogan") or x.get("id"))
        nom = str(x.get("image") or "")
        photo = ("https://www.affare.tn/large/" + nom) if x.get("imagesCount") and re.fullmatch(r"[\w.-]+\.(?:jpe?g|png|webp)", nom, re.I) else None
        a = annonce("affare", str(x.get("id")), f"https://www.affare.tn/annonce/{slug}", x.get("titre") or "", "", x.get("prix"),
                    (region.get("ville") or {}).get("nom"), region.get("nom"), date or jour, photo, ind, annee_jour, extra)
        sortie.append((a, date))
    return sortie


def affare_gouvernorats(page):
    """Slugs des 24 gouvernorats (ox.villesList de la page Affare)."""
    d = _next_data(page) or {}
    ox = ((d.get("props") or {}).get("pageProps") or {}).get("ox") or {}
    return [str(v.get("slogan")) for v in ox.get("villesList") or [] if isinstance(v, dict) and v.get("slogan")]


def affare_tout(lire, jour, annee_jour, pause):
    """Affare n'a PAS de pagination publique (pages suivantes par /api/, interdit par robots.txt ; vu par l'Immobilier le 16/10/2026) :
    pour chaque rubrique, la page « toute la Tunisie » puis la page de chacun des 24 gouvernorats (30 annonces chacune)."""
    import time
    out, gouvs = {}, []
    for rub, ind in AFFARE_RUBRIQUES:
        g_lus = [None]
        while g_lus:  # 02/12/2026 : la liste des gouvernorats est lue sur la 1re page, puis parcourue aussi pour la 1re rubrique
            g = g_lus.pop(0)
            page = lire(f"https://www.affare.tn/petites-annonces/{g or 'tunisie'}/{rub}")
            time.sleep(pause)
            if not gouvs:
                gouvs = affare_gouvernorats(page)
            if g is None:
                g_lus = list(gouvs)
            for a, _d in affare_page(page, jour, ind, annee_jour):
                if a:
                    out[a["id"]] = a
    return list(out.values())


# ---------------------------------------------------------------- annonces déposées CHEZ NOUS (deposer/, 27/12/2026)
CLICVIA = "https://photos.clicvia.com/annonces/voiture.json"


def clicvia_page(texte, annee_jour=2026):
    """Liste publique du service (aucun e-mail ni téléphone). Les cases remplies par le vendeur passent avant ce qui est lu dans son texte.
    ValueError si la liste est illisible ; 0 annonce est normal."""
    d = json.loads(texte)
    if not isinstance(d.get("annonces"), list):
        raise ValueError("liste clicvia illisible")
    sortie = []
    for x in d["annonces"]:
        code = str(x.get("code") or "")
        if not re.fullmatch(r"[0-9a-f]{10}", code):
            continue
        dit = {k: x.get(k) for k in ("cat", "tr", "etat", "annee", "km", "energie", "boite", "cv")}
        mq, mo = V.marque_modele(f"{x.get('marque') or ''} {x.get('modele') or ''}".strip()) if x.get("marque") else (None, None)
        dit.update(marque=mq or x.get("marque"), modele=mo or x.get("modele"), vd="i")
        a = annonce("clicvia", code, f"https://voiture.clicvia.com/annonce/?id={code}", x.get("titre") or "", x.get("texte") or "", x.get("prix"), x.get("gouv"), x.get("deleg"),
                    x.get("date"), f"https://photos.clicvia.com/voiture/{code}/0.jpg" if x.get("photos") else None, x.get("cat"), annee_jour, dit)
        if a:
            if x.get("etat"):
                a["etat"] = x["etat"]
            sortie.append(a)
    return sortie
