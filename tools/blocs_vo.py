# -*- coding: utf-8 -*-
"""Blocs de DONNÉES écrits dans les pages à la construction (VO, 02/12/2026) : le robot des annonces (robot/collecter.py) met à jour
donnees/*.json puis lance tools/construire.py ; les pages ont ainsi leurs chiffres EN CLAIR dans le HTML (lisibles par Google et les
IA, affichés sans attendre de script, règle § 60). Dans un gabarit : <!--BLOC:nom--> ; chaque bloc est bilingue (spans data-l).
Fonctions pures : un fichier absent ou vide donne un bloc honnête (« pas encore de données »), jamais un chiffre inventé."""
import html as H
import json
import os
import re
from urllib.parse import quote
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
sys.path.insert(0, os.path.join(RACINE, "robot"))
import vehicules as V  # noqa: E402
import prix_ia as IA  # noqa: E402

CAT_AR = {"voiture": "سيارات", "moto": "دراجات نارية", "utilitaire": "سيارات نفعية", "camion": "شاحنات", "bus": "حافلات",
          "camping": "عربات تخييم", "chantier": "آليات الأشغال", "agricole": "آليات فلاحية", "chariot": "رافعات", "piece": "قطع غيار"}
MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]
MOIS_AR = ["جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان", "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]


def L(fr, ar):
    return f'<span data-l="fr">{fr}</span><span data-l="ar">{ar}</span>'


def e(t):
    return H.escape(str(t if t is not None else ""), quote=True)


def nb(n):
    """12 345 avec espace insécable (français) ; l'arabe garde les chiffres sans espace (règle des messages en arabe)."""
    return f"{int(n):,}".replace(",", " ")


def dt_(n):
    return L(f"{nb(n)}&nbsp;DT", f"{int(n)}&nbsp;د")


def date_fr(iso):
    if not iso or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", iso):
        return L("—", "—")
    a, m, j = iso.split("-")
    return L(f"{int(j)} {MOIS[int(m) - 1]} {a}", f"{int(j)} {MOIS_AR[int(m) - 1]} {a}")


def charger(nom):
    try:
        return json.load(open(os.path.join(RACINE, "donnees", nom), encoding="utf-8"))
    except (OSError, ValueError):
        return None


def lignes(d):
    return [dict(zip(d["cols"], x)) for x in (d or {}).get("a", [])] if d else []


def gouv(slug):
    return L(e(V.GOUVERNORATS.get(slug, slug)), e(V.NOMS_AR.get(slug, slug)))


# ---------------------------------------------------------------- annonce (même rendu que assets/annonces.js)
def lien_annonce(a):
    """Adresse d'une annonce : la nôtre (déposée ici, src clicvia) s'ouvre dans le site, les autres chez leur site."""
    if a.get("src") == "clicvia":
        return f'href="{VERS_ACCUEIL}annonce/?id={e(a["id"].split(":")[1])}"'
    return f'href="{e(a["url"])}" target="_blank" rel="noopener nofollow"'


def carte(a):
    cles = [str(a["annee"]) if a.get("annee") else None,
            L(f"{nb(a['km'])}&nbsp;km", f"{a['km']}&nbsp;كم") if a.get("km") is not None else None,
            {"essence": L("Essence", "بنزين"), "diesel": L("Diesel", "ديزل"), "hybride": L("Hybride", "هجينة"), "electrique": L("Électrique", "كهربائية"),
             "essence+gpl": L("Essence + GPL", "بنزين + غاز")}.get(a.get("energie")),
            {"automatique": L("Automatique", "أوتوماتيك"), "manuelle": L("Manuelle", "يدوية")}.get(a.get("boite"))]
    cles = "".join(f"<li>{c}</li>" for c in cles if c)
    photo = (f'<img src="{e(a["photo"])}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="128" height="96">'
             if a.get("photo") else "")
    jauge = ""
    if a.get("n"):
        ec = a.get("ec") or 0
        sous = (L(f"{nb(abs(a['prix'] - a['est']))}&nbsp;DT sous le prix habituel", f"{abs(a['prix'] - a['est'])} د تحت السعر المعتاد") if ec < 0
                else L(f"{nb(abs(a['prix'] - a['est']))}&nbsp;DT au-dessus du prix habituel", f"{abs(a['prix'] - a['est'])} د فوق السعر المعتاد") if ec > 0
                else L("au prix habituel", "بالسعر المعتاد"))
        jauge = (f'<div class="jauge" data-n="{a["n"]}"><div class="barre"><i></i><i></i><i></i><i></i><i></i></div>'
                 f'<p>{L(IA.NOMS[a["n"]], IA.NOMS_AR[a["n"]])} <small>{sous} · {L(f"comparée à {a["nc"]} annonces semblables", f"مقارنة بـ{a["nc"]} إعلانات مشابهة")}</small></p></div>')
    titre = e(f"{a['marque']} {a['modele']}" if a.get("marque") and a.get("modele") else a["titre"])
    lieu = gouv(a["gouv"]) + (f", {e(a['deleg'])}" if a.get("deleg") else "")
    prix = dt_(a["prix"]) if a.get("prix") else L("Prix non indiqué", "السعر غير مذكور")
    return (f'<article class="an"><a class="photo" {lien_annonce(a)} tabindex="-1" aria-hidden="true">{photo}</a>'
            f'<div><h3><a {lien_annonce(a)}>{titre}</a></h3><div class="prix">{prix}</div>'
            f'<ul class="cles">{cles}</ul><div class="lieu">{lieu}</div>{jauge}</div></article>')


# ---------------------------------------------------------------- blocs
ENERGIE_FR = {"essence": "essence", "diesel": "diesel", "hybride": "hybride", "electrique": "électrique", "essence+gpl": "essence + GPL"}
ENERGIE_AR = {"essence": "بنزين", "diesel": "ديزل", "hybride": "هجينة", "electrique": "كهربائية", "essence+gpl": "بنزين + غاز"}
BOITE_FR = {"manuelle": "manuelle", "automatique": "automatique"}
BOITE_AR = {"manuelle": "يدوية", "automatique": "أوتوماتيك"}


def le_plus_frequent(nom):
    """Le modèle EXACT le plus proposé pour « Marque Modèle » (03/12/2026, Ahmed) : la génération écrite dans les titres (« Golf 7 »,
    « Clio 4 ») si elle couvre au moins 20 % des annonces du modèle (et 5 annonces), sinon l'année la plus fréquente (5 annonces au moins).
    Renvoie ("generation", "7", n) ou ("annee", 2021, n) ou None."""
    mo = nom.split(" ", 1)[1] if " " in nom else nom
    motif = re.compile(r"\b" + re.escape(mo.lower()) + r"\s?(\d{1,2}|i{1,3}|iv|vi{0,3})\b(?!\s?\d{3})")
    gens, ans, total = {}, {}, 0
    for a in lignes(charger("annonces.json")):
        if a.get("tr") == "vente" and a.get("marque") and a.get("modele") and a["marque"] + " " + a["modele"] == nom:
            total += 1
            m = motif.search((a.get("titre") or "").lower())
            if m:
                gens[m.group(1).upper()] = gens.get(m.group(1).upper(), 0) + 1
            if a.get("annee"):
                ans[a["annee"]] = ans.get(a["annee"], 0) + 1
    if gens:
        g, n = max(gens.items(), key=lambda x: x[1])
        if n >= 5 and n >= 0.2 * total:
            return "generation", g, n
    if ans:
        an, n = max(ans.items(), key=lambda x: (x[1], x[0]))
        if n >= 5:
            return "annee", an, n
    return None



def slug_marque(mq):
    import unicodedata
    t = unicodedata.normalize("NFD", mq.lower())
    return re.sub(r"[^a-z0-9]+", "-", "".join(c for c in t if not unicodedata.combining(c))).strip("-")


def logo_marque(mq, taille=28):
    """Logo de la marque (03/12/2026, Ahmed : « logo de la marque ») : fichier assets/marques/<slug>.svg (logos libres, voir LICENCES.md),
    sinon pastille avec l'initiale (jamais un logo dessiné par nous)."""
    sl = slug_marque(mq)
    if os.path.exists(os.path.join(RACINE, "assets", "marques", sl + ".svg")):
        return f'<img class="logo-mq" src="{VERS_ACCUEIL}assets/marques/{sl}.svg" alt="" width="{taille}" height="{taille}" loading="lazy" decoding="async">'
    return f'<span class="logo-mq sans" aria-hidden="true">{e(mq[:1].upper())}</span>'


_PHOTOS = None


def photo_modele(nom):
    """Photo d'une annonce récente du modèle (la plus récente année, avec photo) : adresse chez la source, comme dans la liste."""
    global _PHOTOS
    if _PHOTOS is None:
        _PHOTOS = {}
        for a in lignes(charger("annonces.json")):
            if a.get("tr") == "vente" and a.get("photo") and a.get("marque") and a.get("modele"):
                k = a["marque"] + " " + a["modele"]
                if k not in _PHOTOS or (a.get("annee") or 0) > _PHOTOS[k][0]:
                    _PHOTOS[k] = (a.get("annee") or 0, a["photo"])
    x = _PHOTOS.get(nom)
    return (f'<img class="ph-mo" src="{e(x[1])}" alt="" width="56" height="42" loading="lazy" decoding="async" referrerpolicy="no-referrer">'
            if x else '<span class="ph-mo"></span>')


def marque_de(nom):
    for mq in sorted(V.MARQUES if hasattr(V, "MARQUES") else [], key=len, reverse=True):
        if nom.startswith(mq + " "):
            return mq
    return nom.split(" ")[0]


def tete_modele(nom):
    # 03/12/2026 (Ahmed) : toucher le logo, la photo ou le nom = les annonces de ce modèle (un seul lien)
    return f'<a class="tm" href="{VERS_ACCUEIL}?modele={quote(nom)}">{logo_marque(marque_de(nom))}{photo_modele(nom)}<span class="tm-nom">{e(nom)}</span></a>'


def photo_exacte(nom, exact):
    """Photo d'une annonce du modèle EXACT le plus proposé (génération écrite dans le titre, ou année), la plus récente avec photo."""
    mo = nom.split(" ", 1)[1] if " " in nom else nom
    motif = None
    if exact and exact[0] == "generation":
        motif = re.compile(chr(92) + "b" + re.escape(mo.lower()) + r"\s?" + re.escape(str(exact[1]).lower()) + chr(92) + "b")
    meilleur = None
    for a in lignes(charger("annonces.json")):
        if a.get("tr") != "vente" or not a.get("photo") or (a.get("marque") or "") + " " + (a.get("modele") or "") != nom:
            continue
        if motif and not motif.search((a.get("titre") or "").lower()):
            continue
        if exact and exact[0] == "annee" and a.get("annee") != exact[1]:
            continue
        cle = (a.get("date") or "", a.get("annee") or 0)
        if not meilleur or cle > meilleur[0]:
            meilleur = (cle, a["photo"])
    return meilleur[1] if meilleur else photo_brute(nom)


def photo_brute(nom):
    photo_modele(nom)
    x = _PHOTOS.get(nom)
    return x[1] if x else None

def _phrase_modele(nom_t, tot=True):
    """« Le plus proposé : <modèle>. / Surtout la Golf 7. » + photo cliquable (sans nombre d'annonces, décision d'Ahmed du 03/12/2026)."""
    exact = le_plus_frequent(nom_t)
    l2_fr = f"Le plus proposé : {lien_modele(nom_t)}"
    l2_ar = f"الأكثر عرضًا: {lien_modele(nom_t)}"
    l3 = ""
    if exact and exact[0] == "generation":
        l3 = L(f"Surtout la {e(nom_t)} {e(exact[1])}.", f"خاصة {e(nom_t)} {e(exact[1])}.")
    elif exact:
        l3 = L(f"Surtout l’année {exact[1]}.", f"خاصة سنة {exact[1]}.")
    ph = photo_exacte(nom_t, exact)
    img = (f'<a class="ph-lien" href="{VERS_ACCUEIL}?modele={quote(nom_t)}"><img class="ph-phrase" src="{e(ph)}" alt="{e(nom_t)}" width="132" height="99"'
           f' loading="{"eager" if tot else "lazy"}" decoding="async" referrerpolicy="no-referrer"></a>' if ph else "")
    return f'<div class="phrase phrase-photo"><p>{L(l2_fr + ".", l2_ar + ".")}' + (f"<br>{l3}" if l3 else "") + f"</p>{img}</div>"


def _phrase_piece(code):
    """Pièces (03/12/2026) : le TYPE de pièce le plus proposé + la photo de l'annonce la plus récente de ce type."""
    lien = f'<a href="{VERS_ACCUEIL}?piece={quote(code)}">'
    t = V.TYPES_PIECE.get(code, (code, code))
    meilleur = None
    for a in lignes(charger("annonces.json")):
        if a.get("cat") == "piece" and a.get("tp") == code and a.get("photo") and (not meilleur or (a.get("date") or "") > meilleur[0]):
            meilleur = (a.get("date") or "", a["photo"])
    img = (f'{lien[:-1]} class="ph-lien"><img class="ph-phrase" src="{e(meilleur[1])}" alt="" width="132" height="99" loading="lazy" decoding="async"'
           f' referrerpolicy="no-referrer"></a>' if meilleur else "")
    return (f'<div class="phrase phrase-photo"><p>{L(f"La pièce la plus proposée : {lien}{e(t[0])}</a>.", f"القطعة الأكثر عرضًا: {lien}{e(t[1])}</a>.")}</p>{img}</div>')


def _phrase_cat(cat, c, m):
    top = c.get("top") or []
    if cat == "voiture" and c.get("par_gouv"):
        p = c["par_gouv"][0]
        g = sorted(p["gouv"].items(), key=lambda x: x[1][0])
        bas, haut = g[0], g[-1]
        fr = (f"Ce mois, une {e(p['modele'])} de {p['annee']} avec environ {nb(p['km'])}&nbsp;km se vend autour de {nb(bas[1][0])}&nbsp;DT "
              f"à {e(V.GOUVERNORATS[bas[0]])}, et {nb(haut[1][0])}&nbsp;DT à {e(V.GOUVERNORATS[haut[0]])}.")
        ar = (f"هذا الشهر، تُباع {e(p['modele'])} سنة {p['annee']} بحوالي {p['km']} كم بنحو {bas[1][0]} د في {e(V.NOMS_AR[bas[0]])}، "
              f"و{haut[1][0]} د في {e(V.NOMS_AR[haut[0]])}.")
        return f'<p class="phrase">{L(fr, ar)}</p>'
    if top:
        return _phrase_piece(top[0][0]) if cat == "piece" else _phrase_modele(top[0][0], cat == "voiture")
    if cat == "voiture" and not m.get("total"):
        return f'<p class="phrase">{L("Les prix du marché arrivent avec les premières annonces lues.", "أسعار السوق تصل مع أول الإعلانات.")}</p>'
    return (f'<p class="phrase">{L(f"Pas encore assez d’annonces {NOMS_CAT_FR[cat]} pour dire lequel est le plus proposé.", f"لا توجد بعد إعلانات كافية في صنف {CAT_AR[cat]} لمعرفة الأكثر عرضًا.")}</p>')


def bloc_phrase():
    """03/12/2026 (Ahmed) : la phrase d'en-tête suit la catégorie choisie (un bloc data-cat par catégorie, voitures visibles)."""
    return _envelopper(_phrase_cat)


def bloc_chiffres():
    m = charger("marche.json") or {}
    if not m.get("total"):
        return ""
    ia = m.get("ia") or {}
    return (f'<p class="chiffres">{L(f"{nb(m["total"])} annonces de moins de 60 jours, mises à jour chaque nuit · {nb(ia.get("annonces_estimees", 0))} avec l’avis de l’IA",
                                       f"{m["total"]} إعلان عمره أقل من 60 يوماً، يُحدَّث كل ليلة · {ia.get("annonces_estimees", 0)} مع رأي الذكاء الاصطناعي")}'
            f' · {L("mis à jour le", "حُدّث في")} {date_fr(m.get("maj"))}</p>')


VERS_ACCUEIL = ""    # dossier de l'accueil vu depuis la page en cours ("" ou "../"), donné par remplir()


def lien_modele(n):
    """03/12/2026 (Ahmed) : un clic sur un modèle ouvre ses annonces sur l'accueil (assets/annonces.js lit « ?modele= »)."""
    return f'<a href="{VERS_ACCUEIL}?modele={quote(n)}">{e(n)}</a>'


# 03/12/2026 (Ahmed) : chaque catégorie (boutons #cats) a SON classement, SES hausses et SES prix par gouvernorat : un bloc
# <div class="bloc-cat" data-cat="…"> par catégorie (voitures visibles, les autres cachées ; assets/annonces.js montre celui de la
# catégorie choisie). Pièces : par TYPE de pièce (libellé FR + AR, sans logo de marque) ; lien = les annonces de ce type.
ORDRE_CATS = ["voiture", "piece", "moto", "utilitaire", "camion", "chantier", "agricole", "bus", "chariot", "camping"]
NOMS_CAT_FR = {"voiture": "de voitures", "moto": "de motos", "utilitaire": "d’utilitaires", "camion": "de camions", "bus": "de bus",
               "camping": "de camping-cars", "chantier": "d’engins de chantier", "agricole": "d’engins agricoles", "chariot": "de chariots",
               "piece": "de pièces"}
MAX_LIGNES = 10          # § 60 : au plus 10 lignes par bloc de catégorie


def _cats_marche():
    m = charger("marche.json") or {}
    par = m.get("par_categorie") or {}
    if not par:          # ancien marche.json (avant le 03/12/2026) : seulement les voitures
        par = {"voiture": {"top": m.get("top") or [], "hausses": m.get("hausses") or [], "rapides": m.get("rapides") or [],
                           "par_gouv": m.get("par_gouv") or [], "total": m.get("total_ventes") or 0, "debut": m.get("debut")}}
    return m, par


def _envelopper(fn):
    """Un bloc par catégorie ; seul celui des voitures est visible sans script."""
    m, par = _cats_marche()
    out = ""
    for cat in ORDRE_CATS:
        if cat not in par:
            continue
        out += f'<div class="bloc-cat" data-cat="{cat}"{"" if cat == "voiture" else " hidden"}>{fn(cat, par[cat], m)}</div>'
    return out


def nom_piece(code):
    t = V.TYPES_PIECE.get(code)
    return L(e(t[0]), e(t[1])) if t else e(code)


def tete(cat, n):
    if cat == "piece":
        return f'<a class="tm" href="{VERS_ACCUEIL}?piece={quote(n)}"><span class="tm-nom">{nom_piece(n)}</span></a>'
    return tete_modele(n)


def _pas_assez(cat, c, quoi_fr, quoi_ar):
    n = c.get("total") or 0
    return (f'<p class="vide">{L(f"Pas encore assez d’annonces {NOMS_CAT_FR[cat]} pour {quoi_fr} ({nb(n)} annonce{"s" if n > 1 else ""} lue{"s" if n > 1 else ""} : il faut au moins 3 annonces par ligne).", f"لا توجد بعد إعلانات كافية في صنف {CAT_AR[cat]} من أجل {quoi_ar} ({n} إعلان: يلزم 3 إعلانات على الأقل في كل سطر).")}</p>')


def _top(cat, c, m):
    top = (c.get("top") or [])[:MAX_LIGNES]
    if not top:
        if cat == "voiture" and not m.get("total"):
            return f'<p class="vide">{L("Pas encore de données.", "لا توجد بيانات بعد.")}</p>'
        return _pas_assez(cat, c, "un classement", "ترتيب")
    mx = top[0][1]
    note = ""
    if cat in ("piece", "moto") and c.get("total"):
        note = (f'<p class="note">{L(f"{nb(c.get("classees", 0))} annonces sur {nb(c["total"])} classées : " + ("le type de pièce est lu dans le titre ; les autres (titres sans type clair) ne sont pas comptées." if cat == "piece" else "la marque et le modèle sont lus dans le titre ; les autres ne sont pas comptées."), f"{c.get("classees", 0)} إعلان من {c["total"]} مصنّفة: " + ("نوع القطعة يُقرأ في العنوان؛ البقية لا تُحسب." if cat == "piece" else "العلامة والطراز يُقرآن في العنوان؛ البقية لا تُحسب."))}</p>')
    return ('<ol class="classement">' + "".join(
        f'<li>{tete(cat, n)}<span class="b" style="width:{max(4, round(k / mx * 100))}%"></span><em>{nb(k)}</em></li>' for n, k in top) + "</ol>" + note)


def bloc_top():
    return _envelopper(_top)


def _hausses_cat(cat, c, m):
    h, r = (c.get("hausses") or [])[:MAX_LIGNES], (c.get("rapides") or [])[:8]
    if not h and not r:
        debut = c.get("debut") or m.get("debut")
        egal_fr = "même type de pièce" if cat == "piece" else "à âge égal : un véhicule de 2015 comparé à un véhicule de 2015"
        egal_ar = "نفس نوع القطعة" if cat == "piece" else "بنفس السنة"
        return (f'<p class="vide">{L("Courbes de prix commencées le ", "بدأت منحنيات الأسعار في ")}{date_fr(debut)}{L(f" : les premières hausses et baisses seront montrées après 4 semaines de relevés (un relevé par semaine, {egal_fr} ; au moins 10 annonces par ligne).", f": ستظهر أولى الارتفاعات والانخفاضات بعد 4 أسابيع من القياسات (قياس كل أسبوع، {egal_ar}؛ 10 إعلانات على الأقل في كل سطر).")}</p>')
    out = ""
    if h:
        out += '<ol class="classement">' + "".join(
            f'<li>{tete(cat, x["modele"])}<span></span><em class="{"hausse" if v > 0 else "baisse"}">{"+" if v > 0 else "−" if v < 0 else ""}{str(abs(v)).replace(".", ",")}&nbsp;%</em></li>'
            for x in h for k, v in [max(x["var"].items(), key=lambda kv: int(kv[0]))]) + "</ol>"
    if r:
        out += f'<h2 class="sous">{L("Les prix qui montent le plus vite", "الأسعار الأسرع ارتفاعاً")}</h2><ol class="classement">' + "".join(
            f'<li>{tete(cat, x["modele"])}<span></span><em class="{"hausse" if x["pente"] > 0 else "baisse"}">{"+" if x["pente"] > 0 else "−"}{str(abs(x["pente"])).replace(".", ",")}&nbsp;% {L("par mois", "في الشهر")}</em></li>'
            for x in r) + "</ol>"
    return out


def bloc_hausses():
    return _envelopper(_hausses_cat)


def _gouv_cat(cat, c, m):
    pg = c.get("par_gouv") or []
    if not pg:
        return f'<p class="vide">{L("Pas encore assez d’annonces semblables par gouvernorat" + (" (même type de pièce, au moins 3 annonces dans au moins 2 gouvernorats)." if cat == "piece" else " (même modèle, même année, kilométrage proche ; au moins 3 annonces dans au moins 2 gouvernorats)."), "لا توجد بعد إعلانات مشابهة كافية حسب الولاية (3 إعلانات على الأقل في ولايتين على الأقل).")}</p>'
    out = ""
    for p in pg[:6 if cat == "voiture" else 3]:
        rows = "".join(f"<tr><td>{gouv(g)}</td><td>{dt_(v[0])}</td><td>{v[1]}</td></tr>" for g, v in sorted(p["gouv"].items(), key=lambda x: x[1][0]))
        cap = (nom_piece(p["modele"]) if cat == "piece"
               else f'{e(p["modele"])} {p["annee"]} · {L(f"environ {nb(p["km"])} km", f"حوالي {p["km"]} كم")}')
        out += (f'<table class="bareme gouv"><caption>{cap}</caption>'
                f'<tr><th>{L("Gouvernorat", "الولاية")}</th><th>{L("Prix habituel", "السعر المعتاد")}</th><th>{L("Annonces", "إعلانات")}</th></tr>{rows}</table>')
    if cat == "piece":
        out += f'<p class="note">{L("Pièces : le prix dépend beaucoup de la voiture et de l’état ; ce prix du milieu est un simple repère.", "قطع الغيار: السعر يتغير كثيراً حسب السيارة والحالة؛ هذا السعر الأوسط مجرد مرجع.")}</p>'
    return out


def bloc_par_gouv():
    return _envelopper(_gouv_cat)


def bloc_bonnes():
    d = lignes(charger("annonces-accueil.json"))
    if not d:
        return f'<p class="vide">{L("Les bonnes affaires apparaissent après la lecture des annonces de la nuit.", "تظهر الصفقات الجيدة بعد قراءة إعلانات الليلة.")}</p>'
    return "".join(carte(a) for a in d[:12])


def bloc_titre_liste():
    if (charger("annonces-accueil.json") or {}).get("genre") == "recentes":
        return L("Dernières annonces", "أحدث الإعلانات")
    return L("Bonnes affaires du jour", "صفقات اليوم الجيدة")


def bloc_ia():
    m = charger("marche.json") or {}
    ia = m.get("ia") or {}
    if not ia.get("annonces_estimees"):
        return ""
    par = ia.get("par_niveau") or {}
    rows = "".join(f'<tr><td><span class="pastille" data-n="{k}"></span>{L(IA.NOMS[k], IA.NOMS_AR[k])}</td><td>{nb(par.get(IA.NOMS[k], 0))}</td></tr>' for k in IA.NOMS)
    return (f'<table class="bareme"><tr><th>{L("Avis de l’IA", "رأي الذكاء الاصطناعي")}</th><th>{L("Annonces", "إعلانات")}</th></tr>{rows}</table>'
            f'<p class="note">{L(f"Écart habituel entre le prix demandé et le prix estimé : {str(ia["erreur_mediane_pct"]).replace(".", ",")}&nbsp;% (mesuré chaque nuit sur {nb(ia["annonces_estimees"])} annonces, chacune estimée sans elle-même).", f"الفارق المعتاد بين السعر المطلوب والسعر المقدّر: {ia["erreur_mediane_pct"]}٪ (يُقاس كل ليلة على {ia["annonces_estimees"]} إعلان، كل إعلان يُقدَّر دونه).")}</p>')


CARRO_NEUF = [("ci", "Citadine", "سيارة مدينة"), ("cp", "Compacte", "مدمجة"), ("be", "Berline", "سيدان"), ("su", "SUV", "SUV"),
              ("br", "Break", "ستايشن"), ("mo", "Monospace", "عائلية"), ("pu", "Pick-up", "بيك آب"), ("co", "Coupé / cabriolet", "كوبيه / مكشوفة"),
              ("ut", "Utilitaire", "نفعية")]
# équipements de la fiche technique (clé "eq" de donnees/neuf.json, robot/neuf.py) : une case du panneau par équipement qu'au moins une version a ;
# assets/neuf.js reprend ces libellés (cases data-eq) pour écrire la fiche de chaque version (une seule liste, dans la langue de la page)
EQ_NEUF = [("clim", "Climatisation", "مكيف"), ("clim_auto", "Clim automatique", "مكيف أوتوماتيكي"), ("camera", "Caméra de recul", "كاميرا خلفية"),
           ("camera360", "Caméra 360°", "كاميرا 360°"), ("radar_ar", "Radar de recul", "رادار خلفي"), ("radar_av", "Radar avant", "رادار أمامي"),
           ("carplay", "Apple CarPlay", "Apple CarPlay"), ("android_auto", "Android Auto", "Android Auto"), ("gps", "GPS", "GPS"),
           ("ecran", "Écran tactile", "شاشة لمس"), ("bluetooth", "Bluetooth", "Bluetooth"), ("compteur_num", "Compteur numérique", "عداد رقمي"),
           ("regulateur", "Régulateur de vitesse", "مثبت السرعة"), ("regulateur_adaptatif", "Régulateur adaptatif", "مثبت سرعة تكيفي"),
           ("limiteur", "Limiteur", "محدد السرعة"), ("freinage_auto", "Freinage d’urgence auto", "فرملة طوارئ آلية"),
           ("angle_mort", "Angle mort", "مراقبة النقطة العمياء"), ("maintien_voie", "Maintien de voie", "المحافظة على المسار"),
           ("toit_pano", "Toit panoramique", "سقف بانورامي"), ("toit_ouvrant", "Toit ouvrant", "سقف متحرك"), ("cuir", "Sièges cuir", "مقاعد جلد"),
           ("sieges_chauffants", "Sièges chauffants", "مقاعد مدفأة"), ("sans_cle", "Démarrage sans clé", "تشغيل بدون مفتاح"),
           ("phares_led", "Phares LED", "أضواء LED"), ("jantes_alu", "Jantes alu", "جنوط ألمنيوم"), ("vitres_elec", "Vitres électriques", "نوافذ كهربائية"),
           ("retro_elec", "Rétros électriques", "مرايا كهربائية"), ("frein_elec", "Frein de parking électrique", "فرامل يد كهربائية"),
           ("start_stop", "Start & Stop", "Start & Stop"), ("isofix", "Isofix", "Isofix"), ("abs", "ABS", "ABS"), ("esp", "ESP", "ESP")]
ENERGIE_NEUF = [("es", "Essence", "بنزين"), ("di", "Diesel", "ديزل"), ("hy", "Hybride", "هجينة"), ("el", "Électrique", "كهربائية")]
TRANS_NEUF = [("t", "Traction (avant)", "دفع أمامي"), ("p", "Propulsion (arrière)", "دفع خلفي"), ("i", "4 roues motrices (intégrale, 4x4)", "دفع رباعي (4x4)")]


def _energie_neuf(v):
    t = ((v.get("fiche") or {}).get("energie") or v.get("energie") or "").lower()
    return ("el" if "électrique" in t and "hybride" not in t and "reev" not in t else "hy" if "hybride" in t or "reev" in t
            else "di" if "diesel" in t else "es" if "essence" in t else "")


def _carro_neuf(v, modele):
    t = ((v.get("fiche") or {}).get("carrosserie") or "").lower()
    for code, motif in (("pu", "pick"), ("ut", "utilitaire|fourgon|van "), ("mo", "monospace|ludospace|minivan"), ("br", "break"),
                        ("co", "coupé|coupe|cabrio|roadster"), ("su", "suv|crossover|4x4|tout-terrain"), ("be", "berline|sedan"),
                        ("cp", "compacte|hatch"), ("ci", "citadine|mini")):
        if re.search(motif, t):
            return code
    c = V._CARRO_PAR_MODELE.get(modele)
    return {"tt": "su", "cb": "co"}.get(c, c) or ""


def _boite_neuf(v):
    t = ((v.get("fiche") or {}).get("boite") or v.get("boite") or "").lower()
    return "a" if "auto" in t else "m" if "manu" in t else ""


def bloc_neuf():
    """Prix du neuf. 03/12/2026 (Ahmed) : « pas bien organisé, manque les logos, liste trop longue », puis « améliorer le filtre » et
    « le visiteur veut le plus possible d'infos sur chaque modèle » : comme les sites de référence : recherche, filtres en boutons
    (budget, énergie, carrosserie, boîte, places, transmission, équipements) avec nombre, tri ; grille de logos (une marque à la fois) ;
    cartes de modèles avec chaque version et sa fiche technique (faits ÉCRITS par la source seulement). Tout est dans le HTML (Google) ;
    assets/neuf.js filtre et trie."""
    d = charger("neuf.json") or {}
    vs = d.get("versions") or []
    if not vs:
        return f'<p class="vide">{L("Aucun prix officiel du neuf n’est encore publié ici : nous ne montrons que les prix lus sur le site officiel de l’importateur de la marque, avec la date de lecture.", "لم يُنشر بعد أي سعر رسمي للسيارات الجديدة هنا: لا نعرض إلا الأسعار المقروءة في الموقع الرسمي لمورّد العلامة، مع تاريخ القراءة.")}</p>'
    par = {}
    for v in vs:
        par.setdefault(v["marque"], {}).setdefault(v["modele"], []).append(v)
    pages = {s.get("marque"): s.get("url") for s in d.get("sources") or [] if s.get("type_source") == "catalogue"}
    pop = {}
    for x in lignes(charger("annonces.json")):
        if x.get("tr") == "vente" and x.get("marque"):
            pop[x["marque"]] = pop.get(x["marque"], 0) + 1

    def min_prix(mq):
        return min(v["prix"] for mo in par[mq].values() for v in mo)

    def tuile(mq):
        return (f'<a class="tuile" href="#marque-{slug_marque(mq)}" data-marque="{slug_marque(mq)}">{logo_marque(mq, 40)}<b>{e(mq)}</b>'
                f'<small>{L("dès", "من")} {dt_(min_prix(mq))}</small></a>')
    marques = sorted(par, key=str.lower)
    populaires = sorted(marques, key=lambda m: (-pop.get(m, 0), m.lower()))[:12]
    # 03/12/2026 (Ahmed : « pourquoi ce n'est pas le même filtre que les voitures d'occasion ? », puis « pourquoi le filtre ouvre une
    # nouvelle fenêtre ? » -> comme l'Immobilier) : MÊME bloc que les annonces : recherche, filtres essentiels visibles + « + Plus de filtres »
    # sur place, « Voir les N versions » ; au-dessus des résultats : « Trier » et les puces des filtres actifs (retirables)
    out = ('<div class="zone-f"><form class="cherche" id="neuf-cherche" role="search"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0"/>'
           '<path d="M21 21l-6 -6"/></svg><input id="neuf-q" type="search" autocomplete="off" aria-label="Marque ou modèle" data-aria-ar="العلامة أو الطراز" '
           'placeholder="Marque ou modèle (ex. Clio, Tucson)" data-placeholder-ar="العلامة أو الطراز (مثال: Clio، Tucson)">'
           f'<button type="submit">{L("Chercher", "ابحث")}</button></form>'
           + bloc_filtres_neuf(vs) + '</div>'
           f'<div class="entete-liste"><h2 id="neuf-titre">{L("Les voitures neuves", "السيارات الجديدة")}</h2>'
           f'<div class="outils-liste"><div class="tri"><label for="neuf-tri">{L("Trier", "ترتيب")}</label><select id="neuf-tri">'
           '<option value="prix" data-ar="السعر تصاعدياً">Prix croissant</option><option value="prix-" data-ar="السعر تنازلياً">Prix décroissant</option>'
           '<option value="ch" data-ar="الأقوى">Plus puissantes</option><option value="conso" data-ar="الأقل استهلاكاً">Moins gourmandes</option></select></div>'
           '</div></div>'
           '<div class="puces" id="puces" role="group" aria-label="Filtres actifs" data-aria-ar="التصفية المختارة" hidden></div>'
           '<p class="resume" id="neuf-n" aria-live="polite"></p>'
           '<div class="cartes-neuf resultats" id="neuf-resultats" hidden></div>')
    moins = sorted(((min(v["prix"] for v in mo), mq, m) for mq in par for m, mo in par[mq].items()))[:8]
    out += (f'<div id="neuf-accueil"><h2 class="sous" id="moins-cheres">{L("Les voitures neuves les moins chères", "أرخص السيارات الجديدة")}</h2><div class="cartes-mini">'
            + "".join(f'<a class="mini" href="#marque-{slug_marque(mq)}" data-marque="{slug_marque(mq)}">{logo_marque(mq)}<span><b>{e(mq)} {e(m)}</b>'
                      f'<small>{L("dès", "من")} {dt_(p)}</small></span></a>' for p, mq, m in moins) + "</div>")
    out += (f'<h2 class="sous">{L("Marques les plus présentes en Tunisie", "العلامات الأكثر حضوراً في تونس")}</h2>'
            f'<div class="grille-marques" id="populaires">{"".join(tuile(m) for m in populaires)}</div>'
            f'<details class="repli toutes"><summary>{L("Toutes les marques", "كل العلامات")}<span class="n">{len(marques)}</span></summary>'
            f'<div class="grille-marques">{"".join(tuile(m) for m in marques)}</div></details></div>')
    out += '<div id="fiches-marques">'
    for mq in marques:
        v0 = next(iter(par[mq].values()))[0]
        catalogue = v0.get("type_source") == "catalogue"
        src = (pages.get(mq) or v0.get("source", "")) if catalogue else v0.get("source", "")
        if catalogue:
            note = (f'{L("Source : catalogue spécialisé des prix du neuf (avec son accord)", "المصدر: دليل متخصص لأسعار السيارات الجديدة (بموافقته)")} — '
                    f'<a href="{e(src)}" target="_blank" rel="noopener nofollow">{L("voir la source", "عرض المصدر")}</a>, ')
        else:
            note = (f'{L("Source : site officiel de l’importateur", "المصدر: الموقع الرسمي للمورّد")} — <a href="{e(src)}" target="_blank" rel="noopener nofollow">'
                    f'{e(re.sub(r"^https?://(www[.])?", "", src).split("/")[0])}</a>, ')
        # 03/12/2026 : § 60 (6,5 s et 42 000 éléments avec toutes les fiches) : la page garde UNE ligne par modèle (texte lu par Google) ;
        # versions et fiches techniques sont écrites par assets/neuf.js depuis donnees/neuf.json au 1er geste
        cartes = ""
        for m, mo in sorted(par[mq].items(), key=lambda kv: min(v["prix"] for v in kv[1])):
            n = len(mo)
            # 03/12/2026 : UN seul span par langue (avant 4 : 3 800 éléments, trop près de la limite de 4 000 du § 60)
            p = min(v["prix"] for v in mo)
            cartes += (f'<li data-mo="{e(m)}" data-ca="{_carro_neuf(mo[0], m)}"><b>{e(m)}</b> '
                       + L(f'à partir de {nb(p)}&nbsp;DT · {n} {"versions" if n > 1 else "version"}', f'ابتداءً من {int(p)}&nbsp;د · {n} {"نسخ" if n > 1 else "نسخة"}') + '</li>')
        cartes = f'<ul class="resume-mq">{cartes}</ul>'
        out += (f'<section class="fiche-marque" id="marque-{slug_marque(mq)}"><h2>{logo_marque(mq, 40)}<span>{e(mq)}</span>'
                f'<small>{len(par[mq])} {L("modèles", "طرازات")} · {L("dès", "من")} {dt_(min_prix(mq))}</small></h2>'
                f'<div class="cartes-neuf">{cartes}</div><p class="note">{note}{L("lu le", "قُرئ في")} {date_fr(v0.get("lu_le"))}</p></section>')
    return out + "</div>"


def bloc_pieces():
    d = charger("pieces.json") or {}
    out = ""
    for cle, fr, ar in (("neuves", "Pièces neuves", "قطع غيار جديدة"), ("occasion", "Pièces d’occasion et casses", "قطع غيار مستعملة")):
        sites = d.get(cle) or []
        if sites:
            out += f'<h2>{L(fr, ar)}</h2><ul class="liens">' + "".join(
                f'<li><a href="{e(s["url"])}" target="_blank" rel="noopener nofollow">{e(s["nom"])}</a> — {L(e(s.get("quoi", "")), e(s.get("quoi_ar") or s.get("quoi", "")))}</li>' for s in sites) + "</ul>"
    rep = d.get("reparateurs") or []
    if rep:
        out += f'<h2>{L("Mécaniciens et réparateurs près de chez vous", "الميكانيكيون والمصلحون قربك")}</h2><ul class="liens">' + "".join(
            f'<li><a href="{e(r["url"])}" target="_blank" rel="noopener" data-compteur="lien-site/pros">{L(e(r["metier"]), e(r.get("metier_ar") or r["metier"]))}</a></li>' for r in rep) + "</ul>"
    return out or f'<p class="vide">{L("Liste en préparation.", "القائمة قيد الإعداد.")}</p>'


def bloc_comptes_cats():
    """03/12/2026 (Ahmed) : boutons de catégorie rangés de gauche à droite du plus d'annonces au moins ; nombres affichés tout de suite.
    Attribut data-comptes de #cats (accueil) : « voiture:4389,piece:656,… » (annonces de vente lues cette nuit)."""
    n = {}
    for a in lignes(charger("annonces.json")):
        if a.get("cat"):
            n[a["cat"]] = n.get(a["cat"], 0) + 1
    return ",".join(f"{c}:{k}" for c, k in sorted(n.items(), key=lambda x: -x[1]))


def coquille_filtres(essentiels, plus, voir_fr, voir_ar):
    """Bloc de filtres SUR PLACE, commun aux annonces (accueil, location) et au neuf (03/12/2026, Ahmed : « pourquoi le filtre ouvre une
    nouvelle fenêtre ? » -> comme l'Immobilier) : essentiels visibles, « + Plus de filtres » repliable sur place avec le nombre de filtres
    choisis, « Tout effacer », puis le bouton « Voir les N … » EN DESSOUS (décision Immobilier du 18/10/2026 : on règle, puis on voit)."""
    return (f'<div class="filtres-en-ligne" id="panneau">\n<div class="grille essentiels">\n{essentiels.strip()}\n</div>\n'
            f'<details class="plus-filtres" id="plus-filtres"><summary>{L("Plus de filtres", "تصفية أكثر")} <b class="nf" id="nf" hidden></b></summary>\n'
            f'{plus.strip()}\n<p class="actions-filtres"><button type="button" id="effacer">{L("Tout effacer", "مسح الكل")}</button></p>\n</details>\n'
            f'<button type="button" class="btn-voir" id="voir-n">{L(voir_fr, voir_ar)}</button>\n</div>')


def bloc_panneau():
    """Filtres des annonces (accueil et location), écrits une fois dans tools/panneau-filtres.html ; marques écrites dès le serveur
    (assets/annonces.js les remplace au 1er geste par celles de la page, avec leur nombre)."""
    t = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "panneau-filtres.html"), encoding="utf-8").read()
    t = re.sub(r"^<!--.*?-->\s*", "", t, flags=re.S)
    n = {}
    for x in lignes(charger("annonces.json")):
        if x.get("marque") and x.get("tr") != "location":
            n[x["marque"]] = n.get(x["marque"], 0) + 1
    opts = '<option value="" data-ar="الكل">Toutes</option>' + "".join(f'<option value="{e(m)}">{e(m)}</option>' for m in sorted(n))
    t = t.replace('<select id="f-marque"></select>', f'<select id="f-marque">{opts}</select>')
    t = t.replace('<select id="f-modele"></select>', '<select id="f-modele"><option value="" data-ar="الكل">Tous</option></select>')
    ess, plus = t.split("<!--PLUS-->")
    return coquille_filtres(ess, plus, "Voir les annonces", "عرض الإعلانات")


def bloc_marques_liste():
    """Marques proposées dans deposer/ (saisie libre, liste d'aide)."""
    n = {x["marque"] for x in lignes(charger("annonces.json")) if x.get("marque") and x.get("cat") != "piece"}
    return "".join(f'<option value="{e(m)}"></option>' for m in sorted(n))


def _opt(v, fr, ar=None):
    return f'<option value="{e(v)}"' + (f' data-ar="{e(ar)}"' if ar and ar != fr else "") + f'>{e(fr)}</option>'


def bloc_filtres_neuf(vs):
    """Filtres du neuf : même coquille et mêmes classes que les annonces (coquille_filtres). Critères = clés de la fiche technique
    (donnees/neuf.json) ; une case / un choix n'apparaît que si au moins une version l'a (rien de vide). Logique : assets/neuf.js."""
    fi = [v.get("fiche") or {} for v in vs]
    def present(f):
        return any(f(v, x) for v, x in zip(vs, fi))
    def champ(id_, fr, ar, options, tous=("Toutes", "الكل")):
        if not options:
            return ""
        return (f'<label>{L(fr, ar)}<select id="{id_}">{_opt("", *tous)}' + "".join(_opt(*o) for o in options) + '</select></label>')
    def seuils(cle, liste, fmt, sens=1):
        # seuil gardé si au moins une version le passe (sens 1 : valeur >= seuil ; -1 : valeur <= seuil)
        return [(str(t), *fmt(t)) for t in liste if any(x.get(cle) and (x[cle] >= t if sens > 0 else x[cle] <= t) for x in fi)]
    n_mq = {}
    for v in vs:
        n_mq[v["marque"]] = n_mq.get(v["marque"], 0) + 1
    marques = [(slug_marque(m), f"{m} ({n_mq[m]})") for m in sorted(n_mq, key=str.lower)]
    ess = (champ("n-marque", "Marque", "العلامة", marques)
           + f'<label>{L("Modèle", "الطراز")}<select id="n-modele">{_opt("", "Tous", "الكل")}</select></label>'
           + f'<label>{L("Prix minimum (DT)", "أدنى سعر (د)")}<input id="n-pmin" type="number" inputmode="numeric" min="0" step="5000"></label>'
           + f'<label>{L("Prix maximum (DT)", "أعلى سعر (د)")}<input id="n-pmax" type="number" inputmode="numeric" min="0" step="5000"></label>')
    en = {_energie_neuf(v) for v in vs}
    ca = {_carro_neuf(v, v["modele"]) for v in vs}
    bo = {_boite_neuf(v) for v in vs}
    pl = sorted({int(x["places"]) for x in fi if str(x.get("places") or "").isdigit()})
    po = sorted({int(x["portes"]) for x in fi if str(x.get("portes") or "").isdigit()})
    tr = {"t" if x.get("transmission") == "traction" else "p" if x.get("transmission") == "propulsion" else "i"
          for x in fi if x.get("transmission") in ("traction", "propulsion", "intégrale", "integrale", "4x4")}
    cvs = sorted({int(x["cv"]) for x in fi if x.get("cv")})
    eqs = {c for x in fi for c in (x.get("eq") or [])}
    vehicule = (champ("n-energie", "Énergie", "الطاقة", [o for o in ENERGIE_NEUF if o[0] in en])
                + champ("n-carro", "Carrosserie", "الهيكل", [o for o in CARRO_NEUF if o[0] in ca])
                + champ("n-boite", "Boîte", "علبة السرعة", [o for o in (("m", "Manuelle", "يدوية"), ("a", "Automatique", "أوتوماتيكية")) if o[0] in bo])
                + champ("n-tr", "Transmission", "نظام الدفع", [o for o in TRANS_NEUF if o[0] in tr])
                + champ("n-places", "Places", "المقاعد", [(str(k), str(k)) for k in pl if k <= 8] + ([("9", "9 et plus", "9 فأكثر")] if any(k >= 9 for k in pl) else []))
                + champ("n-portes", "Portes", "الأبواب", [(str(k), str(k)) for k in po]))
    moteur = (champ("n-cv", "Puissance fiscale", "القوة الجبائية",
                    ([("4", "4 CV et moins", "4 خيول أو أقل")] if any(k <= 4 for k in cvs) else [])
                    + [(str(k), f"{k} CV", f"{k} خيول") for k in cvs if 5 <= k <= 9]
                    + ([("10", "10 CV et plus", "10 خيول فأكثر")] if any(k >= 10 for k in cvs) else []))
              + champ("n-ch", "Puissance minimum", "أدنى قوة", seuils("ch", (100, 150, 200, 300), lambda t: (f"{t} ch et plus", f"{t} حصان فأكثر")))
              + champ("n-conso", "Consommation maximum", "أقصى استهلاك", seuils("conso", (5, 6, 7, 8, 10), lambda t: (f"{t} L/100 km ou moins", f"{t} ل/100 كم أو أقل"), -1))
              + champ("n-auto", "Autonomie électrique", "المدى الكهربائي", seuils("autonomie", (50, 300, 400, 500, 600), lambda t: (f"{t} km et plus", f"{t} كم فأكثر")))
              + champ("n-gar", "Garantie", "الضمان", seuils("gar_ans", (3, 5, 7), lambda t: (f"{t} ans et plus", f"{t} سنوات فأكثر"))))
    cases = "".join(f'<label class="case"><input id="n-eq-{c}" type="checkbox" data-eq="{c}">{L(fr, ar)}</label>' for c, fr, ar in EQ_NEUF if c in eqs)
    def groupe(fr, ar, corps):
        return f'<fieldset class="groupe-f"><legend>{L(fr, ar)}</legend><div class="grille">{corps}</div></fieldset>\n' if corps else ""
    plus = (groupe("La voiture", "السيارة", vehicule) + groupe("Moteur, consommation et garantie", "المحرك والاستهلاك والضمان", moteur)
            + groupe("Équipements", "التجهيزات", cases)
            + f'<p class="note">{L("Seulement ce que la fiche technique de la version donne.", "فقط ما تذكره البطاقة التقنية للنسخة.")}</p>')
    return coquille_filtres(ess, plus, "Voir les versions", "عرض النسخ")


BLOCS = {"phrase": bloc_phrase, "chiffres": bloc_chiffres, "top": bloc_top, "hausses": bloc_hausses, "par-gouv": bloc_par_gouv,
         "bonnes": bloc_bonnes, "titre-liste": bloc_titre_liste, "ia": bloc_ia, "neuf": bloc_neuf, "pieces": bloc_pieces,
         "panneau": bloc_panneau, "comptes-cats": bloc_comptes_cats, "marques-liste": bloc_marques_liste}


def remplir(corps, racine=""):
    global VERS_ACCUEIL
    VERS_ACCUEIL = racine
    return re.sub(r"<!--BLOC:([a-z-]+)-->", lambda m: BLOCS[m.group(1)](), corps)
