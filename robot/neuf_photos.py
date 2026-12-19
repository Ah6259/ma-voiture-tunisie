"""Photos des voitures NEUVES (decision d'Ahmed du 03/12/2026), une photo par MODELE.

Ordre :
 1) photo du CATALOGUE specialise (accord de l'editeur declare par Ahmed, qui couvre aussi les photos du neuf ;
    preuve : ../preuves conditions d'utilisation/sources-annonces-2026-12-02/ACCORDS-TELEPHONE-2026-12-02.md) :
    la vignette de chaque modele sur la page de sa marque (une page par marque, la meme que robot/neuf.py lit deja) ;
 2) Wikimedia Commons (photo libre, auteur + licence gardes et affiches) SEULEMENT pour un modele sans photo du catalogue ;
 3) sinon rien : la page montre le logo de la marque (deja la).

Regles :
- photo affichee PAR SON LIEN (adresse de l'image chez la source), jamais copiee dans le depot ;
- robots.txt respecte (catalogue, serveur de ses images, Commons : seulement les pages /wiki/Category: et /wiki/File:,
  autorisees ; l'API /w/api.php est interdite aux robots par le robots.txt de Commons, donc jamais utilisee) ;
- meme robot honnete que neuf.py (User-Agent Clicvia, 2 s entre deux lectures), limites de pages, arret net sur blocage ;
- chaque adresse est verifiee (HEAD : 200, type image, assez lourde pour ne pas etre une icone) ; une image servie
  pour plusieurs modeles differents = image par defaut, ecartee ;
- ai-train=no du catalogue : ces photos ne servent qu'a la page du neuf, jamais a l'IA du prix ;
- jamais d'image generee.

Format dans donnees/neuf.json : sur CHAQUE version du modele (la page lit la photo d'une version du modele) :
  "photo": "<url de l'image chez la source>"
  "photo_credit": {"auteur": "...", "licence": "CC BY-SA 4.0", "licence_url": "https://creativecommons.org/...",
                   "lien": "https://commons.wikimedia.org/wiki/File:..."}      (SEULEMENT pour Wikimedia Commons)
"""

import html as _html
import json
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
# § 94 (19/12/2026) : adresse avec accents / arabe / espaces encodée avant la lecture (urllib refuse le non-ASCII).
# Bloc commun : outils communs/envoi-robot/porte94.py ; vérifié par controle_robots.py --local.
import urllib.request as _ur94  # noqa: E402
if not getattr(_ur94.Request, "_ascii94", False):
    from urllib.parse import quote as _q94

    def _req94(self, url, *a, _init=_ur94.Request.__init__, **k):
        _init(self, url if not isinstance(url, str) or url.isascii() else _q94(url, safe=":/?&=%#+,;~()!*@$[]'"), *a, **k)
    _ur94.Request.__init__ = _req94
    _ur94.Request._ascii94 = True

UA = "ClicviaVoitureBot/1.0 (+https://voiture.clicvia.com/a-propos/)"
PAUSE = 2.0
CATALOGUE = "https://www.automobile.tn"
CATALOGUE_INDEX = CATALOGUE + "/fr/neuf"
IMAGES_CATALOGUE = "https://catalogue.automobile.tn"
COMMONS = "https://commons.wikimedia.org"
MAX_PAGES_CATALOGUE = 120   # index + ~62 pages de marques
MAX_VERIFS = 700            # HEAD sur les images (une par modele)
MAX_PAGES_COMMONS = 400     # au plus 3 pages par modele sans photo
LARGEUR_WIKI = 500          # vignette Commons (taille standard de leurs vignettes)
POIDS_MIN = 3000            # octets : en dessous = icone / image vide
LICENCES_LIBRES = re.compile(r"^(cc[ -]by(-sa)?( \d\.\d)?|cc0|cc[ -]zero|public domain|pd\b)", re.I)


class Bloque(Exception):
    """La source refuse le robot : on s'arrete, sans contournement."""


class Limite(Exception):
    """Plus de pages que la limite : on s'arrete et on le dit."""


def texte(fragment):
    t = re.sub(r"(?s)<(script|style)\b.*?</\1>", " ", fragment or "")
    t = re.sub(r"<[^>]+>", " ", t)
    return re.sub(r"\s+", " ", _html.unescape(t)).strip()


def cle(marque, modele):
    return f"{marque}|{modele}"


# ------------------------------------------------------------------ lecture polie
class Lecteur:
    """Une lecture toutes les PAUSE secondes au plus, robots.txt de chaque hote lu avec NOTRE identifiant."""

    def __init__(self, journal=print, pause=PAUSE, ouvrir=None):
        self.journal, self.pause = journal, pause
        self.ouvrir = ouvrir or urllib.request.urlopen
        self.robots, self.dernier, self.compte = {}, 0.0, {}

    def _attendre(self):
        reste = self.pause - (time.time() - self.dernier)
        if self.dernier and reste > 0:
            time.sleep(reste)
        self.dernier = time.time()

    def permis(self, url):
        hote = urllib.parse.urlsplit(url)
        base = f"{hote.scheme}://{hote.netloc}"
        if base not in self.robots:
            rp = urllib.robotparser.RobotFileParser()
            self._attendre()
            try:
                with self.ouvrir(urllib.request.Request(base + "/robots.txt", headers={"User-Agent": UA}), timeout=30) as r:
                    rp.parse(r.read().decode("utf-8", "replace").splitlines())
            except urllib.error.HTTPError as e:
                if e.code in (401, 403, 429, 503):
                    raise Bloque(f"{base}/robots.txt : HTTP {e.code}")
                rp.parse([])
            self.robots[base] = rp
        return self.robots[base].can_fetch(UA, url)

    def _compter(self, groupe, limite):
        n = self.compte.get(groupe, 0)
        if n >= limite:
            raise Limite(f"{groupe} : limite de {limite} lectures")
        self.compte[groupe] = n + 1

    def page(self, url, groupe, limite):
        if not self.permis(url):
            self.journal(f"ROBOTS.TXT interdit {url} : sautee")
            return None
        self._compter(groupe, limite)
        self._attendre()
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "fr"})
        try:
            with self.ouvrir(req, timeout=30) as r:
                p = r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code in (401, 403, 429, 503):
                raise Bloque(f"{url} : HTTP {e.code}")
            if e.code == 404:
                return None
            raise
        bas = p.lower()
        # « captcha » seul ne suffit pas : les pages de Commons citent hCaptcha dans leurs reglages (vraie page = longue)
        if ("just a moment" in bas and "cloudflare" in bas) or ("captcha" in bas[:20000] and len(p) < 30000):
            raise Bloque(f"{url} : page de controle (Cloudflare/captcha)")
        return p

    def verifier_image(self, url, groupe="verifs", limite=MAX_VERIFS):
        """HEAD leger : (ok, raison). 403/429 = blocage (arret net)."""
        if not self.permis(url):
            return False, "robots.txt"
        self._compter(groupe, limite)
        self._attendre()
        req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": UA})
        try:
            with self.ouvrir(req, timeout=30) as r:
                typ = (r.headers.get("Content-Type") or "").lower()
                poids = int(r.headers.get("Content-Length") or 0)
                code = getattr(r, "status", 200)
        except urllib.error.HTTPError as e:
            if e.code in (401, 403, 429, 503):
                raise Bloque(f"{url} : HTTP {e.code}")
            return False, f"HTTP {e.code}"
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            return False, f"panne {e}"
        if code != 200 or not typ.startswith("image/"):
            return False, f"HTTP {code} {typ}"
        if poids and poids < POIDS_MIN:
            return False, f"trop petite ({poids} o)"
        return True, ""


# ------------------------------------------------------------ 1) le catalogue
def analyser_cartes(page):
    """Page d'une marque du catalogue -> [(nom de la carte, url de la photo webp)] (seulement la liste, pas les « similaires »)."""
    out = []
    for bloc in re.findall(r'<span data-key="\d+">\s*<div class="versions-item">(.*?)</h2>', page or "", re.S):
        nom = re.search(r"<h2>(.*)$", bloc, re.S)
        img = (re.search(r'<source type="image/webp" srcset="([^"\s]+)', bloc)
               or re.search(r'<img[^>]*\bsrc="([^"\s]+)', bloc))
        if not nom or not img:
            continue
        url = _html.unescape(img.group(1)).split("?")[0]
        if not url.startswith(IMAGES_CATALOGUE + "/") or re.search(r"default|placeholder|no-?image|logo", url, re.I):
            continue
        out.append((texte(nom.group(1)), url))
    return out


def analyser_index(page):
    """Page « prix du neuf » -> [(slug, nom de la marque)] (meme lecture que robot/neuf.py)."""
    import neuf  # noqa: E402  (meme dossier)
    return neuf.analyser_catalogue_index(page or "")


MOTS_VIDES = {"nouveau", "nouvelle", "new", "generation", "restyle", "suv", "the", "all", "de"}
SYNONYMES = {"electric": "electrique", "ev": "ev", "hybrid": "hybride", "hev": "hybride", "phev": "rechargeable",
             "plug": "rechargeable", "dmi": "rechargeable", "sedan": "berline"}


def _sans_accents(s):
    return "".join(c for c in unicodedata.normalize("NFD", s or "") if unicodedata.category(c) != "Mn")


def jetons(nom, marques=()):
    """« Nouveau SUV Hyundai Venue » -> {'venue'} ; « Sportage Hybride rechargeable » -> {'sportage','hybride','rechargeable'}."""
    t = _sans_accents(nom).lower().replace("dm-i", "dmi").replace("e-", "e")
    out = set()
    for m in re.findall(r"[a-z0-9]+", t):
        m = SYNONYMES.get(m, m)
        if m in MOTS_VIDES or m in marques:
            continue
        out.add(m)
    if "rechargeable" in out:
        out.add("hybride")
    return out


def photos_catalogue(versions, lect, journal=print, marques_lues=None):
    """Lit l'index + la page de chaque marque presente dans versions. Renvoie {cle: url}.
    Marque du catalogue : le modele de neuf.json vient de la carte -> correspondance EXACTE (meme calcul que neuf.py).
    Marque officielle (prix lus sur le site de l'importateur) : correspondance par les mots du nom, seulement si
    les mots sont les MEMES (un « Kona Electric » ne prend pas la photo du « Kona »)."""
    import neuf  # noqa: E402
    modeles = {}
    for v in versions:
        modeles.setdefault(v["marque"], set()).add(v["modele"])
    index = lect.page(CATALOGUE_INDEX, "catalogue", MAX_PAGES_CATALOGUE)
    marques = analyser_index(index)
    cartes = []  # (slug, nom de marque du catalogue, nom carte, url)
    vus = set()
    for slug, nom_marque in marques:
        concerne = [m for m in modeles if m.lower() in (nom_marque.lower(), slug.replace("-", " "))
                    or (m.lower() == "haval" and slug in ("great-wall", "gwm", "haval"))]
        if not concerne or slug in vus:
            continue
        vus.add(slug)
        try:
            page = lect.page(f"{CATALOGUE_INDEX}/{slug}", "catalogue", MAX_PAGES_CATALOGUE)
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            journal(f"PANNE photos {nom_marque} : {e}")
            continue
        if marques_lues is not None:
            marques_lues.append(slug)
        for nom, url in analyser_cartes(page):
            cartes.append((slug, nom_marque, nom, url))
    # une meme image pour deux modeles differents = image par defaut : ecartee
    par_url = {}
    for c in cartes:
        par_url.setdefault(c[3], set()).add(c[2].lower())
    defaut = {u for u, noms in par_url.items() if len(noms) > 1}
    if defaut:
        journal(f"photos : {len(defaut)} image(s) servie(s) pour plusieurs modeles -> ecartee(s)")
    officielles = {s["marque"] for s in neuf.SOURCES}
    noms_marques = {_sans_accents(m).lower() for m in modeles} | {"gwm", "great", "wall"}
    trouve = {}
    for slug, nom_marque, nom, url in cartes:
        if url in defaut:
            continue
        # marque du catalogue : calcul exact de neuf.py
        if nom_marque in modeles and nom_marque not in officielles:
            modele = neuf.sans_marque(neuf._modele_de(nom, nom_marque)[0], nom_marque)
            if modele in modeles[nom_marque]:
                trouve.setdefault(cle(nom_marque, modele), url)
                continue
            # sinon : peut-etre un modele d'une marque officielle range sous cette marque (« GWM Haval Jolion »)
        # marque officielle : memes mots
        for marque in officielles:
            if marque not in modeles or not re.search(r"(?<![\w-])" + re.escape(marque) + r"(?![\w-])", nom, re.I):
                continue
            jc = jetons(nom, noms_marques)
            populaire = "populaire" in jc
            for modele in modeles[marque]:
                jm = jetons(modele, noms_marques)
                if jm and jm == jc and populaire == ("populaire" in jm):
                    trouve.setdefault(cle(marque, modele), url)
    return trouve


# ------------------------------------------------------- 2) Wikimedia Commons
REFUS_FICHIER = re.compile(
    r"interior|innenraum|interieur|int[ée]rieur|cockpit|dashboard|armaturen|engine|motor(?:raum)?\b|\brear\b|heck|\bback\b"
    r"|logo|wordmark|emblem|badge|wheel|felge|\brim\b|seat|sitz|trunk|kofferraum|boot\b|covered|press|conference|detail"
    r"|crash|model car|modell|toy|diecast|1[:_]\d+|concept|prototype|police|polizei|taxi|race|rally|tail|light|lamp"
    r"|steering|lenkrad|grille|key\b|screen|display|charging port|ladeanschluss|\bside\b|seite|top view|aerial", re.I)


def _nom_fichier(titre):
    return re.sub(r"\.(jpe?g|png|webp)$", "", titre, flags=re.I)


def candidats_categorie(page, mots):
    """Galerie d'une categorie Commons -> [(score, titre, vignette)] des photos qui portent TOUS les mots du modele."""
    out = []
    for bloc in re.findall(r'<li class="gallerybox".*?</li>', page or "", re.S):
        a = re.search(r'href="/wiki/(File:[^"]+)"', bloc)
        img = re.search(r'<img[^>]*src="([^"]+)"[^>]*data-file-width="(\d+)" data-file-height="(\d+)"', bloc)
        if not a or not img:
            continue
        titre = urllib.parse.unquote(_html.unescape(a.group(1)))
        if not re.search(r"\.(jpe?g|png|webp)$", titre, re.I):
            continue
        nom = _nom_fichier(titre[5:]).replace("_", " ")
        if REFUS_FICHIER.search(nom):
            continue
        if not mots <= jetons(nom):
            continue
        w, h = int(img.group(2)), int(img.group(3))
        if w < 1000 or w < h * 1.15:
            continue
        annees = [int(y) for y in re.findall(r"(?<!\d)(20[0-3]\d)(?!\d)", nom)]
        an = max(annees) if annees else 0
        score = (an - 2000 if an else 0) + (6 if re.search(r"front|vorne|frontansicht|\bf\b|avant", nom, re.I) else 0) \
            + (1 if re.search(r"facelift", nom, re.I) else 0) - (25 if an and an < 2016 else 0)
        vignette = _html.unescape(img.group(1)).split("?")[0]
        vignette = re.sub(r"/\d+px-", f"/{LARGEUR_WIKI}px-", vignette)
        out.append((score, titre, vignette))
    out.sort(key=lambda x: -x[0])
    return out


def sous_categories(page, mots):
    """Sous-categories dont le nom porte tous les mots du modele, la plus recente d'abord (annee ou ordre de la page)."""
    noms = []
    for c in re.findall(r'<a [^>]*href="/wiki/(Category:[^"#]+)"', page or ""):
        c = urllib.parse.unquote(_html.unescape(c))
        n = c[9:].replace("_", " ")
        if c not in noms and mots <= jetons(n) and not REFUS_FICHIER.search(n):
            noms.append(c)
    annee = lambda c: max([int(y) for y in re.findall(r"(?<!\d)(20[0-3]\d)(?!\d)", c)] or [0])
    return sorted(noms[1:] if noms else [], key=annee, reverse=True)


def credit_fichier(page, titre):
    """Page File: -> credit {auteur, licence, licence_url, page} ou None si la licence n'est pas libre / illisible."""
    def span(nom):
        m = re.search(r'class="licensetpl(?:_|&#95;)' + nom + r'"[^>]*>(.*?)</span>', page or "", re.S)
        return texte(m.group(1)) if m else ""
    licence = span("short")
    if not licence or not LICENCES_LIBRES.search(licence) or re.search(r"\bnc\b|\bnd\b|non.?commercial", licence, re.I):
        return None
    auteur = span("attr")
    if not auteur:
        m = re.search(r'id="fileinfotpl(?:_|&#95;)aut"[^>]*>.*?</td>\s*<td[^>]*>(.*?)</td>', page or "", re.S)
        auteur = texte(m.group(1)) if m else ""
    auteur = re.sub(r"\s+", " ", auteur).strip()[:120]
    if not auteur:
        return None
    lien = span("link")
    credit = {"auteur": auteur, "licence": licence.strip(), "lien": f"{COMMONS}/wiki/{urllib.parse.quote(titre.replace(' ', '_'), safe=':')}"}
    if lien.startswith("http"):
        credit["licence_url"] = lien
    return credit


NOMS_COMMONS = {"GWM": "Great Wall", "Mercedes": "Mercedes-Benz", "Omoda Jaecoo": "Omoda", "Lynk & Co": "Lynk & Co"}


def photo_commons(marque, modele, lect, journal=print):
    """Une photo libre du MODELE sur Commons (categorie « Marque Modele », puis sa sous-categorie la plus recente).
    Renvoie {"photo", "photo_credit"} ou None. Au plus 3 pages lues."""
    mots = jetons(modele) - {"populaire", "hybride", "electrique", "rechargeable", "berline"}
    if not mots:
        return None
    base = " ".join(w for w in modele.split() if jetons(w) & mots)
    nom_marque = NOMS_COMMONS.get(marque, marque)
    cat = f"Category:{nom_marque} {base}".replace(" ", "_")
    page = lect.page(f"{COMMONS}/wiki/{urllib.parse.quote(cat, safe=':')}", "commons", MAX_PAGES_COMMONS)
    if not page:
        return None
    cands = candidats_categorie(page, mots)
    if not cands:
        subs = sous_categories(page, mots)
        if subs:
            page = lect.page(f"{COMMONS}/wiki/{urllib.parse.quote(subs[0], safe=':')}", "commons", MAX_PAGES_COMMONS)
            cands = candidats_categorie(page, mots)
    for score, titre, vignette in cands[:1]:
        fichier = lect.page(f"{COMMONS}/wiki/{urllib.parse.quote(titre.replace(' ', '_'), safe=':')}", "commons", MAX_PAGES_COMMONS)
        credit = credit_fichier(fichier, titre)
        if credit:
            return {"photo": vignette, "photo_credit": credit}
        journal(f"Commons {marque} {modele} : {titre} sans licence libre lisible -> rien")
    return None


# ------------------------------------------------------------------- ensemble
def ajouter_photos(doc, journal=print, lect=None, anciennes=None, commons=True, catalogue=True):
    """Remplit doc["photos"] : catalogue d'abord, Commons pour le reste, rien sinon. Arret net sur blocage
    (on garde ce qui est deja trouve, et on le dit). anciennes = doc["photos"] d'avant (photo Commons reprise sans relire)."""
    lect = lect or Lecteur(journal)
    versions = doc.get("versions") or []
    modeles = list(dict.fromkeys(cle(v["marque"], v["modele"]) for v in versions))
    anciennes = anciennes or {}
    photos = {}
    if "versions" in anciennes:  # un ancien neuf.json entier
        anciennes = lues(anciennes)
    try:
        if catalogue:
            cat = photos_catalogue(versions, lect, journal)
        else:  # photos du catalogue deja verifiees reprises telles quelles (seul Commons est lu)
            cat = {}
            photos.update({k: p for k, p in anciennes.items() if k in modeles and "photo_credit" not in p})
        for k in modeles:
            if k in cat:
                ok, raison = lect.verifier_image(cat[k])
                if ok:
                    photos[k] = {"photo": cat[k]}
                else:
                    journal(f"photo ecartee {k} : {raison}")
        if commons:
            for k in modeles:
                if k in photos:
                    continue
                vieille = anciennes.get(k)
                if vieille and vieille.get("photo_credit"):
                    p = vieille
                else:
                    marque, modele = k.split("|", 1)
                    try:
                        p = photo_commons(marque, modele, lect, journal)
                    except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
                        journal(f"PANNE Commons {k} : {e}")
                        p = None
                if p:
                    ok, raison = lect.verifier_image(p["photo"])
                    if ok:
                        photos[k] = p
                    else:
                        journal(f"photo Commons ecartee {k} : {raison}")
    except Bloque as e:
        journal(f"ARRET photos : {e} (rien n'est contourne ; {len(photos)} photos gardees)")
    except Limite as e:
        journal(f"ARRET photos : {e} ({len(photos)} photos gardees)")
    poser(doc, photos)
    nb_cat = sum(1 for p in photos.values() if "photo_credit" not in p)
    nb_wiki = len(photos) - nb_cat
    journal(f"photos : {len(modeles)} modeles -> catalogue {nb_cat}, Wikimedia {nb_wiki}, aucune {len(modeles) - len(photos)}"
            f" ; lectures {json.dumps(lect.compte)}")
    return doc


def lues(doc):
    """Photos deja posees dans un neuf.json -> {cle: {"photo", "photo_credit"?}} (aussi l'ancienne cle de premier niveau "photos")."""
    out = dict((doc or {}).get("photos") or {})
    for v in (doc or {}).get("versions") or []:
        if v.get("photo"):
            out.setdefault(cle(v["marque"], v["modele"]), {c: v[c] for c in ("photo", "photo_credit") if c in v})
    return out


def poser(doc, photos):
    """Pose "photo" (et "photo_credit" pour Wikimedia) sur CHAQUE version du modele : c'est la que la page (assets/neuf.js,
    photoModele) les lit. Meme photo pour toutes les versions d'un modele (la source n'en a qu'une par modele)."""
    doc.pop("photos", None)
    for v in doc.get("versions") or []:
        v.pop("photo", None)
        v.pop("photo_credit", None)
        p = photos.get(cle(v["marque"], v["modele"]))
        if p:
            v["photo"] = p["photo"]
            if p.get("photo_credit"):
                v["photo_credit"] = p["photo_credit"]
    return doc
