# -*- coding: utf-8 -*-
"""Robot des annonces de véhicules (VO.2, 02/12/2026) : lit les sources (robot/sources.py), estime les prix (robot/prix_ia.py),
met à jour l'observatoire (robot/observatoire.py) et écrit :
  donnees/annonces.json          toutes les annonces (format compact : colonnes + lignes), chargé par la page au 1er geste ;
  donnees/annonces-accueil.json  les 30 meilleures affaires, écrites dans la page annonces/ à la construction ;
  donnees/annonces-location.json les annonces de location (page location/, petit fichier) ;
  donnees/marche.json            ce que montre la page Marché (classement, hausses, prix par gouvernorat) ;
  donnees/historique-modeles.json relevé de chaque semaine (courbes de prix, jamais effacé) ;
  donnees/ia-mesure.json         mesure interne de l'IA du prix (erreur médiane, annonces estimées), historique gardé ;
  donnees/sources-etat.json      état de chaque source (annonces lues, panne depuis quand) ;
  donnees/annonces-ecartees.json annonces à prix ABERRANT écartées (03/12/2026, décision d'Ahmed : colonnes + « raison ») : jamais
                                 montrées ni comptées ; relues à chaque passage (--hors-ligne compris) avec les règles du jour.
Une source en panne : ses annonces du passage précédent sont GARDÉES (jusqu'à 60 jours) et la panne est notée ; le robot sonne
rouge seulement si une source est en panne depuis plus de 2 jours (règle § 51) — sortie « panne_longue=oui » pour le robot.

  python robot/collecter.py            lecture complète (≈ 15 min, 2 s entre deux pages)
  python robot/collecter.py --hors-ligne  refait seulement l'IA, l'observatoire et les fichiers depuis donnees/annonces.json
"""
import datetime as dt
import json
import os
import sys
import time
import urllib.error
import urllib.request
import urllib.robotparser

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
sys.path.insert(0, ICI)
import observatoire as OB  # noqa: E402
import vehicules as V  # noqa: E402
import prix_ia as IA  # noqa: E402
import sources as S  # noqa: E402
# § 94 (19/12/2026) : adresse avec accents / arabe / espaces encodée avant la lecture (urllib refuse le non-ASCII).
# Bloc commun : outils communs/envoi-robot/porte94.py ; vérifié par controle_robots.py --local.
import urllib.request as _ur94  # noqa: E402
if not getattr(_ur94.Request, "_ascii94", False):
    from urllib.parse import quote as _q94

    def _req94(self, url, *a, _init=_ur94.Request.__init__, **k):
        _init(self, url if not isinstance(url, str) or url.isascii() else _q94(url, safe=":/?&=%#+,;~()!*@$[]'"), *a, **k)
    _ur94.Request.__init__ = _req94
    _ur94.Request._ascii94 = True

PAUSE = 2.0
MAX_PAGES = {"tayara": 400, "tunisie_annonce": 80, "affare": 40}
COLONNES = ["id", "src", "url", "titre", "cat", "tr", "etat", "marque", "modele", "annee", "km", "energie", "boite", "cv", "clim",
            "gouv", "deleg", "prix", "date", "photo", "est", "n", "nc", "ec",
            # 03/12/2026 (panneau de filtres de l'étude) : colonnes COURTES, valeurs codées (vehicules.criteres) : places, portes, carrosserie
            # ou type de moto, drapeaux (1 4x4, 2 populaire, 4 première main, 8 FCR ; 0 = rien écrit), couleur, prix à débattre (1) / fixe (0),
            # équipements (bits de vehicules.EQUIPEMENTS ; 0 = aucun écrit), cylindrée des motos, vendeur (p pro / i particulier) ; null = inconnu
            "pl", "po", "ca", "fl", "co", "px", "eq", "cc", "vd",
            # 03/12/2026 : type de pièce (vehicules.TYPES_PIECE, lu dans le titre ; null = autre)
            "tp"]
D = lambda nom: os.path.join(RACINE, "donnees", nom)  # noqa: E731


def charger(nom, defaut):
    try:
        return json.load(open(D(nom), encoding="utf-8"))
    except (OSError, ValueError):
        return defaut


def ecrire(nom, donnees, compact=False):
    with open(D(nom), "w", encoding="utf-8", newline="\n") as f:
        if compact:
            json.dump(donnees, f, ensure_ascii=False, separators=(",", ":"))
        else:
            json.dump(donnees, f, ensure_ascii=False, indent=1)
        f.write("\n")


def lire_page(url):
    req = urllib.request.Request(url, headers={"User-Agent": S.UA, "Accept-Language": "fr,ar;q=0.8"})
    for essai in range(3):
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                brut = r.read()
                cs = r.headers.get_content_charset() or ("windows-1252" if "tunisie-annonce" in url else "utf-8")
                texte = brut.decode(cs, "replace")
            if "cf-challenge" in texte or "Just a moment..." in texte[:3000] or "captcha" in texte[:5000].lower():
                raise S.Bloque(f"protection anti-robot sur {url}")
            return texte
        except urllib.error.HTTPError as e:
            if e.code in (401, 403, 429, 503):
                raise S.Bloque(f"HTTP {e.code} sur {url}")
            if essai == 2:
                raise
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            if essai == 2:
                raise
        time.sleep(5 * (essai + 1))


def permis(base, url):
    """robots.txt lu avec NOTRE identifiant (02/12/2026 : rp.read() de Python s'annonce « Python-urllib », reçoit 403 de Cloudflare
    chez Tayara et en conclut « tout interdit » alors que le fichier dit « Allow: / »). Pas de robots.txt (404) = tout permis."""
    rp = urllib.robotparser.RobotFileParser()
    try:
        req = urllib.request.Request(base + "/robots.txt", headers={"User-Agent": S.UA})
        with urllib.request.urlopen(req, timeout=30) as r:
            rp.parse(r.read().decode("utf-8", "replace").splitlines())
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            raise S.Bloque(f"robots.txt refusé (HTTP {e.code})")
        return True
    except Exception:  # noqa: BLE001
        return True
    return rp.can_fetch(S.UA, url)


def parcourir(nom, urls_et_fonction, limite, jour):
    """Lit les pages jusqu'à une page vide ou dont TOUTES les annonces ont plus de 60 jours."""
    trouvees = []
    for url_de, fonction in urls_et_fonction:
        for p in range(1, MAX_PAGES[nom] + 1):
            try:
                texte = lire_page(url_de(p))
            except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
                # 02/12/2026 : Tayara répond 500 au-delà de sa dernière page -> fin de la liste, les pages déjà lues sont GARDÉES
                # (avant : tout le lot perdu après 15 min). Un blocage (Bloque) n'est jamais attrapé ici : il arrête la source.
                if p == 1:
                    raise
                print(f"{nom} : page {p} illisible ({e}), fin de la liste", flush=True)
                break
            lot = fonction(texte)
            time.sleep(PAUSE)
            if not lot:
                break
            trouvees += [a for a, d in lot if a and (a["date"] or jour) >= limite]
            if all((d or jour) < limite for _, d in lot):
                break
    return trouvees


def lire_sources(jour, an):
    limite = (dt.date.fromisoformat(jour) - dt.timedelta(days=S.MAX_AGE_JOURS)).isoformat()
    plan = {
        "tayara": ("https://www.tayara.tn", [(lambda p: S.TAYARA.format(p), lambda t: S.tayara_page(t, jour, an))]),
        "tunisie_annonce": ("http://www.tunisie-annonce.com", [(lambda p: S.TUNISIE_ANNONCE.format(p), lambda t: S.ta_page(t, jour, an))]),
        "affare": ("https://www.affare.tn", [(lambda p: "https://www.affare.tn/petites-annonces/tunisie/vehicule", None)]),
    }
    resultats = {}
    for nom, (base, liste) in plan.items():
        debut = time.time()
        try:
            if not permis(base, liste[0][0](1)):
                raise S.Bloque("robots.txt interdit la page de liste")
            if nom == "affare":
                lot = [x for x in S.affare_tout(lire_page, jour, an, PAUSE) if (x["date"] or jour) >= limite]
            else:
                lot = parcourir(nom, liste, limite, jour)
            resultats[nom] = (lot, None)
        except Exception as e:  # noqa: BLE001  (une source en panne n'arrête pas les autres)
            resultats[nom] = (None, f"{type(e).__name__}: {e}"[:300])
        print(f"{nom} : {len(resultats[nom][0] or [])} annonces, {round(time.time() - debut)} s, erreur : {resultats[nom][1]}", flush=True)
    # 27/12/2026 : annonces déposées chez nous (deposer/) ; 0 annonce = normal ([] sans erreur), service muet = celles d'hier gardées
    try:
        resultats["clicvia"] = (S.clicvia_page(lire_page(S.CLICVIA), an), None)
    except Exception as e:  # noqa: BLE001
        resultats["clicvia"] = (None, f"{type(e).__name__}: {e}"[:300])
    print(f"clicvia : {len(resultats['clicvia'][0] or [])} annonces déposées, erreur : {resultats['clicvia'][1]}", flush=True)
    return resultats


def depuis_compact(d):
    return [dict(zip(d["cols"], ligne)) for ligne in d.get("a", [])]


def vers_compact(annonces, jour):
    return {"maj": jour, "cols": COLONNES, "a": [[a.get(c) for c in COLONNES] for a in annonces]}


def doublons(annonces):
    """Même véhicule publié deux fois (même source et même id, ou même titre + prix + gouvernorat sur deux sources) : un seul gardé."""
    vus, cles, out = set(), set(), []
    for a in annonces:
        cle = (" ".join(a["titre"].lower().split()), a.get("prix"), a["gouv"]) if a.get("prix") else None
        if a["id"] in vus or (cle and cle in cles):
            continue
        vus.add(a["id"])
        if cle:
            cles.add(cle)
        out.append(a)
    return out


def relire_titres(annonces):
    """03/12/2026 : type des pièces et marque / modèle des motos relus dans le TITRE (aussi pour les annonces gardées d'avant et pour
    --hors-ligne) : la table des motos reconnaissait 37 motos sur 468, la nouvelle (vehicules.MOTO_MARQUES) bien plus."""
    for a in annonces:
        if a.get("cat") == "piece":
            a["tp"] = V.type_piece(a.get("titre"))
        elif a.get("cat") == "moto":
            mq, mo = V.moto_marque_modele(a.get("titre"))
            if mq and (mo or not a.get("modele")):
                a["marque"], a["modele"] = mq, mo


def main(argv):
    jour = dt.date.today().isoformat()
    an = dt.date.today().year
    limite = (dt.date.today() - dt.timedelta(days=S.MAX_AGE_JOURS)).isoformat()
    anciennes = depuis_compact(charger("annonces.json", {"cols": COLONNES, "a": []}))
    # 03/12/2026 : les annonces écartées au passage précédent sont relues avec les règles du jour (une règle corrigée les rend)
    deja = {a["id"] for a in anciennes}
    anciennes += [a for a in depuis_compact(charger("annonces-ecartees.json", {"cols": COLONNES, "a": []})) if a["id"] not in deja]
    etat = charger("sources-etat.json", {})
    if "--hors-ligne" in argv:
        annonces = anciennes
    else:
        res = lire_sources(jour, an)
        annonces = []
        for nom, (lot, err) in res.items():
            e = etat.setdefault(nom, {})
            if err is None and (lot or nom == "clicvia"):
                annonces += lot
                e.update(dernier_succes=jour, annonces=len(lot), panne_depuis=None, erreur=None)
            else:
                annonces += [a for a in anciennes if a["src"] == nom and (a.get("date") or "") >= limite]
                e.update(erreur=err or "aucune annonce lue", panne_depuis=e.get("panne_depuis") or jour)
        annonces.sort(key=lambda a: a.get("date") or "", reverse=True)
        annonces = doublons(annonces)
    relire_titres(annonces)
    rangees = IA.ranger_pieces(annonces)
    annonces, ecartees = IA.ecarter(annonces, int(jour[:4]))
    mesure = IA.estimer(annonces)
    histo = OB.mettre_a_jour(charger("historique-modeles.json", {}), annonces, jour)
    marche = OB.synthese(annonces, histo, jour)
    marche["ia"] = mesure
    marche["ecartees"] = IA.bilan_ecartees(ecartees, rangees)
    marche["par_cat"] = {c: sum(1 for a in annonces if a["cat"] == c) for c in sorted({a["cat"] for a in annonces})}
    marche["par_source"] = {s: sum(1 for a in annonces if a["src"] == s) for s in sorted({a["src"] for a in annonces})}
    marche["total"] = len(annonces)
    marche["location"] = sum(1 for a in annonces if a["tr"] == "location")
    bonnes = sorted([a for a in annonces if a.get("n") in (1, 2) and a.get("photo")], key=lambda a: a["ec"])[:30]
    genre = "bonnes"
    if len(bonnes) < 6:  # 02/12/2026 : pas assez de bonnes affaires (début de l'historique) -> dernières annonces avec photo et prix, titre honnête
        genre = "recentes"
        bonnes = [a for a in annonces if a["tr"] == "vente" and a.get("photo") and a.get("prix") and a["cat"] != "piece"][:30]
    ecrire("annonces.json", vers_compact(annonces, jour), compact=True)
    ecrire("annonces-accueil.json", dict(vers_compact(bonnes, jour), genre=genre), compact=True)
    ecrire("annonces-ecartees.json", dict(vers_compact(ecartees, jour), cols=COLONNES + ["raison"],
                                          a=[[a.get(c) for c in COLONNES + ["raison"]] for a in ecartees]), compact=True)
    ecrire("annonces-location.json", vers_compact([a for a in annonces if a["tr"] == "location"], jour), compact=True)
    annonces = [a for a in annonces]
    ecrire("marche.json", marche)
    ecrire("historique-modeles.json", histo, compact=True)
    im = charger("ia-mesure.json", {"historique": []})
    im["historique"] = [h for h in im["historique"] if h.get("jour") != jour] + [dict(mesure, jour=jour)]
    im["derniere"] = dict(mesure, jour=jour)
    ecrire("ia-mesure.json", im)
    if "--hors-ligne" not in argv:
        ecrire("sources-etat.json", etat)
    longue = [n for n, e in etat.items() if e.get("panne_depuis") and (dt.date.fromisoformat(jour) - dt.date.fromisoformat(e["panne_depuis"])).days > 2]
    print(f"{len(annonces)} annonces ; écartées (prix aberrant) : {len(ecartees)} ; rangées en pièces : {rangees} ; IA : {mesure['annonces_estimees']} estimées sur {mesure['annonces_utilisables']} utilisables, "
          f"erreur médiane {mesure['erreur_mediane_pct']} % ; sources en panne depuis plus de 2 jours : {longue or 'aucune'}")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8", newline="\n") as f:
            f.write(f"panne_longue={'oui' if longue else 'non'}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
