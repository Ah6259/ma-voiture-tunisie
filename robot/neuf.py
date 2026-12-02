"""Prix des voitures NEUVES lus sur les sites OFFICIELS des importateurs (VO.5).

Seulement les sources jugees AUTORISEES dans l'etude
« prix du neuf - etude 2026-12-02.md » (robots.txt ouvert, aucune condition
ecrite qui interdit la reprise). Jamais de catalogue d'un concurrent.

- Python pur (bibliotheque standard).
- Une fonction d'analyse par source : analyser_<marque>(html, url) -> liste
  de versions. Elles se testent hors ligne sur une page enregistree.
- lire_tout() telecharge chaque page (2 s entre deux pages, User-Agent
  Clicvia), s'arrete net pour une source bloquee (403, captcha, Cloudflare)
  et renvoie la liste des versions au format de donnees/neuf.json.
- Un modele qui a deux prix differents sur la meme page est ECARTE
  (on ne choisit jamais a la place de l'importateur).

Usage : python robot/neuf.py            -> affiche le JSON
        python robot/neuf.py --ecrire   -> ecrit donnees/neuf.json
"""

import datetime
import html as _html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

UA = "ClicviaVoitureBot/1.0 (+https://voiture.clicvia.com/a-propos/)"
PAUSE = 2.0

SOURCES = [
    {"marque": "Kia", "url": "https://www.kia.tn/acheter-une-kia", "forme": "html"},
    {"marque": "Hyundai", "url": "https://hyundai.com.tn/gamme/", "forme": "html"},
    {"marque": "BYD", "url": "https://byd.tn/gamme-voiture-byd", "forme": "html"},
    {"marque": "Haval", "url": "https://haval.tn/", "forme": "html"},
    {"marque": "DFSK", "url": "https://dfsk.tn/particuliers/", "forme": "html"},
]


class Bloque(Exception):
    """La source refuse le robot : on s'arrete, sans contournement."""


# ---------------------------------------------------------------- outils
def texte(fragment):
    """HTML -> texte simple sur une ligne."""
    t = re.sub(r"(?s)<(script|style)\b.*?</\1>", " ", fragment)
    t = re.sub(r"<[^>]+>", " ", t)
    return re.sub(r"\s+", " ", _html.unescape(t)).strip()


def prix_dt(chaine):
    """'149 980' / '79.980' / '33495' -> 149980 (entier, dinars)."""
    chiffres = re.sub(r"[^\d]", "", chaine or "")
    if not chiffres:
        return None
    n = int(chiffres)
    # garde-fou : un prix de voiture neuve en Tunisie, en dinars
    return n if 10000 <= n <= 2000000 else None


def energie_depuis(*mots):
    t = " ".join(m for m in mots if m).lower()
    if "rechargeable" in t or "phev" in t:
        return "hybride rechargeable"
    if "électrique" in t or "electrique" in t or "electric" in t or "ioniq" in t:
        return "électrique"
    if "hybrid" in t or "hev" in t:
        return "hybride"
    if "diesel" in t:
        return "diesel"
    if "essence" in t:
        return "essence"
    return None


def version(marque, modele, prix, url, lu_le, energie=None, populaire=False):
    v = {
        "marque": marque,
        "modele": modele,
        "version": "à partir de (version d'entrée)",
        "energie": energie,
        "boite": None,
        "cv": None,
        "prix": prix,
        "source": url,
        "lu_le": lu_le,
    }
    if populaire:
        v["populaire"] = True
    return v


def sans_conflit(versions):
    """Ecarte un modele qui a plusieurs prix differents ; garde un exemplaire sinon."""
    vus = {}
    for v in versions:
        vus.setdefault(v["modele"].lower(), []).append(v)
    propres, ecartes = [], []
    for liste in vus.values():
        if len({v["prix"] for v in liste}) > 1:
            ecartes.append((liste[0]["modele"], sorted({v["prix"] for v in liste})))
        else:
            propres.append(liste[0])
    return propres, ecartes


def _aujourdhui():
    return datetime.date.today().isoformat()


# ------------------------------------------------------- analyses par source
def analyser_kia(page, url, lu_le=None):
    lu_le = lu_le or _aujourdhui()
    out = []
    for nom, moteur, prix in re.findall(
        r'<p class="title">(.*?)</p>\s*<p class="type-moteur">(.*?)</p>\s*<p class="prix">(.*?)</p>',
        page, re.S):
        nom, moteur, p = texte(nom), texte(moteur), prix_dt(texte(prix))
        if not p:
            continue
        modele = re.sub(r"^Kia\s+", "", nom)
        out.append(version("Kia", modele, p, url, lu_le, energie_depuis(nom, moteur)))
    return out


def analyser_hyundai(page, url, lu_le=None):
    lu_le = lu_le or _aujourdhui()
    out = []
    for nom, prix in re.findall(
        r'car-into-title">(.*?)</div>\s*<div class="car-into-price">(.*?)</div>', page, re.S):
        nom, p = texte(nom), prix_dt(texte(prix).split("DT")[0])
        if not p:
            continue
        out.append(version("Hyundai", nom, p, url, lu_le, energie_depuis(nom),
                           populaire="populaire" in nom.lower()))
    return out


def analyser_byd(page, url, lu_le=None):
    lu_le = lu_le or _aujourdhui()
    t = texte(page)
    out = []
    # menu « Modèles » : « Véhicule électrique BYD Dolphin Surf 51 900 DT ... »
    bloc = re.search(r"Mod[eè]les (.*?) Services", t)
    zone = bloc.group(1) if bloc else t
    famille = None
    for m in re.finditer(r"(V[ée]hicules? (?:[ée]lectriques?|hybrides?))|(BYD [A-Z][\w\-]*(?: (?:[A-Z][\w\-]*|\d{1,2}(?![  .]?\d{3} DT)))*) (\d{2,3}[  .]?\d{3}) DT", zone):
        if m.group(1):
            famille = m.group(1)
            continue
        p = prix_dt(m.group(3))
        if p:
            out.append(version("BYD", re.sub(r"^BYD\s+", "", m.group(2)), p, url, lu_le,
                               energie_depuis(m.group(2), famille)))
    return out


def analyser_haval(page, url, lu_le=None):
    lu_le = lu_le or _aujourdhui()
    t = texte(page)
    out = []
    for nom, prix in re.findall(r"(HAVAL [A-Z0-9][A-Z0-9 ]*?|JOLION) à partir de (\d{2,3}[  .]?\d{3}) DT TTC", t):
        p = prix_dt(prix)
        if p:
            modele = re.sub(r"^HAVAL\s+", "", nom).strip().title().replace("Hev", "HEV")
            out.append(version("Haval", modele, p, url, lu_le, energie_depuis(nom)))
    return out


def analyser_dfsk(page, url, lu_le=None):
    lu_le = lu_le or _aujourdhui()
    out = []
    # cartes du menu : <h4 ...><span>GLORY IX5</span></h4> ... à partir de <strong>104900</strong>
    for nom, prix in re.findall(
        r'et_pb_module_header"><span>(.*?)</span></h4>\s*<div class="et_pb_blurb_description"><p>\s*à partir de\s*<strong>(.*?)</strong>',
        page, re.S):
        p = prix_dt(texte(prix))
        if p:
            out.append(version("DFSK", texte(nom).title().replace("Ix5", "ix5"), p, url, lu_le))
    # liste « Modèles » du corps de page : « Glory ix5 à partir de 89 900 DT »
    t = texte(page)
    bloc = re.search(r"Modèles (E5 à partir de .*?) Téléchargez", t)
    if bloc:
        for nom, prix in re.findall(r"((?:Glory \w+|E5)) à partir de (\d{2,3}[  .]?\d{3}) DT", bloc.group(1)):
            p = prix_dt(prix)
            if p:
                out.append(version("DFSK", nom.title().replace("Ix5", "ix5"), p, url, lu_le))
    return out


ANALYSES = {
    "Kia": analyser_kia,
    "Hyundai": analyser_hyundai,
    "BYD": analyser_byd,
    "Haval": analyser_haval,
    "DFSK": analyser_dfsk,
}


# ------------------------------------------------------------- lecture
def telecharger(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "fr"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            page = r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        if e.code in (401, 403, 429, 503):
            raise Bloque(f"{url} : HTTP {e.code}")
        raise
    bas = page.lower()
    if "just a moment" in bas and "cloudflare" in bas or "captcha" in bas[:20000]:
        raise Bloque(f"{url} : page de controle (Cloudflare/captcha)")
    return page


def lire_tout(journal=print):
    """Lit toutes les sources autorisees. Renvoie la liste des versions."""
    lu_le = _aujourdhui()
    toutes = []
    for i, s in enumerate(SOURCES):
        if i:
            time.sleep(PAUSE)
        try:
            page = telecharger(s["url"])
        except Bloque as e:
            journal(f"ARRET {s['marque']} : {e}")
            continue
        except Exception as e:  # source en panne : on la saute, on le dit
            journal(f"PANNE {s['marque']} : {e}")
            continue
        brutes = ANALYSES[s["marque"]](page, s["url"], lu_le)
        propres, ecartes = sans_conflit(brutes)
        for modele, prix in ecartes:
            journal(f"ECARTE {s['marque']} {modele} : prix contradictoires {prix}")
        journal(f"{s['marque']} : {len(propres)} prix")
        toutes.extend(propres)
    return toutes


def document(versions):
    return {
        "maj": _aujourdhui(),
        "versions": versions,
        "sources": [dict(s) for s in SOURCES],
    }


if __name__ == "__main__":
    vs = lire_tout(journal=lambda m: print(m, file=sys.stderr))
    doc = document(vs)
    if "--ecrire" in sys.argv:
        chemin = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "donnees", "neuf.json")
        with open(chemin, "w", encoding="utf-8", newline="\n") as f:
            json.dump(doc, f, ensure_ascii=False, indent=1)
            f.write("\n")
        print(f"{len(vs)} prix -> {chemin}", file=sys.stderr)
    else:
        print(json.dumps(doc, ensure_ascii=False, indent=1))
