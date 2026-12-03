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
    return (f'<article class="an"><a class="photo" href="{e(a["url"])}" target="_blank" rel="noopener nofollow" tabindex="-1" aria-hidden="true">{photo}</a>'
            f'<div><h3><a href="{e(a["url"])}" target="_blank" rel="noopener nofollow">{titre}</a></h3><div class="prix">{prix}</div>'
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


def bloc_phrase():
    m = charger("marche.json")
    if m and m.get("total") and not m.get("par_gouv") and m.get("top"):
        # 03/12/2026 (Ahmed) : sur deux lignes, et le modèle EXACT : la version la plus proposée (année, énergie, boîte) du modèle en tête
        nom_t, n_t = m["top"][0][0], m["top"][0][1]
        exact = le_plus_frequent(nom_t)
        l2_fr = f"Le plus proposé : {lien_modele(nom_t)} ({nb(n_t)} annonces)"
        l2_ar = f"الأكثر عرضًا: {lien_modele(nom_t)} ({n_t} إعلان)"
        if exact and exact[0] == "generation":
            l2_fr += f", surtout la {e(nom_t)} {e(exact[1])} ({nb(exact[2])} annonces)"
            l2_ar += f"، خاصة {e(nom_t)} {e(exact[1])} ({exact[2]} إعلان)"
        elif exact:
            l2_fr += f", surtout de {exact[1]} ({nb(exact[2])} annonces)"
            l2_ar += f"، خاصة سنة {exact[1]} ({exact[2]} إعلان)"
        return (f'<p class="phrase">{L(f"{nb(m["total"])} annonces lues cette nuit.", f"{m["total"]} إعلان مقروء هذه الليلة.")}'
                f'<br>{L(l2_fr + ".", l2_ar + ".")}</p>')
    if not m or not m.get("par_gouv"):
        return f'<p class="phrase">{L("Les prix du marché arrivent avec les premières annonces lues.", "أسعار السوق تصل مع أول الإعلانات.")}</p>'
    p = m["par_gouv"][0]
    g = sorted(p["gouv"].items(), key=lambda x: x[1][0])
    bas, haut = g[0], g[-1]
    fr = (f"Ce mois, une {e(p['modele'])} de {p['annee']} avec environ {nb(p['km'])}&nbsp;km se vend autour de {nb(bas[1][0])}&nbsp;DT "
          f"à {e(V.GOUVERNORATS[bas[0]])}, et {nb(haut[1][0])}&nbsp;DT à {e(V.GOUVERNORATS[haut[0]])}.")
    ar = (f"هذا الشهر، تُباع {e(p['modele'])} سنة {p['annee']} بحوالي {p['km']} كم بنحو {bas[1][0]} د في {e(V.NOMS_AR[bas[0]])}، "
          f"و{haut[1][0]} د في {e(V.NOMS_AR[haut[0]])}.")
    return f'<p class="phrase">{L(fr, ar)}</p>'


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


def bloc_top():
    m = charger("marche.json") or {}
    top = m.get("top") or []
    if not top:
        return f'<p class="vide">{L("Pas encore de données.", "لا توجد بيانات بعد.")}</p>'
    mx = top[0][1]
    return '<ol class="classement">' + "".join(
        f'<li><span>{lien_modele(n)}</span><span class="b" style="width:{max(4, round(c / mx * 100))}%"></span><em>{nb(c)}</em></li>' for n, c in top[:10]) + "</ol>"


def bloc_hausses():
    m = charger("marche.json") or {}
    h, r = m.get("hausses") or [], m.get("rapides") or []
    if not h and not r:
        return (f'<p class="vide">{L("Courbes de prix commencées le ", "بدأت منحنيات الأسعار في ")}{date_fr(m.get("debut"))}{L(" : les premières hausses et baisses seront montrées après 4 semaines de relevés (un relevé par semaine, à âge égal : une voiture de 2015 comparée à une voiture de 2015).", ": ستظهر أولى الارتفاعات والانخفاضات بعد 4 أسابيع من القياسات (قياس كل أسبوع، بنفس السنة).")}</p>')
    out = ""
    if h:
        out += '<ol class="classement">' + "".join(
            f'<li><span>{lien_modele(x["modele"])}</span><span></span><em class="{"hausse" if v > 0 else "baisse"}">{"+" if v > 0 else "−" if v < 0 else ""}{str(abs(v)).replace(".", ",")}&nbsp;%</em></li>'
            for x in h for k, v in [max(x["var"].items(), key=lambda kv: int(kv[0]))]) + "</ol>"
    if r:
        out += f'<h3 class="sous">{L("Les prix qui montent le plus vite", "الأسعار الأسرع ارتفاعاً")}</h3><ol class="classement">' + "".join(
            f'<li><span>{lien_modele(x["modele"])}</span><span></span><em class="{"hausse" if x["pente"] > 0 else "baisse"}">{"+" if x["pente"] > 0 else "−"}{str(abs(x["pente"])).replace(".", ",")}&nbsp;% {L("par mois", "في الشهر")}</em></li>'
            for x in r[:8]) + "</ol>"
    return out


def bloc_par_gouv():
    m = charger("marche.json") or {}
    pg = m.get("par_gouv") or []
    if not pg:
        return f'<p class="vide">{L("Pas encore assez d’annonces semblables par gouvernorat.", "لا توجد بعد إعلانات مشابهة كافية حسب الولاية.")}</p>'
    out = ""
    for p in pg[:6]:
        rows = "".join(f"<tr><td>{gouv(g)}</td><td>{dt_(v[0])}</td><td>{v[1]}</td></tr>" for g, v in sorted(p["gouv"].items(), key=lambda x: x[1][0]))
        out += (f'<table class="bareme gouv"><caption>{e(p["modele"])} {p["annee"]} · {L(f"environ {nb(p["km"])} km", f"حوالي {p["km"]} كم")}</caption>'
                f'<tr><th>{L("Gouvernorat", "الولاية")}</th><th>{L("Prix habituel", "السعر المعتاد")}</th><th>{L("Annonces", "إعلانات")}</th></tr>{rows}</table>')
    return out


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


def bloc_neuf():
    d = charger("neuf.json") or {}
    vs = d.get("versions") or []
    if not vs:
        return f'<p class="vide">{L("Aucun prix officiel du neuf n’est encore publié ici : nous ne montrons que les prix lus sur le site officiel de l’importateur de la marque, avec la date de lecture.", "لم يُنشر بعد أي سعر رسمي للسيارات الجديدة هنا: لا نعرض إلا الأسعار المقروءة في الموقع الرسمي لمورّد العلامة، مع تاريخ القراءة.")}</p>'
    par = {}
    for v in vs:
        par.setdefault(v["marque"], []).append(v)
    # 02/12/2026 : marque sans source officielle utilisable -> catalogue spécialisé (accord de l'éditeur) ; son NOM n'est jamais
    # affiché (dépôt public, test des noms concurrents) : lien dans le href seulement, texte « voir la source »
    pages = {s.get("marque"): s.get("url") for s in d.get("sources") or [] if s.get("type_source") == "catalogue"}
    out = ""
    for mq in sorted(par, key=str.lower):
        catalogue = par[mq][0].get("type_source") == "catalogue"

        def nom(v):
            if not v.get("version") or v["version"].startswith("à partir de"):
                return f'{e(v["modele"])} <small>{L("à partir de", "ابتداءً من")}</small>'
            return f'{e(v["modele"])} <small>{e(v["version"])}</small>'
        rows = "".join(f'<tr><td>{nom(v)}</td><td>{dt_(v["prix"])}</td></tr>' for v in sorted(par[mq], key=lambda v: (v["prix"], v["modele"])))
        if catalogue:
            src = pages.get(mq) or par[mq][0].get("source", "")
            note = (f'{L("Source : catalogue spécialisé des prix du neuf (avec son accord)", "المصدر: دليل متخصص لأسعار السيارات الجديدة (بموافقته)")} — '
                    f'<a href="{e(src)}" target="_blank" rel="noopener nofollow">{L("voir la source", "عرض المصدر")}</a>, ')
            entete = L("Prix neuf", "سعر الجديد")
        else:
            src = par[mq][0].get("source", "")
            note = (f'{L("Source : site officiel de l’importateur", "المصدر: الموقع الرسمي للمورّد")} — <a href="{e(src)}" target="_blank" rel="noopener nofollow">'
                    f'{e(re.sub(r"^https?://(www\.)?", "", src).split("/")[0])}</a>, ')
            entete = L("Prix officiel", "السعر الرسمي")
        out += (f'<details class="repli"><summary>{e(mq)}<span>{len(par[mq])} {L("versions", "نسخ")}</span></summary><table class="bareme">'
                f'<tr><th>{L("Modèle et version", "الطراز والنسخة")}</th><th>{entete}</th></tr>{rows}</table>'
                f'<p class="note">{note}{L("lu le", "قُرئ في")} {date_fr(par[mq][0].get("lu_le"))}</p></details>')
    return out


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


def bloc_panneau():
    """Panneau des filtres (03/12/2026) : le même pour l'accueil et la location, écrit une fois dans tools/panneau-filtres.html."""
    t = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "panneau-filtres.html"), encoding="utf-8").read()
    return re.sub(r"^<!--.*?-->\s*", "", t, flags=re.S).strip()


BLOCS = {"phrase": bloc_phrase, "chiffres": bloc_chiffres, "top": bloc_top, "hausses": bloc_hausses, "par-gouv": bloc_par_gouv,
         "bonnes": bloc_bonnes, "titre-liste": bloc_titre_liste, "ia": bloc_ia, "neuf": bloc_neuf, "pieces": bloc_pieces,
         "panneau": bloc_panneau}


def remplir(corps, racine=""):
    global VERS_ACCUEIL
    VERS_ACCUEIL = racine
    return re.sub(r"<!--BLOC:([a-z-]+)-->", lambda m: BLOCS[m.group(1)](), corps)
