# Dilutions LC/MS — labo de poche

Appli web hors ligne (PWA) pour la paillasse LC/MS / métabolomique, en français, sans compte, sans pub.

**L'essentiel : « Nouvelle dilution »**, un parcours guidé en 4 étapes (Contexte → Départ → Objectif → Plan) depuis une pesée, une solution existante ou une liste d'échantillons. Tout le reste est dans « Outils ».

👉 **Utiliser l'appli : https://to9800.github.io/Dilution/** (ancienne version : https://to9800.github.io/Dilution/v1/)

- **Calculs** : solution mère (pesée, pureté, sel/hydrate, M et m/z depuis la formule), dilution pour injection (plans multi-étapes), gamme d'étalonnage, mélange, C1·V1, convertisseur d'unités (dont tr/min ↔ g)
- **Préparations** : recettes (phases mobiles, tampons, mastermix), phases mobiles d'une séquence, minuteurs, compteurs
- **Outils labo** : vérification gravimétrique des pipettes (ISO 8655), égaliseur de concentrations, assistant de pipetage / plan de plaque / liste d'injection
- **Stockage** : inventaire des solutions, rangement des échantillons (congélateur → rack → boîte → position), étiquettes avec QR code
- **Références** : acides aminés, adduits ESI, contaminants MS, solvants, tampons volatils, constantes, SGH, erreur de masse
- Accueil en tuiles personnalisable, recherche globale, thème clair / sombre, corbeille 30 jours, sauvegarde complète JSON, exports CSV / Excel

Code : `index.html` + `css/` + `js/` (aucune dépendance externe). Les données restent dans le navigateur de chaque appareil.
Détail des nouveautés : [NOUVEAUTES.md](NOUVEAUTES.md) · plan : [PLAN.md](PLAN.md).

Outil d'aide au calcul : vérifier les valeurs critiques avant préparation.
