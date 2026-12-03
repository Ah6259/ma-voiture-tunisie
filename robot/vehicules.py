# -*- coding: utf-8 -*-
"""Lecture des FAITS d'une annonce de véhicule (VO.2, 02/12/2026) : catégorie, marque, modèle, année, kilométrage, énergie, boîte,
puissance fiscale, climatisation, vente ou location, neuf ou occasion, gouvernorat.

Fonctions pures (aucune lecture réseau), testées par tools/test_annonces.py. Le texte de l'annonce sert seulement à en tirer ces
faits : il n'est jamais gardé ni publié (même règle que l'Immobilier). Rien n'est deviné : un fait absent reste None.
"""
import re
import unicodedata

ANNEE_MAX = 2027          # une année plus grande est une faute de frappe (contrôlée à la collecte avec l'année du jour)


def sans_accents(t):
    t = unicodedata.normalize("NFKD", str(t or "")).encode("ascii", "ignore").decode()
    return re.sub(r"\s+", " ", t.lower()).strip()


# ---------------------------------------------------------------- catégories (10, comme la maquette C)
CATEGORIES = ["voiture", "moto", "utilitaire", "camion", "bus", "camping", "chantier", "agricole", "chariot", "piece"]
NOMS_CAT = {"voiture": "Voitures", "moto": "Motos", "utilitaire": "Utilitaires", "camion": "Camions", "bus": "Bus",
            "camping": "Camping-cars", "chantier": "Chantier", "agricole": "Agricole", "chariot": "Chariots", "piece": "Pièces"}

R_CAMPING = re.compile(r"\b(camping[ -]?car|caravane|fourgon amenage|van amenage|mobil[ -]?home)\b")
R_BUS = re.compile(r"\b(bus|minibus|mini bus|autocar|car de transport|louage)\b")
R_AGRI = re.compile(r"\b(tracteur|moissonneuse|remorque agricole|charrue|pulverisateur|motoculteur)\b|جرار|تراكتور")
R_CHANTIER = re.compile(r"\b(tractopelle|pelle(teuse)?|chargeuse|bulldozer|niveleuse|compacteur|grue|mini ?pelle|retro ?chargeuse|"
                        r"dumper|toupie|betonniere|jcb|caterpillar|bobcat|poclain)\b")
R_CHARIOT = re.compile(r"\b(chariot elevateur|chariot|transpalette|gerbeur|clark|fenwick)\b")
R_CAMION = re.compile(r"\b(camion|poids lourds?|semi[ -]?remorque|remorque|tracteur routier|benne|plateau|frigorifique|"
                      r"iveco|man tg[a-z]|scania|daf|renault trucks|nkr|npr|hino|actros|axor|volvo fh|foton|shacman|fuso|canter)\b|شاحنة")
R_UTILITAIRE = re.compile(r"\b(utilitaire|fourgon|fourgonnette|pick[ -]?up|pickup|camionnette|double cabine|simple cabine|"
                          r"partner|berlingo|kangoo|caddy|doblo|jumpy|expert|jumper|boxer|master|trafic|ducato|transit|"
                          r"sprinter|vito|crafter|hilux|d[ -]?max|l200|navara|ranger|amarok|t8|wingle|bt ?50|hiace|h1|h100|"
                          r"zoom|picanto van|berlingo van)\b|بيك ?اب|ايسوزو")
R_MOTO = re.compile(r"\b(moto|scooter|vespa|motocycle|cyclomoteur|mobylette|quad|103|booster|nmax|tmax|xmax|forza|rks|"
                    r"zimota|sym|kymco|piaggio|dirt|enduro|cross)\b|موتور|دراجة نارية|سكوتر")
R_PIECE = re.compile(r"\b(pieces?|piece de rechange|moteur|boite (de )?vitesses?|alternateur|demarreur|jantes?|pneus?|"
                     r"pare[ -]?(choc|brise)|retroviseur|phare|feu arriere|calculateur|radiateur|batterie|turbo|embrayage|"
                     r"amortisseurs?|portiere|capot|siege|autoradio|haut[ -]?parleurs?|dashcam|accessoires?|cabine|berceau|"
                     r"kit|filtre|culasse|injecteur|cardan|volant moteur)\b|قطع غيار")
R_VELO = re.compile(r"\b(velo|vtt|bicyclette|trottinette|btwin|rockrider)\b")


def categorie(titre, texte="", indice=None):
    """Catégorie du véhicule. `indice` : catégorie donnée par la rubrique de la source (voiture, moto, piece, utilitaire, engin,
    lourd) ; le titre la précise. None = pas un véhicule (vélo, terrain…)."""
    t = sans_accents(titre)
    brut = str(titre or "")
    if R_VELO.search(t):
        return None
    if indice == "piece":
        return "piece"
    if R_CAMPING.search(t):
        return "camping"
    if R_AGRI.search(t) or R_AGRI.search(brut):
        return "agricole"
    if R_CHANTIER.search(t):
        return "chantier"
    if R_CHARIOT.search(t):
        return "chariot"
    if indice == "moto" or (indice is None and (R_MOTO.search(t) or R_MOTO.search(brut))):
        return "moto"
    if R_BUS.search(t):
        return "bus"
    if indice in ("lourd", "utilitaire", "engin"):
        if R_CAMION.search(t) or R_CAMION.search(brut):
            return "camion"
        if indice == "engin":
            return "chantier"
        return "utilitaire"
    if indice == "voiture":
        # une pièce vendue dans la rubrique des voitures (« feu arrière Clio ») : titre court qui commence par la pièce
        if R_PIECE.match(t) and not re.search(r"\b(19|20)\d\d\b", t):
            return "piece"
        if R_CAMION.search(t) and not re.search(r"\b(clio|polo|golf|208|308)\b", t):
            return "camion"
        if R_UTILITAIRE.search(t) or R_UTILITAIRE.search(brut):
            return "utilitaire"
        return "voiture"
    if R_PIECE.match(t):
        return "piece"
    if R_CAMION.search(t):
        return "camion"
    if R_UTILITAIRE.search(t):
        return "utilitaire"
    return "voiture"


# ---------------------------------------------------------------- marques et modèles
# marque -> (motifs reconnus dans le titre, modèles connus : motif -> nom affiché). Modèles absents : 1er mot après la marque.
MARQUES = {
    "Peugeot": (r"peugeot|peugot|pejo|بيجو", {r"20[0-9]{2}": None, r"[1-9]0[0-9]{1,2}": None, r"partner": "Partner", r"expert": "Expert",
                                               r"boxer": "Boxer", r"landtrek": "Landtrek", r"rifter": "Rifter", r"traveller": "Traveller"}),
    "Renault": (r"renault|reno|رونو", {r"clio": "Clio", r"symbol": "Symbol", r"megane": "Mégane", r"kangoo": "Kangoo", r"captur": "Captur",
                                       r"fluence": "Fluence", r"scenic": "Scénic", r"master": "Master", r"trafic": "Trafic", r"express": "Express",
                                       r"koleos": "Koleos", r"kadjar": "Kadjar", r"laguna": "Laguna", r"twingo": "Twingo", r"duster": "Duster",
                                       r"taliant": "Taliant", r"austral": "Austral", r"arkana": "Arkana", r"r ?4\b": "4L", r"super ?5|r ?5\b": "R5",
                                       r"r ?9\b": "R9", r"r ?19\b": "R19", r"logan": "Logan"}),
    "Dacia": (r"dacia|داسيا", {r"logan": "Logan", r"sandero": "Sandero", r"duster": "Duster", r"lodgy": "Lodgy", r"dokker": "Dokker",
                               r"spring": "Spring", r"jogger": "Jogger"}),
    "Citroën": (r"citroen|citroën|citreon|ستروان", {r"c ?1\b": "C1", r"c ?3 aircross": "C3 Aircross", r"c ?3\b": "C3", r"c ?4\b": "C4",
                                                    r"c ?5\b": "C5", r"c[ -]?elysee": "C-Elysée", r"berlingo": "Berlingo", r"jumpy": "Jumpy",
                                                    r"jumper": "Jumper", r"xsara": "Xsara", r"saxo": "Saxo", r"nemo": "Nemo", r"ds ?3": "DS3",
                                                    r"c ?15\b": "C15", r"ami\b": "Ami"}),
    "Volkswagen": (r"volkswagen|volkswagon|vw|wolswagen|فولكسفاقن", {r"polo": "Polo", r"golf": "Golf", r"passat": "Passat", r"jetta": "Jetta",
                                                                     r"tiguan": "Tiguan", r"touareg": "Touareg", r"caddy": "Caddy",
                                                                     r"amarok": "Amarok", r"t-?roc": "T-Roc", r"t-?cross": "T-Cross",
                                                                     r"transporter|t ?[456]\b": "Transporter", r"crafter": "Crafter",
                                                                     r"up\b": "up!", r"scirocco": "Scirocco", r"virtus": "Virtus", r"taigo": "Taigo",
                                                                     r"bora": "Bora", r"touran": "Touran", r"id ?\.?[3-7]": "ID"}),
    "Kia": (r"kia|كيا", {r"picanto": "Picanto", r"rio": "Rio", r"cerato": "Cerato", r"sportage": "Sportage", r"sorento": "Sorento",
                         r"seltos": "Seltos", r"sonet": "Sonet", r"stonic": "Stonic", r"pegas": "Pegas", r"k ?2700|k ?2500": "K2700",
                         r"soul": "Soul", r"carens": "Carens", r"optima": "Optima", r"ceed": "Ceed", r"niro": "Niro", r"carnival": "Carnival"}),
    "Hyundai": (r"hyundai|hyunday|hundai|hyandai|hyundia|هيونداي", {r"grand ?i ?10|i ?10": "i10", r"i ?20": "i20", r"i ?30": "i30", r"accent": "Accent",
                                                    r"elantra": "Elantra", r"tucson": "Tucson", r"santa ?fe": "Santa Fe", r"creta": "Creta",
                                                    r"atos": "Atos", r"getz": "Getz", r"h ?1\b": "H1", r"h ?100": "H100", r"kona": "Kona", r"ix ?35": "ix35", r"ix ?25": "ix25",
                                                    r"venue": "Venue", r"bayon": "Bayon", r"ioniq": "Ioniq", r"sonata": "Sonata",
                                                    r"staria": "Staria", r"porter": "Porter"}),
    "Toyota": (r"toyota|تويوتا", {r"yaris": "Yaris", r"corolla": "Corolla", r"hilux|hi\.?lux": "Hilux", r"rav[ -]?4": "RAV4",
                                  r"land ?cruiser|prado": "Land Cruiser", r"hiace": "Hiace", r"auris": "Auris", r"c-?hr": "C-HR",
                                  r"fortuner": "Fortuner", r"rush": "Rush", r"agya": "Agya", r"camry": "Camry", r"prius": "Prius"}),
    "Suzuki": (r"suzuki|سوزوكي", {r"swift": "Swift", r"celerio|cerelo|celirio": "Celerio", r"alto": "Alto", r"vitara": "Vitara", r"jimny": "Jimny",
                                  r"dzire|dzair|dezire": "Dzire", r"baleno": "Baleno", r"s-?presso": "S-Presso", r"ertiga": "Ertiga", r"maruti": "Maruti",
                                  r"super ?carry|carry": "Carry", r"ciaz": "Ciaz"}),
    "Fiat": (r"fiat|فيات", {r"punto": "Punto", r"tipo": "Tipo", r"500": "500", r"panda": "Panda", r"uno": "Uno", r"doblo": "Doblò",
                            r"fiorino": "Fiorino", r"ducato": "Ducato", r"palio": "Palio", r"siena": "Siena", r"linea": "Linea",
                            r"strada": "Strada", r"fullback": "Fullback"}),
    "Mercedes": (r"mercedes|mercedes-benz|merc|مرسيدس", {r"classe ?a|\ba ?(1[468]0|2[0-5]0|35|45)\b": "Classe A",
                                                        r"classe ?c|\bc ?(1[0-9]0|2[0-9]0|3[0-9]0|43|63)\b": "Classe C",
                                                        r"classe ?e|\be ?(2[0-9]0|3[0-9]0|4[0-9]0|63)\b": "Classe E", r"classe ?s": "Classe S",
                                                        r"cla": "CLA", r"gla": "GLA", r"glc": "GLC", r"gle": "GLE", r"classe ?g|g ?63": "Classe G",
                                                        r"classe ?b": "Classe B", r"vito": "Vito", r"sprinter": "Sprinter", r"citan": "Citan",
                                                        r"classe ?v": "Classe V", r"classe ?b|\bb ?1[5-8]0": "Classe B", r"ml ?[0-9]{3}|classe ?m": "Classe M",
                                                        r"clk": "CLK", r"cls": "CLS", r"slk": "SLK", r"w ?115": "W115", r"190": "190", r"actros": "Actros", r"axor": "Axor"}),
    "BMW": (r"bmw|بي ام", {r"serie ?1|\b11[68][id]?\b|\b12[05][id]?\b(?!\s?\d{3}\b)": "Série 1", r"\bx ?1\b": "X1", r"\bx ?2\b": "X2", r"\bx ?3\b": "X3", r"\bx ?4\b": "X4", r"\bx ?5\b": "X5", r"\bx ?6\b": "X6", r"\bx ?7\b": "X7", r"serie ?2": "Série 2", r"serie ?3|\b3[0-9]{2}[id]\b|\b3[23]0\b|\be ?(46|90)\b|\bf ?30\b|\bg ?20\b": "Série 3",
                           r"serie ?4": "Série 4", r"serie ?5|\b5[0-9]{2}[id]?\b|\be ?39\b|\be ?60\b|\bf ?10\b|\bg ?30\b": "Série 5", r"serie ?7": "Série 7", r"x ?1\b": "X1", r"x ?2\b": "X2",
                           r"x ?3\b": "X3", r"x ?4\b": "X4", r"x ?5\b": "X5", r"x ?6\b": "X6", r"i ?3\b": "i3", r"z ?4": "Z4"}),
    "Audi": (r"audi|اودي", {r"a ?1\b": "A1", r"a ?3\b": "A3", r"a ?4\b": "A4", r"a ?5\b": "A5", r"a ?6\b": "A6", r"a ?8\b": "A8",
                            r"q ?2\b": "Q2", r"q ?3\b": "Q3", r"q ?5\b": "Q5", r"q ?7\b": "Q7", r"q ?8\b": "Q8", r"tt\b": "TT"}),
    "Seat": (r"seat|سيات", {r"ibiza": "Ibiza", r"leon": "Leon", r"arona|arouna": "Arona", r"ateca": "Ateca", r"toledo": "Toledo", r"cordoba": "Cordoba",
                            r"tarraco": "Tarraco"}),
    "Skoda": (r"skoda|سكودا", {r"fabia": "Fabia", r"octavia": "Octavia", r"rapid": "Rapid", r"superb": "Superb", r"kodiaq": "Kodiaq",
                               r"karoq": "Karoq", r"kamiq": "Kamiq", r"scala": "Scala", r"kushaq": "Kushaq", r"slavia": "Slavia"}),
    "Opel": (r"opel|اوبل", {r"corsa": "Corsa", r"astra|astara": "Astra", r"insignia": "Insignia", r"mokka": "Mokka", r"crossland": "Crossland",
                            r"grandland": "Grandland", r"combo": "Combo", r"vectra": "Vectra", r"zafira": "Zafira", r"meriva": "Meriva",
                            r"vivaro": "Vivaro", r"movano": "Movano", r"agila": "Agila"}),
    "Ford": (r"ford|فورد", {r"fiesta": "Fiesta", r"focus": "Focus", r"ranger": "Ranger", r"transit": "Transit", r"kuga": "Kuga",
                            r"ecosport": "EcoSport", r"figo|fugo": "Figo", r"fusion": "Fusion", r"mondeo": "Mondeo", r"ka\b": "Ka", r"puma": "Puma", r"connect": "Transit Connect"}),
    "Nissan": (r"nissan|نيسان", {r"micra": "Micra", r"sunny": "Sunny", r"qashqai": "Qashqai", r"juke": "Juke", r"navara": "Navara",
                                 r"x-?trail": "X-Trail", r"patrol": "Patrol", r"tiida": "Tiida", r"almera": "Almera", r"np ?300": "NP300",
                                 r"magnite": "Magnite", r"kicks": "Kicks"}),
    "Mitsubishi": (r"mitsubishi|ميتسوبيشي", {r"l ?200": "L200", r"pajero": "Pajero", r"lancer": "Lancer", r"asx": "ASX", r"outlander": "Outlander",
                                             r"space ?star": "Space Star", r"attrage": "Attrage", r"canter": "Canter"}),
    "Isuzu": (r"isuzu|usuzi|izuzu|ايسوزو", {r"d[ -]?max": "D-Max", r"nkr": "NKR", r"npr": "NPR", r"nqr": "NQR", r"mu-?x": "MU-X"}),
    "Chery": (r"chery|cherry|شيري", {r"tiggo ?2": "Tiggo 2", r"tiggo ?3": "Tiggo 3", r"tiggo ?4": "Tiggo 4", r"tiggo ?7": "Tiggo 7",
                                     r"tiggo ?8": "Tiggo 8", r"arrizo": "Arrizo", r"qq": "QQ", r"tiggo": "Tiggo", r"a ?3": "A3"}),
    "Geely": (r"geely|جيلي", {r"coolray": "Coolray", r"emgrand": "Emgrand", r"gx ?3": "GX3", r"azkarra": "Azkarra", r"tugella": "Tugella",
                              r"okavango": "Okavango", r"atlas": "Atlas", r"monjaro": "Monjaro"}),
    "MG": (r"\bmg\b|morris garages", {r"mg ?3|\b3\b": "MG3", r"mg ?5|\b5\b": "MG5", r"zs": "ZS", r"hs": "HS", r"rx ?5": "RX5", r"gt\b": "GT",
                                      r"mg ?4|\b4\b": "MG4", r"rx ?8": "RX8"}),
    "Haval": (r"haval|great wall|gwm", {r"jolion": "Jolion", r"h ?6": "H6", r"h ?2": "H2", r"wingle": "Wingle", r"poer": "Poer"}),
    "BYD": (r"\bbyd\b", {r"atto ?3": "Atto 3", r"dolphin": "Dolphin", r"seal": "Seal", r"song": "Song", r"han": "Han", r"tang": "Tang"}),
    "Mahindra": (r"mahindra|mahandra", {r"scorpio": "Scorpio", r"pik ?up|pick ?up": "Pik-Up", r"xuv": "XUV", r"kuv": "KUV", r"bolero": "Bolero"}),
    "Tata": (r"\btata\b", {r"xenon": "Xenon", r"indica": "Indica", r"nexon": "Nexon", r"tiago": "Tiago", r"super ace|ace": "Ace"}),
    "JAC": (r"\bjac\b", {r"t ?8": "T8", r"t ?6": "T6", r"s ?2": "S2", r"s ?3": "S3", r"j ?7": "J7"}),
    "Foton": (r"foton", {r"tunland": "Tunland", r"aumark": "Aumark", r"view": "View"}),
    "DFSK": (r"dfsk|dongfeng", {r"glory": "Glory", r"c ?31": "C31", r"k ?01": "K01"}),
    "Chevrolet": (r"chevrolet|chevrolait|شفرولي", {r"spark": "Spark", r"aveo": "Aveo", r"cruze": "Cruze", r"captiva": "Captiva", r"optra": "Optra",
                                                   r"sail": "Sail", r"lacetti": "Lacetti"}),
    "Honda": (r"honda|هوندا", {r"civic": "Civic", r"jazz": "Jazz", r"cr-?v": "CR-V", r"accord": "Accord", r"hr-?v": "HR-V", r"city": "City",
                               r"forza": "Forza", r"pcx": "PCX", r"sh\b": "SH", r"cbr": "CBR"}),
    "Mazda": (r"mazda", {r"mazda ?2|\b2\b": "2", r"mazda ?3|\b3\b": "3", r"mazda ?6|\b6\b": "6", r"cx-?3": "CX-3", r"cx-?5": "CX-5", r"cx-?9": "CX-9",
                         r"bt-?50": "BT-50"}),
    "Jeep": (r"jeep", {r"renegade|renegate": "Renegade", r"compass": "Compass", r"wrangler": "Wrangler", r"cherokee": "Cherokee"}),
    "Land Rover": (r"land ?rover|range ?rover", {r"evoque": "Evoque", r"velar": "Velar", r"sport": "Range Rover Sport", r"defender": "Defender",
                                                 r"discovery": "Discovery", r"freelander": "Freelander"}),
    "Porsche": (r"porsche", {r"cayenne": "Cayenne", r"macan": "Macan", r"911": "911", r"panamera": "Panamera"}),
    "Alfa Romeo": (r"alfa ?romeo|\balfa\b", {r"giulietta": "Giulietta", r"giulia": "Giulia", r"mito": "MiTo", r"stelvio": "Stelvio", r"147": "147",
                                             r"159": "159", r"156": "156"}),
    "Volvo": (r"volvo", {r"xc ?40": "XC40", r"xc ?60": "XC60", r"xc ?90": "XC90", r"s ?40": "S40", r"s ?60": "S60", r"fh": "FH", r"fm": "FM"}),
    "Iveco": (r"iveco", {r"daily": "Daily", r"eurocargo": "Eurocargo", r"35c|35s": "Daily", r"stralis": "Stralis"}),
    "Smart": (r"\bsmart\b", {r"fortwo": "Fortwo", r"forfour": "Forfour"}),
    "Mini": (r"\bmini\b(?! ?(pelle|bus|van))", {r"cooper": "Cooper", r"countryman": "Countryman", r"one": "One"}),
    "SsangYong": (r"ssang ?yong|ssanyong|sangyong", {r"actyon": "Actyon", r"korando": "Korando", r"tivoli": "Tivoli", r"rexton": "Rexton"}),
    "DS": (r"\bds\b(?= ?[3-9])", {r"ds ?3|\b3\b": "DS3", r"ds ?4|\b4\b": "DS4", r"ds ?5|\b5\b": "DS5", r"ds ?7|\b7\b": "DS7"}),
    "Lada": (r"\blada\b", {r"niva": "Niva", r"granta": "Granta"}),
    "Tesla": (r"tesla", {r"model ?3": "Model 3", r"model ?y": "Model Y", r"model ?s": "Model S"}),
    "Cupra": (r"cupra", {r"formentor": "Formentor", r"born": "Born", r"leon": "Leon"}),
    "Baic": (r"\bbaic\b", {r"x ?35": "X35", r"x ?55": "X55", r"bj ?40": "BJ40"}),
    "Jetour": (r"jetour", {r"x ?70": "X70", r"dashing": "Dashing"}),
    "Changan": (r"changan", {r"cs ?35": "CS35", r"cs ?55": "CS55", r"alsvin": "Alsvin"}),
    "Wallyscar": (r"wallys|wallyscar", {r"iris": "Iris", r"izis": "Izis", r"719": "719"}),
    # deux-roues
    "Yamaha": (r"yamaha", {r"nmax": "NMAX", r"tmax": "TMAX", r"xmax": "XMAX", r"mt-?0?7": "MT-07", r"mt-?0?9": "MT-09", r"r1\b": "R1", r"vmax": "VMAX"}),
    "Vespa": (r"vespa", {r"primavera": "Primavera", r"sprint": "Sprint", r"gts": "GTS"}),
    "Piaggio": (r"piaggio", {r"liberty": "Liberty", r"beverly": "Beverly", r"medley": "Medley"}),
    "SYM": (r"\bsym\b", {r"symphony": "Symphony", r"jet": "Jet", r"crox": "Crox", r"orbit": "Orbit"}),
    "Kymco": (r"kymco", {r"agility": "Agility", r"people": "People", r"like": "Like", r"xciting": "Xciting"}),
    "Zimota": (r"zimota", {r"rks": "RKS", r"vrx": "VRX"}),
    "Peugeot Motocycles": (r"\b103\b|peugeot 103|kisbee|django", {r"103": "103", r"kisbee": "Kisbee", r"django": "Django"}),
    "Suzuki Moto": (r"burgman|gsx", {r"burgman": "Burgman", r"gsx": "GSX"}),
    "Kawasaki": (r"kawasaki", {r"ninja": "Ninja", r"z ?[0-9]{3}": "Z"}),
    "KTM": (r"\bktm\b", {r"duke": "Duke", r"exc": "EXC"}),
    "Harley-Davidson": (r"harley", {}),
    # engins
    "New Holland": (r"new ?holland", {}), "Massey Ferguson": (r"massey|ferguson", {}), "John Deere": (r"john ?deere", {}),
    "Caterpillar": (r"caterpillar|\bcat\b", {}), "JCB": (r"\bjcb\b", {}), "Komatsu": (r"komatsu", {}), "Hyundai Engins": (r"robex", {}),
    "Scania": (r"scania", {}), "MAN": (r"\bman\b(?= tg| camion| truck)", {}), "DAF": (r"\bdaf\b", {}), "Hino": (r"\bhino\b", {}),
    "Shacman": (r"shacman", {}), "Renault Trucks": (r"renault trucks|premium 4[0-9]0|kerax|midlum", {}),
}
_MARQUES_RE = [(m, re.compile(r"(?<![a-z0-9])(?:" + p + r")(?![a-z0-9])")) for m, (p, _) in MARQUES.items()]
# un modèle seul dans le titre, sans marque (« Clio 4 », « Polo 8 », « 208 Allure ») : modèle très connu -> marque
MODELE_SEUL = [(re.compile(r"(?<![a-z0-9])" + p + r"(?![a-z]|\d{3})"), mq, mo) for p, mq, mo in [
    (r"clio", "Renault", "Clio"), (r"symbol", "Renault", "Symbol"), (r"megane", "Renault", "Mégane"), (r"kangoo", "Renault", "Kangoo"),
    (r"polo", "Volkswagen", "Polo"), (r"golf", "Volkswagen", "Golf"), (r"passat", "Volkswagen", "Passat"), (r"tiguan", "Volkswagen", "Tiguan"),
    (r"caddy", "Volkswagen", "Caddy"), (r"picanto", "Kia", "Picanto"), (r"sportage", "Kia", "Sportage"), (r"cerato", "Kia", "Cerato"),
    (r"grand ?i ?10|i ?10", "Hyundai", "i10"), (r"i ?20", "Hyundai", "i20"), (r"tucson", "Hyundai", "Tucson"), (r"accent", "Hyundai", "Accent"),
    (r"(?:20[0-9]|30[0-9]|20[0-9]{2}|30[0-9]{2})", "Peugeot", None), (r"partner", "Peugeot", "Partner"), (r"logan", "Dacia", "Logan"),
    (r"sandero", "Dacia", "Sandero"), (r"duster", "Dacia", "Duster"), (r"berlingo", "Citroën", "Berlingo"), (r"c[ -]?elysee", "Citroën", "C-Elysée"),
    (r"yaris", "Toyota", "Yaris"), (r"corolla", "Toyota", "Corolla"), (r"hilux", "Toyota", "Hilux"), (r"swift", "Suzuki", "Swift"),
    (r"celerio", "Suzuki", "Celerio"), (r"punto", "Fiat", "Punto"), (r"tipo", "Fiat", "Tipo"), (r"ibiza", "Seat", "Ibiza"),
    (r"fabia", "Skoda", "Fabia"), (r"octavia", "Skoda", "Octavia"), (r"corsa", "Opel", "Corsa"), (r"astra", "Opel", "Astra"),
    (r"fiesta", "Ford", "Fiesta"), (r"d[ -]?max", "Isuzu", "D-Max"), (r"l ?200", "Mitsubishi", "L200"), (r"coolray", "Geely", "Coolray"),
    (r"tiggo ?[2-8]?", "Chery", None), (r"jolion", "Haval", "Jolion"), (r"mg ?3", "MG", "MG3"), (r"mg ?5", "MG", "MG5"), (r"mg ?zs", "MG", "ZS"),
    (r"zs", "MG", "ZS"), (r"rio", "Kia", "Rio"), (r"seltos", "Kia", "Seltos"), (r"creta", "Hyundai", "Creta"), (r"atos", "Hyundai", "Atos"),
    (r"saxo", "Citroën", "Saxo"), (r"c ?3", "Citroën", "C3"), (r"c ?4", "Citroën", "C4"), (r"ds ?[3-7]", "DS", None),
    (r"ponto|punto", "Fiat", "Punto"), (r"virtus|vertus", "Volkswagen", "Virtus"), (r"r ?9|r ?19", "Renault", None), (r"ix ?35", "Hyundai", "ix35"),
    (r"countryman", "Mini", "Countryman"), (r"x ?[1-6]", "BMW", None), (r"kuv", "Mahindra", "KUV"), (r"tiago", "Tata", "Tiago"),
    (r"korando|actyon", "SsangYong", None), (r"h-?1", "Hyundai", "H1"), (r"berlingot", "Citroën", "Berlingo"), (r"xsara", "Citroën", "Xsara"), (r"twingo", "Renault", "Twingo"), (r"captur", "Renault", "Captur"),
    (r"nmax", "Yamaha", "NMAX"), (r"tmax", "Yamaha", "TMAX"), (r"jumper", "Citroën", "Jumper"), (r"boxer", "Peugeot", "Boxer"),
    (r"master", "Renault", "Master"), (r"trafic", "Renault", "Trafic"), (r"ducato", "Fiat", "Ducato"), (r"doblo", "Fiat", "Doblò"),
    (r"transit", "Ford", "Transit"), (r"sprinter", "Mercedes", "Sprinter"), (r"vito", "Mercedes", "Vito"), (r"nkr", "Isuzu", "NKR")]]
MOTS_VIDES = {"a", "vendre", "vend", "occasion", "tres", "bon", "etat", "belle", "neuf", "neuve", "voiture", "urgent", "la", "le", "les",
              "de", "du", "en", "et", "avec", "pour", "une", "un", "jolie", "super", "top", "propre", "location", "louer", "a louer"}


def _modele(marque, reste):
    """Modèle dans le texte qui suit la marque : modèle connu de la marque, sinon None (jamais un mot pris au hasard)."""
    modeles = MARQUES[marque][1]
    for p, nom in modeles.items():
        for m in re.finditer(r"(?<![a-z0-9])(" + p + r")(?![a-z]|\d{4})", reste):
            if nom is None:                      # Peugeot : le numéro EST le modèle (208, 3008, 405) ; « 2021 » = une année
                n = m.group(1).replace(" ", "")
                if n in PEUGEOT_NUMEROS:
                    return n
                continue
            return nom
    return None


PEUGEOT_NUMEROS = {"104", "106", "107", "108", "205", "206", "207", "208", "301", "306", "307", "308", "309", "405", "406", "407", "408", "508",
                   "605", "607", "2008", "3008", "5008", "4007", "4008", "404", "504", "505", "305", "806", "807", "1007"}


def marque_modele(titre, texte=""):
    """(marque, modèle) d'après le titre (puis le début du texte si le titre ne dit rien). None quand on ne sait pas."""
    for source in (sans_accents(titre), sans_accents(texte)[:160]):
        if not source:
            continue
        brut = source
        for marque, rx in _MARQUES_RE:
            m = rx.search(brut)
            if m:
                apres = brut[m.end():] + " " + brut[:m.start()]
                return marque, _modele(marque, apres)
        for rx, mq, mo in MODELE_SEUL:
            m = rx.search(brut)
            if m:
                if mo is None and mq == "Peugeot":
                    n = m.group(0).replace(" ", "")
                    if n in PEUGEOT_NUMEROS and not re.fullmatch(r"20[0-2][0-9]", n):
                        return mq, n
                    continue
                if mo is None:
                    mo = _modele(mq, m.group(0))
                return mq, mo
    # titre arabe (« بيجو 208 ») : marques en arabe
    for marque, rx in _MARQUES_RE:
        m = rx.search(str(titre or ""))
        if m:
            return marque, _modele(marque, sans_accents(titre))
    return None, None


# ---------------------------------------------------------------- faits chiffrés
R_ANNEE_CLE = re.compile(r"(?:annee|modele|model|mise en circulation|mec|circulation|immatricule|1ere main|premiere main|sortie)\D{0,12}"
                         r"(?:\d{1,2}[/.-])?((?:19[89]|20[0-2])\d)")
R_ANNEE = re.compile(r"(?<![\d.,])((?:19[89]|20[0-2])\d)(?![\d.,]| ?(?:km|cc|dt|dinars?|d\b|mille|m\b))")
R_KM = re.compile(r"(?<![\d.,])(\d{1,3}(?:[ .,]\d{3})+|\d{1,7})\s?(?:000\s?)?(km|klm|kms|kilometres?|كلم)\b", re.I)
R_KM_MILLE = re.compile(r"(\d{1,3})\s?(?:mille|m)\s?(?:km|klm|kms)\b")


R_KM_CLE = re.compile(r"\b(?:kilometrage|kilometres?|km|klm|compteur)\b\s?[:=]?\s?(\d{1,3}(?:[ .,]\d{3})+|\d{4,7})(?!\d)")


def annee_de(titre, texte="", annee_max=ANNEE_MAX):
    """Année du modèle : d'abord après « année / modèle / mise en circulation », puis un nombre seul dans le titre, puis le texte."""
    t, x = sans_accents(titre), sans_accents(texte)
    for s in (t + " " + x,):
        m = R_ANNEE_CLE.search(s)
        if m and 1980 <= int(m.group(1)) <= annee_max:
            return int(m.group(1))
    for s in (t, x):
        for m in R_ANNEE.finditer(s):
            a = int(m.group(1))
            if 1980 <= a <= annee_max:
                return a
    return None


def km_de(titre, texte=""):
    """Kilométrage en km (entier) ; « 124.000 km », « 124 000km », « 124000 klm », « 124 mille km ». None si absent ou absurde."""
    s = sans_accents(titre) + " | " + sans_accents(texte)
    m = R_KM_MILLE.search(s)
    if m:
        return int(m.group(1)) * 1000
    m = R_KM_CLE.search(s)
    if m:
        n = int(re.sub(r"[ .,]", "", m.group(1)))
        if 1000 <= n <= 1_500_000:
            return n
    for m in R_KM.finditer(s):
        brut = m.group(1)
        n = int(re.sub(r"[ .,]", "", brut))
        if re.search(r"\d\s?000\s?(km|klm|kms)", m.group(0)) and n < 1000 and " 000" in m.group(0):
            n *= 1000
        if n == 0:
            return 0
        if n < 1000:
            # « 124 km » seul = sans doute 124 000 (écrit en milliers) ; « 1.4 » = cylindrée : non repris (jamais deviné)
            continue
        if n <= 1_500_000:
            return n
    if re.search(r"\b(0 ?km|zero ?km)\b", s):
        return 0
    return None


R_ESSENCE = re.compile(r"\b(essence|benzine|sans plomb|tsi|tfsi|puretech|vti|gdi|mpi)\b|بنزين")
R_DIESEL = re.compile(r"\b(diesel|gasoil|gazoil|tdi|hdi|dci|crdi|blue ?hdi|d-4d|multijet|cdi|tdci|jtd)\b|مازوط|ديزل")
R_HYBRIDE = re.compile(r"\b(hybride|hybrid|hev|phev|plug-in)\b|هجين")
R_ELEC = re.compile(r"\b((voiture|vehicule|moteur|motorisation|energie|carburant|100 ?%) electrique|electric)\b|سيارة كهربائية")
R_ELEC_TITRE = re.compile(r"\b(electrique|electric|ev)\b|كهربائي")
R_GPL = re.compile(r"\b(gpl|gaz|gas)\b")
R_AUTO = re.compile(r"\b(automatique|bva|boite auto|auto\b|dsg|cvt|tiptronic|edc|eat ?[68])\b|اوتوماتيك|أوتوماتيك")
R_MANU = re.compile(r"\b(manuelle|bvm|boite manuelle|mecanique)\b|يدوي")
R_CV = re.compile(r"\b(\d{1,2}) ?(?:cv|chevaux fiscaux|ch fiscaux|puissance fiscale)\b")
R_CLIM_NON = re.compile(r"\b(sans (la )?clim\w*|pas de clim\w*|clim\w* (en panne|hs|ne marche pas|a recharger))\b")
R_CLIM = re.compile(r"\b(clim|climatisation|climatiseur|climatise|clima|a/c|air conditionne)\b|مكيف|كليماتيزور")
R_LOCATION = re.compile(r"\b(location|a louer|louer|loue|rent a car|par jour|/ ?jour|par mois|longue duree)\b|كراء|للكراء")
R_NEUF = re.compile(r"\b(neuf|neuve|0 ?km|zero ?km|jamais roule|new)\b")


def energie_de(titre, texte=""):
    s = sans_accents(titre) + " " + sans_accents(texte)
    brut = str(titre or "") + " " + str(texte or "")
    if R_ELEC.search(s) or R_ELEC.search(brut) or R_ELEC_TITRE.search(sans_accents(titre)):
        if not R_HYBRIDE.search(s):
            return "electrique"
    if R_HYBRIDE.search(s) or R_HYBRIDE.search(brut):
        if not re.search(r"non hybride", s):
            return "hybride"
    d, e = bool(R_DIESEL.search(s) or R_DIESEL.search(brut)), bool(R_ESSENCE.search(s) or R_ESSENCE.search(brut))
    if d and not e:
        return "diesel"
    if e and not d:
        return "essence+gpl" if R_GPL.search(s) else "essence"
    return None


def boite_de(titre, texte=""):
    s = sans_accents(titre) + " " + sans_accents(texte)
    brut = str(titre or "") + " " + str(texte or "")
    a, m = bool(R_AUTO.search(s) or R_AUTO.search(brut)), bool(R_MANU.search(s) or R_MANU.search(brut))
    if a and not m:
        return "automatique"
    if m and not a:
        return "manuelle"
    return None


def cv_de(titre, texte=""):
    m = R_CV.search(sans_accents(titre) + " " + sans_accents(texte))
    if m and 2 <= int(m.group(1)) <= 40:
        return int(m.group(1))
    return None


def clim_de(titre, texte=""):
    """1 = climatisation écrite, 0 = « sans clim » écrit, None = rien dit (la comparaison de prix ne mélange pas 1 et 0)."""
    s = sans_accents(titre) + " " + sans_accents(texte)
    if R_CLIM_NON.search(s):
        return 0
    if R_CLIM.search(s) or R_CLIM.search(str(texte or "")):
        return 1
    return None


def transaction_de(titre, texte=""):
    s = sans_accents(titre) + " " + sans_accents(texte)[:200]
    if R_LOCATION.search(s) or R_LOCATION.search(str(titre or "")):
        if not re.search(r"\b(a vendre|vente|vend)\b|للبيع", s):
            return "location"
        if re.search(r"location|louer|كراء", sans_accents(titre)):
            return "location"
    return "vente"


def etat_de(titre, texte="", km=None, annee=None, annee_jour=2026):
    """« neuf » si le titre le dit et que rien ne le contredit (kilométrage > 1 000, année ancienne), sinon « occasion »."""
    s = sans_accents(titre) + " " + sans_accents(texte)[:200]
    if km is not None and km > 1000:
        return "occasion"
    if annee is not None and annee < annee_jour - 1:
        return "occasion"
    if R_NEUF.search(sans_accents(titre)) or (km == 0) or re.search(r"\b(0 ?km|zero ?km|jamais roule)\b", s):
        if not re.search(r"\b(comme neu[fv]e?|etat neuf|tres bon etat|propre)\b", s):
            return "neuf"
    return "occasion"


# ---------------------------------------------------------------- lieux
GOUVERNORATS = {
    "tunis": "Tunis", "ariana": "Ariana", "ben-arous": "Ben Arous", "manouba": "Manouba", "nabeul": "Nabeul", "zaghouan": "Zaghouan",
    "bizerte": "Bizerte", "beja": "Béja", "jendouba": "Jendouba", "le-kef": "Le Kef", "siliana": "Siliana", "sousse": "Sousse",
    "monastir": "Monastir", "mahdia": "Mahdia", "sfax": "Sfax", "kairouan": "Kairouan", "kasserine": "Kasserine", "sidi-bouzid": "Sidi Bouzid",
    "gabes": "Gabès", "medenine": "Médenine", "tataouine": "Tataouine", "gafsa": "Gafsa", "tozeur": "Tozeur", "kebili": "Kébili"}
NOMS_AR = {"tunis": "تونس", "ariana": "أريانة", "ben-arous": "بن عروس", "manouba": "منوبة", "nabeul": "نابل", "zaghouan": "زغوان",
           "bizerte": "بنزرت", "beja": "باجة", "jendouba": "جندوبة", "le-kef": "الكاف", "siliana": "سليانة", "sousse": "سوسة",
           "monastir": "المنستير", "mahdia": "المهدية", "sfax": "صفاقس", "kairouan": "القيروان", "kasserine": "القصرين",
           "sidi-bouzid": "سيدي بوزيد", "gabes": "قابس", "medenine": "مدنين", "tataouine": "تطاوين", "gafsa": "قفصة", "tozeur": "توزر",
           "kebili": "قبلي"}
_ALIAS = {"kef": "le-kef", "el kef": "le-kef", "la manouba": "manouba", "mednine": "medenine", "beja ": "beja", "sidi bou zid": "sidi-bouzid",
          "kebilli": "kebili", "gabes ": "gabes", "grand tunis": "tunis"}


def gouvernorat(nom):
    s = sans_accents(nom).replace("-", " ").strip()
    if not s:
        return None
    for slug in GOUVERNORATS:
        if s == slug.replace("-", " ") or s == sans_accents(GOUVERNORATS[slug]):
            return slug
    if s in _ALIAS:
        return _ALIAS[s]
    for slug in GOUVERNORATS:
        if re.search(r"\b" + slug.replace("-", " ") + r"\b", s):
            return slug
    for a, slug in _ALIAS.items():
        if re.search(r"\b" + a.strip() + r"\b", s):
            return slug
    return None


# ---------------------------------------------------------------- prix
def prix_plausible(prix, cat, transaction):
    """Prix en DT gardé seulement s'il est plausible pour la catégorie ; 35 500 000 (millimes) -> 35 500 ; « 99 » -> None."""
    try:
        p = float(prix)
    except (TypeError, ValueError):
        return None
    if p <= 0:
        return None
    if transaction == "location":
        return int(p) if 20 <= p <= 20000 else None
    mini, maxi = {"voiture": (3000, 1_500_000), "utilitaire": (3000, 1_500_000), "camion": (5000, 3_000_000), "bus": (5000, 3_000_000),
                  "camping": (5000, 1_500_000), "chantier": (5000, 3_000_000), "agricole": (2000, 2_000_000), "chariot": (2000, 500_000),
                  "moto": (300, 300_000), "piece": (5, 200_000)}.get(cat, (300, 3_000_000))
    if p > maxi and mini <= p / 1000 <= maxi:
        p = p / 1000
    if 30 <= p < 1000 and cat in ("voiture", "utilitaire") and mini <= p * 1000 <= maxi and float(p) != int(p):
        p = p * 1000                                         # « 35.5 » = 35 500 DT (écrit en mille dinars)
    return int(round(p)) if mini <= p <= maxi else None


# ---------------------------------------------------------------- critères du panneau de filtres (03/12/2026, étude « meilleurs sites
# du monde » § 3, reproche d'Ahmed : « nombre de places » manquait). Même règle : un fait n'existe que s'il est ÉCRIT (titre, texte, ou fait
# structuré de la source) ; la seule table est celle des carrosseries de modèles courants (une Clio est une citadine, un Hilux un pick-up).
_CHIFFRES_AR = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")


def brut_ar(t):
    """Texte brut pour les motifs arabes : chiffres arabes -> 0-9, hamza des alifs et tashkil retirés, minuscules."""
    t = str(t or "").translate(_CHIFFRES_AR).lower()
    t = re.sub(r"[أإآ]", "ا", t).replace("ى", "ي")
    return re.sub(r"[ً-ْـ]", "", t)


def _deux(titre, texte):
    return sans_accents(titre).translate(_CHIFFRES_AR), sans_accents(texte).translate(_CHIFFRES_AR), brut_ar(f"{titre} {texte}")


R_PLACES = re.compile(r"(?<![\d.,])(\d{1,2}) ?(?:places?|plc|sieges|seats|personnes)\b|"
                      r"\b(?:nombre de |nbre de |nb de )?(?:places|sieges)(?: assises)? ?:? ?(\d{1,2})(?![\d.,])")
R_PLACES_MOT = re.compile(r"\b(deux|quatre|cinq|six|sept|huit|neuf) places\b")
R_PLACES_AR = re.compile(r"(?<![\d.,])(\d{1,2}) ?(?:بلايص|بلاصات|بلاصه|بلاصة|مقاعد|مقعد|كراسي|كرسي|ركاب|راكب)")
MOTS_NOMBRES = {"deux": 2, "quatre": 4, "cinq": 5, "six": 6, "sept": 7, "huit": 8, "neuf": 9}


def places_de(titre, texte="", cat="voiture"):
    """Nombre de places écrit (« 5 places », « 7 بلايص », « 9 sièges ») ; voiture 2 à 9, bus / camping 2 à 70 ; sinon None."""
    t, x, b = _deux(titre, texte)
    maxi = 9 if cat in ("voiture", "utilitaire") else 70
    for s in (t, x):
        for m in R_PLACES.finditer(s):
            n = int(m.group(1) or m.group(2))
            if 2 <= n <= maxi:
                return n
        m = R_PLACES_MOT.search(s)
        if m and MOTS_NOMBRES[m.group(1)] <= maxi:
            return MOTS_NOMBRES[m.group(1)]
    for m in R_PLACES_AR.finditer(b):
        if 2 <= int(m.group(1)) <= maxi:
            return int(m.group(1))
    return None


R_PORTES = re.compile(r"(?<![\d.,])([2-5]) ?(?:portes?|portieres?)\b|\b(?:nombre de |nbre de |nb de )?portes ?:? ?([2-5])(?![\d.,])")
R_PORTES_AR = re.compile(r"(?<![\d.,])([2-5]) ?(?:ابواب|بيبان|باب)")


def portes_de(titre, texte=""):
    """Nombre de portes écrit (« 5 portes », « 3p essence », « 5 أبواب ») ; 2 à 5, sinon None."""
    t, x, b = _deux(titre, texte)
    for s in (t, x):
        m = R_PORTES.search(s)
        if m:
            return int(m.group(1) or m.group(2))
    m = R_PORTES_AR.search(b)
    return int(m.group(1)) if m else None


# carrosserie : codes courts (fichier léger) -> noms dans assets/annonces.js
CARROSSERIES = {"ci": "citadine", "cp": "compacte", "be": "berline", "su": "SUV", "tt": "4x4", "co": "coupé", "cb": "cabriolet",
                "mo": "monospace", "br": "break", "pu": "pick-up"}
TYPES_MOTO = {"sc": "scooter", "ro": "roadster", "tr": "trail", "sp": "sportive", "cr": "cross / enduro", "qu": "quad"}
R_CARRO_MOTS = [("cb", r"cabriolet|cabrio|decapotable|roadster|spider|spyder"), ("co", r"coupe(?! ?(?:circuit|moteur|batterie|courant|carburant))"),
                ("br", r"break|sw|touring|estate|variant|sportwagon|sports? ?tourer|avant(?= (?:s ?line|quattro|tdi|tfsi))"),
                ("mo", r"monospace|ludospace|minivan|picasso"), ("pu", r"pick ?-?up|pickup|double cabine|simple cabine|d/cab|s/cab"),
                ("tt", r"tout[ -]terrain|4x4(?= (?:tout|baroudeur))"), ("su", r"suv|crossover|cross over"),
                ("be", r"berline|sedan"), ("cp", r"compacte"), ("ci", r"citadine")]
R_CARRO_AR = [("pu", r"بيك ?اب|بيكاب|دوبل كابين|كابينه مزدوجه"), ("su", r"\bsuv\b|اس يو في"), ("tt", r"رباعيه الدفع"), ("be", r"سيدان")]
# modèles courants en Tunisie -> carrosserie (marque, motif du nom de modèle) ; le texte de l'annonce passe avant la table
MODELES_CARRO = {
    "ci": ["i10", "Picanto", "Celerio", "Alto", "Spark", "Atos", "107", "108", "106", "C1", "Twingo", "up!", "Panda", "500", "Agila",
           "Clio", "Polo", "208", "207", "206", "i20", "C3", "Rio", "Sandero", "Ibiza", "Corsa", "Fiesta", "Yaris", "Swift", "Fabia", "Getz",
           "Micra", "Punto", "MG3", "Saxo", "Aveo", "Jazz", "S-Presso", "Space Star", "Ka", "Figo", "Tiago", "Agya", "Fortwo", "Forfour",
           "Cooper", "One", "A1", "Uno", "Spring", "Dolphin", "Indica", "QQ", "R5", "4L", "Ami", "DS3", "Baleno", "Attrage", "2"],
    "cp": ["Golf", "308", "307", "Mégane", "Focus", "Astra", "Leon", "i30", "Ceed", "Auris", "Série 1", "Classe A", "A3", "C4", "Scala",
           "Civic", "Tipo", "MG4", "Bora", "Giulietta", "3", "ID", "Born", "MiTo", "DS4", "Soul"],
    "be": ["Symbol", "Logan", "Accent", "Elantra", "Cerato", "C-Elysée", "301", "Passat", "Jetta", "Virtus", "Taliant", "Classe C",
           "Classe E", "Classe S", "Série 3", "Série 5", "Série 7", "A4", "A6", "A8", "Dzire", "Ciaz", "Sunny", "Arrizo", "Emgrand",
           "Fluence", "Linea", "Optima", "Sonata", "Camry", "Rapid", "Superb", "Octavia", "Insignia", "Laguna", "406", "407", "508", "405",
           "Corolla", "MG5", "Slavia", "Alsvin", "Toledo", "Cordoba", "Vectra", "Lancer", "Almera", "Tiida", "Siena", "Palio", "Cruze",
           "Optra", "Lacetti", "Sail", "Accord", "City", "Mondeo", "Fusion", "CLA", "Giulia", "S40", "S60", "Model 3", "Han", "Seal",
           "6", "R9", "R19", "Prius", "Pegas", "Model S", "190", "W115", "Xsara", "GT"],
    "su": ["Tucson", "Sportage", "2008", "3008", "5008", "4008", "Duster", "Captur", "Kadjar", "Koleos", "Tiguan", "T-Roc", "T-Cross",
           "Taigo", "Q2", "Q3", "Q5", "Q7", "Q8", "X1", "X2", "X3", "X4", "X5", "X6", "GLA", "GLC", "GLE", "Creta", "Kona", "Seltos", "Sonet",
           "Stonic", "Coolray", "Tiggo", "Tiggo 2", "Tiggo 3", "Tiggo 4", "Tiggo 7", "Tiggo 8", "Jolion", "H6", "H2", "ZS", "HS", "RX5", "RX8",
           "Kuga", "EcoSport", "Puma", "Qashqai", "Juke", "X-Trail", "Kicks", "Magnite", "ASX", "Outlander", "Vitara", "C3 Aircross",
           "Mokka", "Crossland", "Grandland", "Arona", "Ateca", "Tarraco", "Kamiq", "Karoq", "Kodiaq", "Kushaq", "Renegade", "Compass",
           "Cherokee", "Evoque", "Velar", "Range Rover Sport", "Macan", "Cayenne", "XC40", "XC60", "XC90", "Bayon", "Venue", "ix35", "ix25",
           "Santa Fe", "Sorento", "Niro", "Tivoli", "Korando", "Actyon", "Arkana", "Austral", "CX-3", "CX-5", "CX-9", "CR-V", "HR-V",
           "RAV4", "C-HR", "Atlas", "Azkarra", "Okavango", "Tugella", "Monjaro", "X35", "X55", "X70", "Dashing", "CS35", "CS55",
           "Atto 3", "Song", "Tang", "KUV", "XUV", "Nexon", "Model Y", "Formentor", "Countryman", "Rush", "Freelander", "Touareg",
           "Classe M", "Glory", "Iris", "Izis", "S2", "S3"],
    "tt": ["Land Cruiser", "Pajero", "Patrol", "Wrangler", "Jimny", "Defender", "Discovery", "Classe G", "Fortuner", "Rexton", "Niva",
           "BJ40", "Scorpio", "Bolero", "MU-X"],
    "co": ["Scirocco", "TT", "Série 4", "CLK", "CLS", "911", "Série 2"],
    "cb": ["SLK", "Z4"],
    "mo": ["Scénic", "Touran", "Zafira", "Lodgy", "Carens", "Ertiga", "Jogger", "Carnival", "Meriva", "Classe V", "Classe B", "Staria",
           "Traveller", "Rifter"],
    "pu": ["Hilux", "D-Max", "L200", "Navara", "Ranger", "Amarok", "Landtrek", "Fullback", "T8", "T6", "Wingle", "Poer", "Tunland",
           "BT-50", "Pik-Up", "NP300", "Strada", "Xenon"]}
_CARRO_PAR_MODELE = {m: c for c, ms in MODELES_CARRO.items() for m in ms}
R_MOTO_TYPES = [("qu", r"quad"), ("cr", r"cross|enduro|dirt|motocross|exc|supermotard"),
                ("sp", r"sportive|ninja|cbr|r1|r6|gsx-?r|yzf|panigale|hayabusa"),
                ("tr", r"trail|africa twin|tenere|gs ?1[0-9]{3}|v-?strom|transalp|tiger"),
                ("ro", r"roadster|naked|mt-?0?[79]|mt-?125|z ?[0-9]{3,4}|duke|street ?triple|hornet|cb ?[0-9]{3}"),
                ("sc", r"scooter|nmax|tmax|xmax|forza|pcx|sh ?1[0-9]{2}|burgman|vespa|kisbee|agility|people|liberty|beverly|medley|"
                       r"symphony|orbit|crox|booster|jet ?14|fiddle|like|xciting|downtown|primavera|ludix|speedfight|tweet|django")]


def carrosserie_de(titre, texte="", cat="voiture", modele=None):
    """Carrosserie d'une voiture ou d'un utilitaire (code de CARROSSERIES), ou type d'une moto (code de TYPES_MOTO) : mot du titre,
    puis modèle courant (table), puis mot du texte. None si rien n'est sûr."""
    t, x, b = _deux(titre, texte)
    if cat == "moto":
        for s in (t, x[:300]):
            for code, p in R_MOTO_TYPES:
                if re.search(r"\b(?:" + p + r")\b", s):
                    return code
        return None
    if cat not in ("voiture", "utilitaire"):
        return None
    for code, p in R_CARRO_MOTS:
        if re.search(r"\b(?:" + p + r")\b", t):
            return code
    if modele and modele in _CARRO_PAR_MODELE:
        return _CARRO_PAR_MODELE[modele]
    for code, p in R_CARRO_MOTS:
        if code != "co" and re.search(r"\b(?:" + p + r")\b", x[:400]):
            return code
    for code, p in R_CARRO_AR:
        if re.search(p, b):
            return code
    return None


R_4X4 = re.compile(r"\b(4 ?x ?4|4\*4|4 ?wd|awd|4 ?motion|quattro|x ?drive|4 ?matic|all ?grip|transmission integrale|traction integrale|"
                   r"quatre roues motrices|4 roues motrices|integrale)\b")
R_4X4_AR = re.compile(r"دفع رباعي|4 ?x ?4|رباعيه الدفع")
R_POPULAIRE = re.compile(r"\b(voitures? populaires?|populaire|vp populaire)\b")
R_POPULAIRE_AR = re.compile(r"سياره شعبيه|كرهبه شعبيه|كرهبة شعبية|سيارة شعبية|\bشعبيه\b|\bشعبية\b")
R_1RE_MAIN = re.compile(r"\b(1 ?(?:ere|er|re|ier|eme)? ?mains?|premiere mains?|premier mains?|first hand|1st hand|1 ?(?:er|ere)? proprietaire|"
                        r"premier proprietaire|un seul proprietaire)\b")
R_1RE_MAIN_AR = re.compile(r"(?<!\S)(?:يد|ايد) ?(?:اولي|اوله|الاولي|1)(?!\S)|اليد الاولي|(?<!\S)اول (?:يد|مالك)(?!\S)|مالك واحد")
R_FCR = re.compile(r"\b(fcr|regime fcr|retour definitif)\b")
R_FCR_AR = re.compile(r"\bfcr\b|اف سي ار|عوده نهائيه|عودة نهائية")
FL_4X4, FL_POPULAIRE, FL_1RE_MAIN, FL_FCR = 1, 2, 4, 8


def drapeaux_de(titre, texte="", cat="voiture"):
    """Somme des drapeaux écrits : 1 = 4x4 / transmission intégrale, 2 = voiture populaire, 4 = première main, 8 = régime FCR ; 0 = rien écrit."""
    t, x, b = _deux(titre, texte)
    s = t + " | " + x
    f = 0
    if cat in ("voiture", "utilitaire", "camion", "camping") and (R_4X4.search(s) or R_4X4_AR.search(b)) and not re.search(r"\b4 ?x ?2\b", s):
        f |= FL_4X4
    if cat == "voiture" and (R_POPULAIRE.search(s) or R_POPULAIRE_AR.search(b)) and not re.search(r"\b(non|pas|plus) populaire\b", s) \
            and not re.search(r"(?:ماهيش|ماهوش|موش|مش|ليست|ليس|غير) ?شعبي", b):
        f |= FL_POPULAIRE
    if cat != "piece" and (R_1RE_MAIN.search(s) or R_1RE_MAIN_AR.search(b)):
        f |= FL_1RE_MAIN
    if cat != "piece" and (R_FCR.search(s) or R_FCR_AR.search(b)):
        f |= FL_FCR
    return f


# couleurs : code court -> (motifs français, motifs arabes)
COULEURS = {"bl": (r"blanc|blanche|white", r"ابيض|بيضاء|بيضا"), "no": (r"noir|noire|black(?! edition| pack| line)", r"اسود|سوداء|كحله|كحلة"),
            "gr": (r"gris|grise|gray|grey|anthracite", r"رمادي|رصاصي|غري"), "ar": (r"argente|argentee|silver|gris argent|couleur argent", r"فضي|فضيه"),
            "bu": (r"bleu|bleue|blue(?! ?(?:hdi|motion|efficiency|tooth|tec))", r"ازرق|زرقاء|زرقا"), "ro": (r"rouge|red", r"احمر|حمراء|حمرا"), "ve": (r"vert|verte|green", r"اخضر|خضراء"),
            "be": (r"beige|champagne", r"بيج"), "ma": (r"marron|brun|brune|brown|chocolat", r"بني|قهوي"), "ja": (r"jaune|yellow", r"اصفر|صفراء"),
            "or": (r"orange", r"برتقالي"), "bo": (r"bordeaux|bordo|grenat", r"خمري|بوردو")}
_COUL_FR = [(c, re.compile(r"\b(?:" + fr + r")\b")) for c, (fr, _a) in COULEURS.items()]
_COUL_AR = [(c, re.compile(ar)) for c, (_f, ar) in COULEURS.items()]
# une couleur qui n'est pas celle de la carrosserie : cuir noir, toit noir, carte grise, feux rouges, vitres teintées…
R_PAS_CARROSSERIE = re.compile(r"(cuir|toit|moteur|jantes?|interieur|interieure|sieges?|sellerie|tissu|carte|feux|feu|retro\w*|plaque|tableau|"
                               r"garnissage|volant|ciel|vitres?|calandre|logo|etrier\w*|pavillon|bande|liseré|liser\w*|tapis|housse\w*|"
                               r"ecran|boitier|cache|coque|pare[ -]?choc\w*|baguette\w*|moulure\w*|code|zone|liste|ligne|numero)\s+(?:\w+\s+)?$")


def couleur_de(titre, texte=""):
    """Couleur de la carrosserie (code de COULEURS) : « couleur X » d'abord, puis le titre, puis le texte (sans « cuir noir », « carte grise »…)."""
    t, x, b = _deux(titre, texte)
    s = t + " | " + x
    m = re.search(r"\b(?:couleur|coloris|color|colour|teinte|peinture)\s?:?\s?(?:exterieure?\s?:?\s?)?([a-z]+(?: [a-z]+)?)", s)
    if m:
        if m.group(1).startswith("argent"):
            return "ar"
        for c, rx in _COUL_FR:
            if rx.match(m.group(1)):
                return c
    m = re.search(r"لون(?:ها|ه)?\s?:?\s?(\S+)", b)
    if m:
        for c, rx in _COUL_AR:
            if rx.match(m.group(1)):
                return c
    for s in (t, x):
        for m in sorted(((m, c) for c, rx in _COUL_FR for m in rx.finditer(s)), key=lambda z: z[0].start()):
            if not R_PAS_CARROSSERIE.search(s[max(0, m[0].start() - 30):m[0].start()]):
                return m[1]
    for c, rx in _COUL_AR:
        if re.search(r"(?:سياره|سيارة|كرهبه|كرهبة|لون|اللون)\s?(?:" + rx.pattern + ")", b):
            return c
    for m in sorted(((m, c) for c, rx in _COUL_AR for m in re.finditer(r"(?<!\S)(?:" + rx.pattern + r")(?!\S)", b)), key=lambda z: z[0].start()):
        if not re.search(r"(?:جلد|كراسي|كرسي|سقف|جنط|جنوط|الداخل|داخليه|بطاقه|بطاقة|ضو|اضواء)\s+(?:\S+\s+)?$", b[max(0, m[0].start() - 25):m[0].start()]):
            return m[1]
    return None


R_DEBATTRE = re.compile(r"\b(a debattre|negociables?|negotiable|discutables?|prix a discuter|a discuter|nego)\b")
R_FIXE = re.compile(r"\b(prix (?:fixe|final|ferme|definitif)|dernier prix|non negociables?|pas negociables?|non discutables?|pas de negociation|"
                    r"sans negociation|prix non discutable)\b")
R_DEBATTRE_AR = re.compile(r"قابل(?:ه)? للنقاش|قابل(?:ه)? للتفاوض|قابل(?:ه)? للتفاهم|فيه نقاش|فيها نقاش|للنقاش")
R_FIXE_AR = re.compile(r"غير قابل(?:ه)? للنقاش|غير قابل(?:ه)? للتفاوض|اخر سعر|السوم الاخير|سوم اخير|بدون نقاش|ما فماش نقاش|لا نقاش|حد ثمن|السعر نهائي")


def prix_debattre_de(titre, texte=""):
    """1 = prix à débattre écrit, 0 = prix fixe écrit (« dernier prix », « non négociable »), None = rien dit."""
    t, x, b = _deux(titre, texte)
    s = t + " | " + x
    if R_FIXE.search(s) or R_FIXE_AR.search(b):
        return 0
    if R_DEBATTRE.search(s) or R_DEBATTRE_AR.search(b):
        return 1
    return None


# équipements : bit -> (motif français, motif arabe). « volant cuir » n'est pas une sellerie cuir.
EQUIPEMENTS = {1: ("toit", r"toit ouvrant|toit panoramique|toit pano|panoramique|sunroof|ouvrant electrique", r"سقف بانورامي|سقف زجاجي|سقف متحرك|toit ouvrant"),
               2: ("gps", r"gps|navigation|navi|systeme de navigation", r"جي بي اس|ملاحه"),
               4: ("camera", r"cameras?|camera de recul|camera 360|vision 360|retrocamera", r"كاميرا|كاميره"),
               8: ("cuir", r"cuir|leather|sellerie cuir|full cuir", r"جلد|كراسي جلد|سالون جلد"),
               16: ("jantes", r"jantes? (?:en )?(?:alu\w*|alliage|sport\w*|1[4-9]|r ?1[4-9]|de 1[4-9]|par 1[4-9])|jantes? magnesium|jantes alu",
                    r"جنط|جونط|جنوط"),
               32: ("radar", r"radars?|capteurs? de recul|capteurs? de stationnement|aide au stationnement|park ?assist|radar de recul",
                    r"رادار|حساسات"),
               64: ("regulateur", r"regulateur|cruise control|limiteur de vitesse", r"مثبت السرعه"),
               128: ("multimedia", r"ecran tactile|carplay|car play|android auto|ecran multimedia|multimedia|bluetooth|ecran \d{1,2} ?pouces",
                     r"شاشه|شاشة|بلوتوث")}
_EQ = [(bit, re.compile(r"\b(?:" + fr + r")\b"), re.compile(ar)) for bit, (_n, fr, ar) in EQUIPEMENTS.items()]


def equipements_de(titre, texte="", cat="voiture"):
    """Somme des bits des équipements écrits (EQUIPEMENTS) ; 0 = aucun écrit. Voitures et utilitaires seulement."""
    if cat not in ("voiture", "utilitaire", "camping"):
        return 0
    t, x, b = _deux(titre, texte)
    s = re.sub(r"\b(volant|pommeau|levier|soufflet)( de vitesses?)?( en)? cuir\b", " ", t + " | " + x)
    s = re.sub(r"\bsans (gps|camera|radar|cuir|toit ouvrant)\b", " ", s)
    return sum(bit for bit, fr, ar in _EQ if fr.search(s) or ar.search(b))


CYLINDREES = {49, 50, 80, 90, 100, 110, 115, 125, 150, 155, 160, 180, 200, 250, 300, 350, 390, 400, 450, 500, 530, 560, 600, 650, 690, 700,
              750, 800, 850, 900}


def cylindree_de(titre, texte="", cat="moto"):
    """Cylindrée d'une moto en cm³ : « 125cc », « 50 cm3 », « Nmax 125 » (nombre courant dans le titre) ; None sinon."""
    if cat != "moto":
        return None
    t, x, b = _deux(titre, texte)
    for s in (t, x):
        m = re.search(r"(?<![\d.,])(\d{2,4}) ?(?:cc|cm3|cm 3|cm³)\b", s)
        if m and 45 <= int(m.group(1)) <= 2500:
            return int(m.group(1))
    m = re.search(r"(?<![\d.,])(\d{2,4}) ?(?:سي سي|cc)", b)
    if m and 45 <= int(m.group(1)) <= 2500:
        return int(m.group(1))
    for m in re.finditer(r"(?<![\d.,/])(\d{2,4})(?![\d.,]| ?(?:dt|d\b|dinars?|km|klm|mille|m\b|ans?\b|cv|places?))", t):
        if int(m.group(1)) in CYLINDREES:
            return int(m.group(1))
    return None


# 03/12/2026 (relu sur 8 286 annonces) : « entretien chez le concessionnaire », « reprise du leasing », « en particulier » ou « 1 seul
# propriétaire » ne disent PAS qui vend : seuls les mots qui désignent le vendeur sont gardés
R_PRO = re.compile(r"\b(showroom|show room|notre (?:agence|parc|showroom)|parc auto|auto parc|vendeur professionnel|professionnel de l'?automobile|"
                   r"agence (?:automobile|auto)|garantie \d+ (?:mois|ans?)|facilites? de paiement|import(?:ateur|ation) direct)\b")
R_PARTICULIER = re.compile(r"(?<!\ben )\b(particulier|vente particulier|entre particuliers?|de particulier a particulier)\b")
R_PRO_AR = re.compile(r"معرض|شوروم|تسهيلات في الدفع|بالتقسيط")


def vendeur_de(titre, texte=""):
    """« p » = professionnel, « i » = particulier, quand l'annonce le DIT (le fait structuré de la source passe avant) ; None sinon."""
    t, x, b = _deux(titre, texte)
    s = t + " | " + x
    pro, par = bool(R_PRO.search(s) or R_PRO_AR.search(b)), bool(R_PARTICULIER.search(s))
    if pro and not par:
        return "p"
    if par and not pro:
        return "i"
    return None


def criteres(titre, texte, cat, modele=None):
    """Les faits du panneau de filtres (colonnes courtes de donnees/annonces.json)."""
    if cat == "piece":
        return {"pl": None, "po": None, "ca": None, "fl": 0, "co": None, "px": prix_debattre_de(titre, texte), "eq": 0, "cc": None,
                "vd": vendeur_de(titre, texte)}
    return {"pl": places_de(titre, texte, cat) if cat in ("voiture", "utilitaire", "bus", "camping") else None,
            "po": portes_de(titre, texte) if cat == "voiture" else None,
            "ca": carrosserie_de(titre, texte, cat, modele), "fl": drapeaux_de(titre, texte, cat), "co": couleur_de(titre, texte),
            "px": prix_debattre_de(titre, texte), "eq": equipements_de(titre, texte, cat), "cc": cylindree_de(titre, texte, cat),
            "vd": vendeur_de(titre, texte)}


def faits(titre, texte, indice=None, annee_jour=2026):
    """Tous les faits d'une annonce (dict) ; None si ce n'est pas un véhicule."""
    cat = categorie(titre, texte, indice)
    if cat is None:
        return None
    marque, modele = (None, None) if cat == "piece" else marque_modele(titre, texte)
    annee = None if cat == "piece" else annee_de(titre, texte, annee_jour + 1)
    km = None if cat in ("piece",) else km_de(titre, texte)
    tr = "vente" if cat == "piece" else transaction_de(titre, texte)
    f = {"cat": cat, "marque": marque, "modele": modele, "annee": annee, "km": km,
         "energie": None if cat == "piece" else energie_de(titre, texte), "boite": None if cat == "piece" else boite_de(titre, texte),
         "cv": None if cat == "piece" else cv_de(titre, texte), "clim": None if cat == "piece" else clim_de(titre, texte),
         "tr": tr, "etat": "occasion" if cat == "piece" else etat_de(titre, texte, km, annee, annee_jour)}
    f.update(criteres(titre, texte, cat, modele))
    return f
