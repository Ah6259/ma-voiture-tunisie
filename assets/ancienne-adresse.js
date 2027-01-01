/* Ancienne adresse /annonces/ (01/01/2027) : la page des annonces est l'accueil depuis le 03/12/2026 ; la recherche de l'adresse est gardée. */
location.replace(new URL("../", location.href).pathname + location.search + location.hash);
