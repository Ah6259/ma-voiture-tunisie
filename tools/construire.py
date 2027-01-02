# -*- coding: utf-8 -*-
"""Fabrique les pages du site. UNE ADRESSE PAR LANGUE (21/11/2026, règle commune § 8 point 9 ; même méthode qu'Outils pratiques
et Code de la route) : chaque page existe en français à son adresse (<chemin>/index.html) ET en arabe (ar/<chemin>/index.html).

Sources (bilingues : spans data-l="fr" / data-l="ar", écrites à la main) :
  - tools/gabarits/<page>.html : lignes « clé: valeur » (titre, description, og_titre, og_description, tete, scripts, corps, faq),
    puis « --- », puis le contenu de <body> (sans l'en-tête ni le pied, ajoutés par assets/page.js) ; « __ » = sous-dossier ;
  - tools/sources/echeances.html : la page « Mes échéances » (/echeances/), page entière écrite à la main (c'était l'accueil jusqu'au
    03/12/2026 : l'accueil est maintenant la page des annonces, gabarit tools/gabarits/accueil.html, décision d'Ahmed) ;
  - tools/textes-ar.json        : titre, description et titre de partage ARABES de chaque page (clé = chemin, "" = accueil).
Ce programme écrit, pour chaque page :
  - <chemin>/index.html     : français seul (textes arabes retirés), lang="fr", data-langue-fixe="fr", data-autre-langue ;
  - ar/<chemin>/index.html  : arabe seul, lang="ar" dir="rtl", titre / description / canonical / og:url / og:locale arabes,
                              fichiers communs (style, scripts, images, données) pris à la racine, pages dans ar/ ;
  - hreflang fr / ar / x-default (= français) réciproques sur les deux ; sitemap.xml (FR + AR + video/) ;
  - tools/modele-video.html : la page « Comment fonctionne le site ? » BILINGUE, modèle de tools/page_video.mjs (video/ garde une
    seule adresse, ?lang=ar) ; la version ?v= de video/index.html est aussi remplacée (UNE version pour tout le site).
  python tools/construire.py             → écrit tout
  python tools/construire.py --verifier  → n'écrit rien ; code 1 si une page fabriquée n'est pas à jour (robot « tests »)
Ne JAMAIS modifier <chemin>/index.html ni ar/ à la main : modifier la source puis construire."""
import html as H, json, os, re, sys

ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.dirname(ICI)
# Textes COMMUNS du parcours d'achat (30/11/2026, Ahmed : « tous les sites ont la même chose ») : dans les sources, chaque texte commun
# (bouton « J'ai payé : envoyer la capture du reçu », « Sans capture… », numéro de commande, filet, « Nouvelle commande », étapes du
# paiement…) est un <span data-l="…" data-pc="clé"> ; la construction y écrit le texte du module commun (assets/pass-commun.js, bloc
# PARCOURS) : changer un texte = le module, jamais les sources (tools/pass_commun_textes.py, copie du module de projets-ahmed).
sys.path.insert(0, os.path.join(RACINE, "tools"))
import pass_commun_textes as PCT  # noqa: E402
PARCOURS = PCT.lire(os.path.join(RACINE, "assets", "pass-commun.js"))
# Étape de paiement COMMUNE (30/11/2026, règle § 74) : chaque <div class="paie" data-paie="…"> des sources est REFAITE d'après le module
# (bloc PAIEMENT de assets/pass-commun.js) ; seuls le montant et le motif « avant commande » viennent des sources.
PAIEMENT = PCT.lire_paiement(os.path.join(RACINE, "assets", "pass-commun.js"))
VERSION = "20270102a"           # à changer à chaque modification des fichiers assets/ (le test vérifie une seule version)
BASE = "https://voiture.clicvia.com/"
sys.path.insert(0, ICI)
import lastmod  # noqa: E402  (dates honnêtes du plan du site, 25/11/2026)
import blocs_vo as BV  # noqa: E402  (annonces, marché, neuf, pièces : HTML lisible par Google, 02/12/2026)
MEMOIRE = "donnees/lastmod.json"
HORS_PLAN = {"annonce/"}           # page d'une annonce déposée (noindex) : jamais dans le plan du site
CSP = ("default-src 'self'; script-src 'self' https://gc.zgo.at; style-src 'self' 'unsafe-inline'; "
       "font-src 'self'; img-src 'self' data: https://prix-eaux-tunisie.goatcounter.com https://www.tayara.tn https://cdn.tayara.tn https://www.affare.tn https://catalogue.automobile.tn https://upload.wikimedia.org https://photos.clicvia.com; "
       "connect-src 'self' https://prix-eaux-tunisie.goatcounter.com https://pass-compteur.clicvia.com https://formspree.io https://api-email.clicvia.com https://photos.clicvia.com; object-src 'none'; base-uri 'self'; "
       "form-action 'self' https://formspree.io")


# « csp: carte » dans un gabarit (27/12/2026, page deposer/) : la carte où l'on montre le lieu (Leaflet + OpenStreetMap), aperçus des photos choisies
CSP_CARTE = (CSP.replace("script-src 'self'", "script-src 'self' https://cdnjs.cloudflare.com").replace("style-src 'self'", "style-src 'self' https://cdnjs.cloudflare.com")
             .replace("img-src 'self' data:", "img-src 'self' data: blob: https://tile.openstreetmap.org https://cdnjs.cloudflare.com"))


def titre_seo(t, maxi=70):
    """Titre Google <= 70 caractères : le suffixe « | Auto Moto Tunisie » saute s'il dépasse, puis coupe à un séparateur (règle commune SEO)."""
    t = " ".join(t.split())
    if len(t) <= maxi:
        return t
    base = t.split(" | ")[0].strip()
    if len(base) <= maxi:
        return base
    for sep in (" : ", " — ", " (", ", "):
        i = base.rfind(sep, 0, maxi)
        if i > 20:
            return base[:i].rstrip(" ,:—(")
    return base[:maxi].rsplit(" ", 1)[0].rstrip(" ,:—(")   # LANGUES.LIENS (10/12/2026) : coupe au mot, jamais « … »


def desc_seo(d, maxi=155):
    """Description <= 155 caractères (LANGUES.LIENS 10/12/2026 : au-delà, Bing coupe ou réécrit), coupée en fin de phrase, sinon au mot."""
    d = " ".join(d.split())
    if len(d) <= maxi:
        return d
    i = max(d.rfind(". ", 0, maxi), d.rfind(" ? ", 0, maxi), d.rfind(" ! ", 0, maxi))
    if i > 40:
        return d[:i + 1].strip()
    return d[:maxi].rsplit(" ", 1)[0].rstrip(" ,;:—(")


def lire_gabarit(chemin):
    texte = open(chemin, encoding="utf-8").read()
    tete, corps = texte.split("\n---\n", 1)
    meta = {}
    for ligne in tete.splitlines():
        if ":" in ligne and not ligne.startswith("#"):
            k, v = ligne.split(":", 1)
            meta[k.strip()] = v.strip()
    return meta, corps


def meta_nb():
    """03/12/2026 (Ahmed) : nombre d'annonces lues cette nuit, montré dans l'en-tête de chaque page (assets/page.js)."""
    try:
        n = int(json.load(open(os.path.join(RACINE, "donnees", "marche.json"), encoding="utf-8")).get("total") or 0)
    except (OSError, ValueError, TypeError):
        n = 0
    return chr(10) + f'<meta name="nb-annonces" content="{n}">' if n else ""


def page(chemin_page, meta, corps):
    profondeur = chemin_page.count("/")
    r = "../" * profondeur
    # en-tête : règles, page commune (+ « tete », ex. pass.js) ; bas de page : les scripts propres à la page (« scripts »)
    tete = ["regles.js", "page.js"] + [s.strip() for s in meta.get("tete", "").split(",") if s.strip()]
    bas = [s.strip() for s in meta.get("scripts", "").split(",") if s.strip()]
    faq = ""
    if meta.get("faq"):
        q = json.load(open(os.path.join(ICI, "gabarits", meta["faq"]), encoding="utf-8"))
        faq = ('<script type="application/ld+json">\n' + json.dumps({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": a, "acceptedAnswer": {"@type": "Answer", "text": b}} for a, b in q]}, ensure_ascii=False) + "\n</script>\n")
    if chemin_page == "index.html":                       # accueil : WebSite + éditeur Clicvia (repris de l'ancien accueil, 03/12/2026)
        faq = ('<script type="application/ld+json">' + chr(10) + open(os.path.join(ICI, "gabarits", "accueil-site.jsonld"), encoding="utf-8").read().strip()
               + chr(10) + "</script>" + chr(10)) + faq
    attr_corps = (" " + meta["corps"]) if meta.get("corps") else ""
    robots = '<meta name="robots" content="noai, noimageai">' if meta.get("index", "oui") == "oui" else '<meta name="robots" content="noindex, noai, noimageai">'
    return f"""<!doctype html>
<html lang="fr" dir="ltr" translate="no" data-racine="{r}">
<head>
<meta charset="utf-8">
<meta name="google" content="notranslate">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{CSP_CARTE if meta.get('csp') == 'carte' else CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
{robots}{meta_nb()}
<title>{titre_seo(meta['titre'])}</title>
<meta name="description" content="{desc_seo(meta['description'])}">
<link rel="canonical" href="{BASE}{chemin_page.rsplit('index.html', 1)[0]}">
<link rel="icon" href="{r}assets/logo.svg" type="image/svg+xml">
<link rel="manifest" href="{r}manifest.webmanifest">
<link rel="apple-touch-icon" href="{r}assets/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Auto Moto">
<meta name="theme-color" content="#2B3990">
<meta property="og:title" content="{meta.get('og_titre', meta['titre'])}">
<meta property="og:description" content="{meta.get('og_description', meta['description'])}">
<meta property="og:image" content="{BASE}assets/og-image-v4.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{BASE}assets/og-image-v4.jpg">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Auto Moto Tunisie">
<meta property="og:url" content="{BASE}{chemin_page.rsplit('index.html', 1)[0]}">
<link rel="preload" href="{r}assets/clicvia-ds/fonts/figtree-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{r}assets/clicvia-ds/clicvia-ds.css?v={VERSION}">
<link rel="stylesheet" href="{r}assets/style.css?v={VERSION}"><script defer src="{r}assets/clicvia-ds/theme.js?v={VERSION}"></script>{"".join(chr(10) + f'<link rel="stylesheet" href="{r}assets/{c.strip()}?v={VERSION}">' for c in meta.get("css", "").split(",") if c.strip())}
{faq}{chr(10).join(f'<script src="{r}assets/{s}?v={VERSION}"></script>' for s in tete)}
</head>
<body{attr_corps}>
<header class="entete" id="entete"></header>
{corps.strip()}
<footer id="pied" class="ds-pied"></footer>
{"".join(f'<script src="{r}assets/{s}?v={VERSION}"></script>' + chr(10) for s in bas)}<script data-goatcounter="https://prix-eaux-tunisie.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>
</body>
</html>
"""


# ---------------------------------------------------------------------------------------------------------------
# UNE ADRESSE PAR LANGUE : page bilingue -> page française seule + page arabe seule (ar/…)
# ---------------------------------------------------------------------------------------------------------------
NOM_AR = "أوتو موتو تونس"
BALISE = re.compile(r"<(/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*?)(/?)>", re.S)
VIDES = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
HTML_SOURCE = re.compile(r'<html lang="fr" dir="ltr" translate="no" data-racine="([^"]*)">')
# textes d'attributs écrits seulement en français dans les sources (bloc commun « Paiement ») : leur arabe sur la page arabe
ATTRIBUTS_AR = {
    'title="Voir comment faire" aria-label="Voir comment faire"': 'title="كيف أقوم بذلك؟" aria-label="كيف أقوم بذلك؟"',
    'alt="Exemple D17 : Transfert rapide, numéro 24 321 390, montant, Envoyer"': 'alt="مثال D17: التحويل السريع، الرقم 24 321 390، المبلغ، إرسال"',
    'alt="Exemple IZI : Transfert, montant, numéro 24 321 390, Suivant"': 'alt="مثال IZI: تحويل، المبلغ، الرقم 24 321 390، التالي"',
}


def retirer_langue(texte, autre):
    """Enlève chaque élément data-l="<autre>" (et tout ce qu'il contient)."""
    sortie, i, saut = [], 0, 0
    for m in BALISE.finditer(texte):
        if m.start() < max(i, saut):
            continue
        ferme, nom, attrs = m.group(1), m.group(2).lower(), m.group(3)
        if nom in ("script", "style") and not ferme:          # jamais de balise cherchée dans un script ou un style
            fin = texte.find(f"</{nom}", m.end())
            saut = len(texte) if fin < 0 else fin
            continue
        if ferme or f'data-l="{autre}"' not in attrs:
            continue
        sortie.append(texte[i:m.start()])
        if nom in VIDES or m.group(4):
            i = m.end()
            continue
        prof, j = 1, len(texte)                               # fin de l'élément : même nom de balise, en comptant l'imbrication
        for n in BALISE.finditer(texte, m.end()):
            if n.group(2).lower() != nom or n.group(4):
                continue
            prof += -1 if n.group(1) else 1
            if prof == 0:
                j = n.end()
                break
        i = j
    sortie.append(texte[i:])
    return re.sub(r"\n[ \t]*\n([ \t]*\n)+", "\n\n", "".join(sortie))


def _resoudre(chemin, rel):
    parts = [x for x in chemin.split("/") if x]
    for x in rel.split("/"):
        if x in ("", "."):
            continue
        if x == "..":
            if parts:
                parts.pop()
        else:
            parts.append(x)
    return "/".join(parts) + ("/" if parts and (rel.endswith("/") or rel in ("", ".", "..")) else "")


def _plus_un_niveau(url, chemin, miroir):
    """Adresse relative vue depuis la page arabe (un dossier plus bas) : une page qui existe aussi en arabe reste dans ar/ ;
    tout le reste (style, scripts, images, données, video/) est pris à la racine du site."""
    if not url or re.match(r"^([a-z][a-z0-9+.-]*:|//|/|#|\?)", url, re.I):
        return url
    p = url.split("#")[0].split("?")[0]
    if p == "" or p.endswith("/") or p in (".", ".."):
        if _resoudre(chemin, p) in miroir:
            return url
    return "../" + url


def _reecrire_liens(texte, chemin, miroir):
    def attr(m):
        return f'{m.group(1)}="{_plus_un_niveau(m.group(2), chemin, miroir)}"'
    return re.sub(r'\b(href|src|action|poster)="([^"]*)"', attr, texte)


def tete_langues(chemin, L):
    """LANGUES.LIENS (10/12/2026) : Bing lit d'abord <meta http-equiv="content-language"> et <html lang> (hreflang = indice faible)."""
    fr, ar = BASE + chemin, BASE + "ar/" + chemin
    return (f'<meta http-equiv="content-language" content="{L}">\n<link rel="alternate" hreflang="fr" href="{fr}">\n<link rel="alternate" hreflang="ar" href="{ar}">\n'
            f'<link rel="alternate" hreflang="x-default" href="{fr}">')


def lien_autre_langue(page, chemin, L, vers):
    """LANGUES.LIENS (10/12/2026, même solution que Documents) : lien VISIBLE et lisible SANS script vers la même page dans l'autre
    langue (avant, seul le bouton de langue fabriqué par assets/page.js y menait : Bing montrait la page arabe aux recherches
    françaises). Texte dans la langue de la page (§ 73), placé juste avant le pied de page."""
    if '<footer id="pied" class="ds-pied">' not in page:
        raise SystemExit(f"ÉCHEC - {chemin or 'accueil'} : <footer id=\"pied\" class=\"ds-pied\"> attendu (lien vers l'autre langue)")
    hl, txt = ("fr", "هذه الصفحة بالفرنسية") if L == "ar" else ("ar", "Cette page en arabe")
    return page.replace('<footer id="pied" class="ds-pied">', f'<p class="autre-langue wrap"><a href="{vers or "./"}" hreflang="{hl}" rel="alternate">{txt}</a></p>\n<footer id="pied" class="ds-pied">', 1)


# § 73 (16/12/2026, robot liens-sites de projets-ahmed) : un lien vers un AUTRE de nos sites = même langue que la page.
# Documents : arabe à la racine, français sous /fr/ ; les autres : arabe sous /ar/ ; annuaires : accueil, gouvernorats, métiers seulement.
_AR_SOUS_AR = {"clicvia.com", "immobilier.clicvia.com", "prix-eau.clicvia.com", "hygiene.clicvia.com", "concours.clicvia.com",
               "appels-offres.clicvia.com", "tendances.clicvia.com", "code.clicvia.com", "outils.clicvia.com", "voiture.clicvia.com",
               "comptes.clicvia.com", "eau.clicvia.com"}
_ANNUAIRES = {"pros.clicvia.com", "auto-ecoles.clicvia.com", "avocats.clicvia.com", "comptables.clicvia.com", "mariage.clicvia.com",
              "entreprises.clicvia.com"}


def lien_langue(url, langue, ici=""):
    import re as _re
    import urllib.parse as _up
    u = _up.urlsplit(url)
    if u.scheme != "https" or u.netloc == ici or u.query:
        return url
    p = u.path or "/"
    a, f = p.startswith("/ar/"), p.startswith("/fr/")
    if u.netloc == "documents.clicvia.com":
        if langue == "fr" and not f:
            p = "/fr" + (p[3:] if a else p)
        elif langue == "ar" and f:
            p = p[3:] or "/"
    elif u.netloc in _AR_SOUS_AR or (u.netloc in _ANNUAIRES and _re.match(r"^/(?:ar/)?(?:(?:gouvernorat|metier|chiffres)/.*)?$", p)):
        if langue == "ar" and not a:
            p = "/ar" + p
        elif langue == "fr" and a:
            p = p[3:] or "/"
    else:
        return url
    return _up.urlunsplit((u.scheme, u.netloc, p, "", u.fragment))


def liens_meme_langue(page, langue, ici=""):
    import re as _re
    return _re.sub(r'(<a\b[^>]*?\shref=")(https://[^"]+)"', lambda m: m.group(1) + lien_langue(m.group(2), langue, ici) + '"', page)


def versions(source, chemin, miroir, textes):
    """source = page bilingue ; chemin = "" (accueil), "vignette/", "pass/conditions/"… Renvoie (française, arabe)."""
    m = HTML_SOURCE.search(source)
    if not m:
        raise SystemExit(f"ÉCHEC - {chemin or 'accueil'} : balise <html lang=\"fr\" dir=\"ltr\" translate=\"no\" data-racine=…> attendue")
    racine = m.group(1)  # page bilingue
    source = PCT.remplir_paiement(source, PARCOURS, PAIEMENT)   # étape de paiement commune (module commun, § 74)
    source = PCT.remplir(source, PARCOURS)                # textes communs du parcours d'achat (module commun)
    tx = textes.get(chemin) or {}
    titre_ar, desc_ar = tx.get("titre", "").strip(), tx.get("description", "").strip()
    if not titre_ar or not desc_ar:
        raise SystemExit(f"ÉCHEC - {chemin or 'accueil'} : titre ou description arabe manquant dans tools/textes-ar.json")
    vers_ar = racine + "ar/" + chemin                    # bouton de langue : adresse relative de l'autre version
    vers_fr = "../" + racine + chemin

    fr = retirer_langue(source, "ar")
    fr = fr.replace(m.group(0), f'<html lang="fr" dir="ltr" translate="no" data-racine="{racine}" data-langue-fixe="fr" data-autre-langue="{vers_ar}" class="ds">', 1)
    fr = fr.replace('<link rel="canonical"', tete_langues(chemin, "fr") + '\n<link rel="canonical"', 1)
    fr = lien_autre_langue(fr, chemin, "fr", vers_ar)
    fr = liens_meme_langue(fr, "fr", "voiture.clicvia.com")
    # LANGUES.LIENS (10/12/2026) : titre français <= 60 et description <= 155, sans « … »
    fr = re.sub(r"<title>(.*?)</title>", lambda x: f"<title>{titre_seo(x.group(1), 60)}</title>", fr, count=1, flags=re.S)
    fr = re.sub(r'<meta name="description" content="([^"]*)">', lambda x: f'<meta name="description" content="{desc_seo(x.group(1), 155)}">', fr, count=1)
    fr = re.sub(r'(<meta property="og:url" content="[^"]*">)', r'\1\n<meta property="og:locale" content="fr_FR">\n<meta property="og:locale:alternate" content="ar_AR">', fr, count=1)

    ar = retirer_langue(source, "fr")
    ar = _reecrire_liens(ar, chemin, miroir)
    ar = liens_meme_langue(ar, "ar", "voiture.clicvia.com")
    # textes des photos, des cases et des listes en arabe dès le serveur (assets/page.js les garde ensuite)
    ar = re.sub(r'\balt="[^"]*"([^>]*?\sdata-alt-ar="([^"]*)")', r'alt="\2"\1', ar)
    ar = re.sub(r'(<option\b[^>]*\sdata-ar="([^"]*)"[^>]*>)[^<]*(</option>)', r'\1\2\3', ar)
    ar = re.sub(r'(<(?:input|textarea)\b[^>]*\sdata-ph-ar="([^"]*)")', r'\1 placeholder="\2"', ar)
    # 02/12/2026 (pages des annonces) : aria-label et placeholder arabes tirés de data-aria-ar / data-placeholder-ar
    ar = re.sub(r'\baria-label="[^"]*"([^>]*?\sdata-aria-ar="([^"]*)")', r'aria-label="\2"\1', ar)
    ar = re.sub(r'\bplaceholder="[^"]*"([^>]*?\sdata-placeholder-ar="([^"]*)")', r'placeholder="\2"\1', ar)
    for a, b in ATTRIBUTS_AR.items():
        ar = ar.replace(a, b)
    ar = ar.replace(m.group(0), f'<html lang="ar" dir="rtl" translate="no" data-racine="../{racine}" data-site="{racine}" data-langue-fixe="ar" data-autre-langue="{vers_fr}" class="ds">', 1)
    # clicvia-ds (§ 91, lot 3) : la page arabe précharge la police arabe commune (Noto Kufi Arabic), pas Figtree
    ar = ar.replace("assets/clicvia-ds/fonts/figtree-latin.woff2", "assets/clicvia-ds/fonts/noto-kufi-arabic.woff2", 1)
    url_ar = BASE + "ar/" + chemin
    t, d = H.escape(titre_seo(titre_ar), quote=False), H.escape(desc_seo(desc_ar))
    og_t = H.escape(tx.get("og_titre") or titre_ar.split(" | ")[0])
    ar = re.sub(r'<link rel="canonical" href="[^"]*">', lambda x: tete_langues(chemin, "ar") + f'\n<link rel="canonical" href="{url_ar}">', ar, count=1)
    ar = lien_autre_langue(ar, chemin, "ar", vers_fr)
    ar = re.sub(r'<meta property="og:url" content="[^"]*">',
                lambda x: f'<meta property="og:url" content="{url_ar}">\n<meta property="og:locale" content="ar_AR">\n<meta property="og:locale:alternate" content="fr_FR">', ar, count=1)
    ar = re.sub(r'<script type="application/ld\+json">.*?</script>\n?', "", ar, flags=re.S)   # FAQ Google écrite en français
    ar = re.sub(r"<title>.*?</title>", lambda x: f"<title>{t}</title>", ar, count=1, flags=re.S)
    ar = re.sub(r'<meta name="description" content="[^"]*">', lambda x: f'<meta name="description" content="{d}">', ar, count=1)
    ar = re.sub(r'<meta property="og:title" content="[^"]*">', lambda x: f'<meta property="og:title" content="{og_t}">', ar, count=1)
    ar = re.sub(r'<meta property="og:description" content="[^"]*">', lambda x: f'<meta property="og:description" content="{d}">', ar, count=1)
    ar = ar.replace('<meta name="apple-mobile-web-app-title" content="Auto Moto">', '<meta name="apple-mobile-web-app-title" content="أوتو موتو">', 1)
    ar = ar.replace('<meta property="og:site_name" content="Auto Moto Tunisie">', '<meta property="og:site_name" content="أوتو موتو تونس">', 1)
    return fr, ar


def source_echeances():
    """La page « Mes échéances » bilingue écrite à la main, avec la version ?v= du site (la source elle-même est remise à jour par main())."""
    return re.sub(r"\?v=\d{8}[a-z]", "?v=" + VERSION, open(os.path.join(ICI, "sources", "echeances.html"), encoding="utf-8").read())


def sources_bilingues():
    """{chemin: page bilingue} : « Mes échéances » (tools/sources/echeances.html) et chaque gabarit (accueil.html = l'accueil "")."""
    pages = {"echeances/": source_echeances()}
    dossier = os.path.join(ICI, "gabarits")
    for nom in sorted(os.listdir(dossier)):
        if nom.endswith(".html"):
            meta, corps = lire_gabarit(os.path.join(dossier, nom))
            chemin = "" if nom == "accueil.html" else nom[:-5].replace("__", "/") + "/"   # « pass__conditions.html » → pass/conditions/
            corps = BV.remplir(corps, "../" * chemin.count("/"))   # blocs de données (VO, 02/12/2026 : tools/blocs_vo.py)
            pages[chemin] = page(chemin + "index.html", meta, corps)
    return pages


# ANCIENNES ADRESSES (01/01/2027) : /annonces/ a existé avant que les annonces deviennent l'accueil (03/12/2026) ; des visiteurs y tombaient
# encore sur « Page introuvable ». Petite page légère, noindex, hors du plan du site, qui mène tout de suite à la bonne page.
ANCIENNES = {"annonces/": ("", "Les annonces sont sur l’accueil", "الإعلانات في الصفحة الرئيسية")}       # ancienne adresse : (nouvelle, FR, AR)


def page_ancienne(ancienne, ar):
    nouvelle, texte_fr, texte_ar = ANCIENNES[ancienne]
    vers, r = "../" * ancienne.count("/") + nouvelle, "../" * (ancienne.count("/") + (1 if ar else 0))
    texte, nom = (texte_ar, "أوتو موتو تونس") if ar else (texte_fr, "Auto Moto Tunisie")
    return f"""<!doctype html>
<html lang="{'ar' if ar else 'fr'}" dir="{'rtl' if ar else 'ltr'}" translate="no">
<head>
<meta charset="utf-8">
<meta name="google" content="notranslate">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, follow, noai, noimageai">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>{texte} | {nom}</title>
<script src="{r}assets/ancienne-adresse.js?v={VERSION}"></script>
<meta http-equiv="refresh" content="0;url={vers}">
</head>
<body>
<p><a href="{vers}">{texte}</a></p>
</body>
</html>
"""


def fabriquer():
    """Renvoie ({fichier relatif: contenu}, chemins) de toutes les pages fabriquées."""
    bilingues = sources_bilingues()
    chemins = sorted(bilingues)
    miroir = set(chemins)
    textes = json.load(open(os.path.join(ICI, "textes-ar.json"), encoding="utf-8"))
    fichiers = {}
    for c in chemins:
        fr, ar = versions(bilingues[c], c, miroir, textes)
        fichiers[c + "index.html"] = fr
        fichiers["ar/" + c + "index.html"] = ar
    for a in ANCIENNES:
        fichiers[a + "index.html"], fichiers["ar/" + a + "index.html"] = page_ancienne(a, False), page_ancienne(a, True)
    fichiers["tools/sources/echeances.html"] = bilingues["echeances/"]   # même version ?v= dans la source de « Mes échéances »
    fichiers["tools/modele-video.html"] = bilingues["a-propos/"]    # modèle de tools/page_video.mjs (page bilingue)
    video = lire("video/index.html")
    if video is not None:
        fichiers["video/index.html"] = re.sub(r"\?v=\d{8}[a-z]", "?v=" + VERSION, video)
    return fichiers, chemins


def lire(rel):
    p = os.path.join(RACINE, rel)
    return open(p, encoding="utf-8").read() if os.path.exists(p) else None


def sitemap(chemins, anciennes_dates, changes, aujourd_hui):
    """LANGUES.LIENS (10/12/2026) : chaque page bilingue porte ses xhtml:link fr / ar / x-default (mêmes adresses que le <head>)."""
    lignes = []
    for c in chemins + ["ar/" + c for c in chemins] + ["video/"]:
        if c in HORS_PLAN or c[3:] in HORS_PLAN:
            continue
        loc = BASE + c
        date = aujourd_hui if (c in changes or not anciennes_dates.get(loc)) else anciennes_dates[loc]
        alt = ""
        if c != "video/":
            ch = c[3:] if c.startswith("ar/") else c
            alt = "".join(f'<xhtml:link rel="alternate" hreflang="{h}" href="{u}"/>'
                          for h, u in (("fr", BASE + ch), ("ar", BASE + "ar/" + ch), ("x-default", BASE + ch)))
        lignes.append(f"  <url><loc>{loc}</loc><lastmod>{date}</lastmod>{alt}</url>")
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
            'xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + "\n".join(lignes) + "\n</urlset>\n")


def main(argv):
    import datetime as dt
    fichiers, chemins = fabriquer()
    differents = [f for f, c in fichiers.items() if lire(f) != c]
    base = os.path.join(RACINE, "ar")
    orphelines = []                                      # page arabe sans source = à retirer (page supprimée)
    if os.path.isdir(base):
        for dossier, _, fs in os.walk(base):
            if "index.html" in fs:
                rel = "ar/" + os.path.relpath(os.path.join(dossier, "index.html"), base).replace(os.sep, "/")
                if rel not in fichiers:
                    orphelines.append(rel)
    sm = lire("sitemap.xml") or ""
    dates = {loc: d for loc, d in re.findall(r"<loc>([^<]+)</loc>(?:<lastmod>([^<]*)</lastmod>)?", sm)}
    pages_changees = {f[:-len("index.html")] for f in differents if f.endswith("index.html") and f != "video/index.html"}
    plan = sitemap(chemins, dates, pages_changees, dt.date.today().isoformat())
    if "--verifier" in argv:
        tous = chemins + ["ar/" + c for c in chemins] + ["video/"]
        tous = [c for c in tous if c not in HORS_PLAN and c[3:] not in HORS_PLAN]
        manque = differents + orphelines + ([] if all(dates.get(BASE + c) for c in tous) else ["sitemap.xml"])
        if not differents and lastmod.honnete(plan, RACINE, BASE, MEMOIRE, ecrire_memoire=False) != sm:
            manque.append("sitemap.xml (dates du dernier vrai changement)")
        if manque:
            print("ÉCHEC - pages fabriquées pas à jour (modifier tools/gabarits/ ou tools/sources/ puis lancer python tools/construire.py) : " + ", ".join(manque))
            return 1
        print(f"OK - {len(chemins) * 2} pages fabriquées à jour ({len(chemins)} en français + {len(chemins)} en arabe), version {VERSION}")
        return 0
    for f in differents:
        dest = os.path.join(RACINE, f)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        open(dest, "w", encoding="utf-8", newline="\n").write(fichiers[f])
    for f in orphelines:
        os.remove(os.path.join(RACINE, f))
    if os.path.isdir(base):
        for dossier, _, _ in sorted(os.walk(base), key=lambda x: -len(x[0])):
            if dossier != base and not os.listdir(dossier):
                os.rmdir(dossier)
    # plan Google du 25/11/2026 (B.2) : date du dernier VRAI changement du contenu (empreinte gardée dans donnees/lastmod.json,
    # outil commun tools/lastmod.py) ; un ?v= ou un menu changé ne change plus la date ; une page noindex sort du plan
    plan = lastmod.honnete(plan, RACINE, BASE, MEMOIRE)
    if plan != sm:
        open(os.path.join(RACINE, "sitemap.xml"), "w", encoding="utf-8", newline="\n").write(plan)
    print(f"{len(chemins)} page(s) : français + arabe (ar/) ; {len(differents)} fichier(s) refait(s) ; version {VERSION} ; plan du site à jour")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
