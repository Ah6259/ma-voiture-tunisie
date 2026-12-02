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
    "BMW": (r"bmw|بي ام", {r"serie ?1|\b11[68]i?\b|\b12[05]": "Série 1", r"serie ?2": "Série 2", r"serie ?3|\b3[0-9]{2}[id]\b|\b3[23]0\b|\be ?(46|90)\b|\bf ?30\b|\bg ?20\b": "Série 3",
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


def faits(titre, texte, indice=None, annee_jour=2026):
    """Tous les faits d'une annonce (dict) ; None si ce n'est pas un véhicule."""
    cat = categorie(titre, texte, indice)
    if cat is None:
        return None
    marque, modele = (None, None) if cat == "piece" else marque_modele(titre, texte)
    annee = None if cat == "piece" else annee_de(titre, texte, annee_jour + 1)
    km = None if cat in ("piece",) else km_de(titre, texte)
    tr = "vente" if cat == "piece" else transaction_de(titre, texte)
    return {"cat": cat, "marque": marque, "modele": modele, "annee": annee, "km": km,
            "energie": None if cat == "piece" else energie_de(titre, texte), "boite": None if cat == "piece" else boite_de(titre, texte),
            "cv": None if cat == "piece" else cv_de(titre, texte), "clim": None if cat == "piece" else clim_de(titre, texte),
            "tr": tr, "etat": "occasion" if cat == "piece" else etat_de(titre, texte, km, annee, annee_jour)}
