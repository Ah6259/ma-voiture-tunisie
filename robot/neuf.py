"""Prix des voitures NEUVES lus sur les sites OFFICIELS des importateurs (VO.5).

Seulement les sources jugees AUTORISEES dans l'etude
« prix du neuf - etude 2026-12-02.md » (robots.txt ouvert, aucune condition
ecrite qui interdit la reprise).

02/12/2026, decision d'Ahmed : pour une marque dont le site officiel n'est pas
utilisable (NON, A DEMANDER, pas de prix, injoignable), les prix sont lus dans
un CATALOGUE specialise des prix du neuf (accord de l'editeur declare par
Ahmed, preuves hors du depot). Une marque lue en officiel garde SA source
officielle : jamais les deux pour la meme marque. Chaque version porte
"type_source" : "officiel" ou "catalogue". Seulement des FAITS (marque, modele,
version, prix, energie, boite, CV si ecrits, adresse de la page) : jamais de
texte descriptif, de photo ni d'avis. Au plus MAX_PAGES_CATALOGUE pages.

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
        --sans-catalogue                -> seulement les sites officiels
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
import urllib.robotparser

UA = "ClicviaVoitureBot/1.0 (+https://voiture.clicvia.com/a-propos/)"
PAUSE = 2.0

SOURCES = [
    {"marque": "Kia", "url": "https://www.kia.tn/acheter-une-kia", "forme": "html"},
    {"marque": "Hyundai", "url": "https://hyundai.com.tn/gamme/", "forme": "html"},
    {"marque": "BYD", "url": "https://byd.tn/gamme-voiture-byd", "forme": "html"},
    {"marque": "Haval", "url": "https://haval.tn/", "forme": "html"},
    {"marque": "DFSK", "url": "https://dfsk.tn/particuliers/", "forme": "html"},
]


# catalogue specialise (accord de l'editeur declare par Ahmed le 02/12/2026)
CATALOGUE = "https://www.automobile.tn"
CATALOGUE_INDEX = CATALOGUE + "/fr/neuf"
MAX_PAGES_CATALOGUE = 400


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


A_PARTIR_DE = "à partir de (version d'entrée)"


def version(marque, modele, prix, url, lu_le, energie=None, populaire=False,
            nom_version=None, boite=None, cv=None, type_source="officiel"):
    v = {
        "marque": marque,
        "modele": modele,
        "version": nom_version or A_PARTIR_DE,
        "energie": energie,
        "boite": boite,
        "cv": cv,
        "prix": prix,
        "source": url,
        "lu_le": lu_le,
        "type_source": type_source,
    }
    if populaire:
        v["populaire"] = True
    return v


def sans_conflit(versions):
    """Ecarte une version (modele + version) qui a plusieurs prix differents ; garde un exemplaire sinon."""
    vus = {}
    for v in versions:
        vus.setdefault((v["modele"].lower(), v["version"].lower()), []).append(v)
    propres, ecartes = [], []
    for liste in vus.values():
        if len({v["prix"] for v in liste}) > 1:
            nom = liste[0]["modele"] + ("" if liste[0]["version"] == A_PARTIR_DE else " " + liste[0]["version"])
            ecartes.append((nom, sorted({v["prix"] for v in liste})))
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


# ------------------------------------------- catalogue specialise (02/12/2026)
class LimiteAtteinte(Exception):
    """Plus de MAX_PAGES_CATALOGUE pages : on s'arrete et on le dit."""


def officielle(nom):
    """Vrai si le nom (marque ou modele) contient une marque lue en OFFICIEL (ex. « GWM Haval Jolion » -> Haval)."""
    return any(re.search(r"(?<![\w-])" + re.escape(s["marque"]) + r"(?![\w-])", nom or "", re.I) for s in SOURCES)


def analyser_catalogue_index(page):
    """Page « prix du neuf » -> [(slug, nom affiche)] des marques."""
    m = re.search(r"setOriginalAttributes\((\{.*?\})\)", page)
    if m:
        try:
            marques = json.loads(m.group(1)).get("brand") or {}
            return [(slug, re.sub(r"\s*\(\d+\)$", "", nom).strip()) for slug, nom in marques.items()]
        except ValueError:
            pass
    # logos des marques : <a href="/fr/neuf/baic"><picture>...<img ... alt="BAIC"></picture>
    logos = re.findall(r'<a href="/fr/neuf/([a-z0-9-]+)">\s*<picture>(?:(?!</picture>).)*?alt="([^"]+)"', page, re.S)
    if logos:
        vus = {}
        for slug, nom in logos:
            vus.setdefault(slug, texte(nom))
        return list(vus.items())
    slugs = sorted(set(re.findall(r'href="/fr/neuf/([a-z0-9-]+)"', page)) - {"comparateur", "concessionnaires", "electrique"})
    return [(s, s.replace("-", " ").title()) for s in slugs]


def analyser_catalogue_marque(page):
    """Page d'une marque -> [{url, nom, prix}] : une carte par modele (lien vers la page du modele ou de sa version unique).
    Seules les cartes de la liste (enveloppe <span data-key>) comptent, pas les « modeles similaires »."""
    out = []
    for lien, nom, prix in re.findall(
            r'<span data-key="\d+">\s*<div class="versions-item">\s*<a href="(/fr/neuf/[^"#?]+)">.*?<h2>(.*?)</h2>\s*<div class="price">(.*?)</div>',
            page, re.S):
        out.append({"url": CATALOGUE + lien, "nom": texte(nom), "prix": prix_dt(texte(prix))})
    return out


def _modele_de(nom, marque):
    """« Renault Kwid Populaire » -> ('Kwid', True)."""
    m = re.sub(r"^" + re.escape(marque) + r"\s+", "", nom.strip(), flags=re.I)
    populaire = bool(re.search(r"\bpopulaire\b", m, re.I))
    m = re.sub(r"\s*\bpopulaire\b", "", m, flags=re.I).strip()
    return m or nom.strip(), populaire


def boite_depuis_nom(nom):
    """Boite seulement si le nom de la version l'ecrit (BVA, BVM, DSG, AT, MT...)."""
    t = " " + (nom or "").lower() + " "
    if re.search(r"\b(bva\d*|automatique|at|dsg|dct|edc|cvt|e-cvt|s tronic|steptronic)\b", t):
        return "automatique"
    if re.search(r"\b(bvm\d*|manuelle|mt)\b", t):
        return "manuelle"
    return None


def energie_catalogue(*mots):
    e = energie_depuis(*mots)
    if e:
        return e
    if re.search(r"\d\s*kwh\b", " ".join(m for m in mots if m).lower()):
        return "électrique"
    return None


def _energie_ecrite(valeur):
    v = (valeur or "").strip().lower().replace("electrique", "électrique")
    return v or None


def analyser_catalogue_modele(page, url, marque, modele, lu_le=None, populaire=False):
    """Page d'un modele : tableau des versions (nom + prix). Boite et energie seulement si le NOM les ecrit."""
    lu_le = lu_le or _aujourdhui()
    out = []
    tableau = re.search(r'<table class="versions">(.*?)</table>', page, re.S)
    if not tableau:
        return out
    for nom, prix in re.findall(r'<td class="version">\s*<a href="[^"]*">(.*?)</a>.*?<td class="price">(.*?)</td>', tableau.group(1), re.S):
        nom, p = texte(nom), prix_dt(texte(prix))
        if p and nom:
            out.append(version(marque, modele, p, url, lu_le, energie_catalogue(modele, nom), populaire,
                               nom_version=nom, boite=boite_depuis_nom(nom), type_source="catalogue"))
    return out


def _case(page, titre):
    m = re.search(r"<th>\s*" + titre + r"\s*</th>\s*<td>(.*?)</td>", page, re.S | re.I)
    return texte(m.group(1)) if m else None


def analyser_catalogue_version(page, url, marque, modele, lu_le=None, populaire=False):
    """Page d'une version unique : donnees structurees (nom, prix) + fiche technique (energie, CV, boite)."""
    lu_le = lu_le or _aujourdhui()
    car = None
    for bloc in re.findall(r'<script type="application/ld\+json">(.*?)</script>', page, re.S):
        try:
            d = json.loads(bloc)
        except ValueError:
            continue
        if isinstance(d, dict) and d.get("@type") == "Car":
            car = d
            break
    if not car:
        return []
    p = prix_dt(str((car.get("offers") or {}).get("price") or ""))
    if not p:
        return []
    nom = (car.get("name") or "").strip()
    base = (car.get("model") or "").strip()
    nom_version = nom[len(base):].strip() if base and nom.lower().startswith(base.lower()) else None
    cv = re.sub(r"\D", "", _case(page, "Puissance fiscale") or "")
    cv = int(cv) if cv and 1 <= int(cv) <= 60 else None
    boite = (_case(page, "Boîte") or "").lower()
    boite = boite if boite in ("manuelle", "automatique") else boite_depuis_nom(nom_version)
    energie = _energie_ecrite(_case(page, "Energie") or car.get("fuelType"))
    return [version(marque, modele, p, url, lu_le, energie, populaire, nom_version=nom_version or None,
                    boite=boite, cv=cv, type_source="catalogue")]


def robots_catalogue():
    """robots.txt du catalogue lu avec NOTRE identifiant (comme permis() de robot/collecter.py)."""
    rp = urllib.robotparser.RobotFileParser()
    req = urllib.request.Request(CATALOGUE + "/robots.txt", headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            rp.parse(r.read().decode("utf-8", "replace").splitlines())
    except urllib.error.HTTPError as e:
        if e.code in (401, 403, 429, 503):
            raise Bloque(f"robots.txt du catalogue : HTTP {e.code}")
        rp.parse([])  # pas de robots.txt = tout permis
    return lambda url: rp.can_fetch(UA, url)


def lire_catalogue(journal=print, lire=None, permis=None, pause=PAUSE, max_pages=MAX_PAGES_CATALOGUE):
    """Lit dans le catalogue les marques SANS source officielle. Renvoie (versions, pages des marques lues).
    Arret net au premier blocage (on garde ce qui est deja lu, et on le dit) ; au-dela de max_pages : arret, et on le dit."""
    lire = lire or telecharger
    compte = [0]
    toutes, pages_marques = [], []
    lu_le = _aujourdhui()

    def page_de(url):
        if not permis(url):
            journal(f"ROBOTS.TXT interdit {url} : page sautee")
            return None
        if compte[0] >= max_pages:
            raise LimiteAtteinte()
        if compte[0]:
            time.sleep(pause)
        compte[0] += 1
        return lire(url)

    try:
        permis = permis or robots_catalogue()
        index = page_de(CATALOGUE_INDEX)
        for slug, nom_marque in analyser_catalogue_index(index or ""):
            if officielle(slug.replace("-", " ")) or officielle(nom_marque):
                continue  # la marque garde SA source officielle
            url_m = f"{CATALOGUE_INDEX}/{slug}"
            try:
                page_m = page_de(url_m)
            except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
                journal(f"PANNE catalogue {nom_marque} : {e}")
                continue
            if not page_m:
                continue
            marque, lot = nom_marque, []
            for carte in analyser_catalogue_marque(page_m):
                if officielle(carte["nom"]):
                    continue  # ex. un modele Haval range sous GWM : Haval garde sa source officielle
                modele, populaire = _modele_de(carte["nom"], marque)
                chemin = carte["url"][len(CATALOGUE_INDEX):].strip("/").split("/")
                vs = []
                try:
                    page_v = page_de(carte["url"])
                    if page_v:
                        fonction = analyser_catalogue_version if len(chemin) >= 3 else analyser_catalogue_modele
                        vs = fonction(page_v, carte["url"], marque, modele, lu_le, populaire)
                except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
                    journal(f"PANNE catalogue {marque} {modele} : {e}")
                if not vs and carte["prix"]:  # page du modele illisible : le prix « a partir de » de la carte
                    vs = [version(marque, modele, carte["prix"], url_m, lu_le, None, populaire, type_source="catalogue")]
                lot.extend(vs)
            propres, ecartes = sans_conflit(lot)
            for nom, prix in ecartes:
                journal(f"ECARTE {marque} {nom} : prix contradictoires {prix}")
            if propres:
                pages_marques.append({"marque": marque, "url": url_m, "forme": "html", "type_source": "catalogue"})
            journal(f"{marque} (catalogue) : {len(propres)} prix")
            toutes.extend(propres)
    except Bloque as e:
        journal(f"ARRET catalogue : {e} (rien n'est contourne ; {len(toutes)} prix deja lus gardes)")
    except LimiteAtteinte:
        journal(f"ARRET catalogue : limite de {max_pages} pages atteinte ({len(toutes)} prix lus, marques suivantes non lues)")
    journal(f"catalogue : {compte[0]} pages lues")
    return toutes, pages_marques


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


def lire_officiels(journal=print):
    """Lit toutes les sources officielles autorisees. Renvoie la liste des versions."""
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


def lire_tout(journal=print, catalogue=True):
    """Officiels d'abord, puis le catalogue pour les marques sans source officielle. Renvoie (versions, sources du catalogue)."""
    vs = lire_officiels(journal)
    if not catalogue:
        return vs, []
    time.sleep(PAUSE)
    cat, pages = lire_catalogue(journal)
    deja = {v["marque"].lower() for v in vs} | {s["marque"].lower() for s in SOURCES}
    cat = [v for v in cat if v["marque"].lower() not in deja]  # jamais les deux pour la meme marque
    return vs + cat, pages


def document(versions, pages_catalogue=()):
    return {
        "maj": _aujourdhui(),
        "versions": versions,
        "sources": [dict(s, type_source="officiel") for s in SOURCES] + [dict(p) for p in pages_catalogue],
    }


if __name__ == "__main__":
    vs, pages = lire_tout(journal=lambda m: print(m, file=sys.stderr), catalogue="--sans-catalogue" not in sys.argv)
    doc = document(vs, pages)
    if "--ecrire" in sys.argv:
        chemin = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "donnees", "neuf.json")
        with open(chemin, "w", encoding="utf-8", newline="\n") as f:
            json.dump(doc, f, ensure_ascii=False, indent=1)
            f.write("\n")
        print(f"{len(vs)} prix -> {chemin}", file=sys.stderr)
    else:
        print(json.dumps(doc, ensure_ascii=False, indent=1))
