# Dilutions LC/MS

Petite appli web autonome pour préparer les étalons en LC/MS :

- **Solution mère** à partir d'une pesée (pureté, correction sel/hydrate, masse molaire et m/z calculées depuis la formule brute)
- **Dilution pour injection** (1/1000 par défaut) avec plans en plusieurs étapes selon le volume minimal pipetable, ou plan personnalisé
- **Gamme d'étalonnage** (directe avec intermédiaires, ou en cascade)
- **Mélange** de plusieurs étalons (mix, étalons internes, QC)
- **C1·V1 = C2·V2**, inventaire des solutions avec péremption, journal des préparations, fiches imprimables

👉 **Utiliser l'appli : https://to9800.github.io/Dilution/**

Tout est dans `index.html` (aucune dépendance, fonctionne hors ligne). Les données (inventaire, journal, réglages) restent dans le navigateur de chaque appareil ; export / import CSV et JSON dans l'appli.

Outil d'aide au calcul : vérifier les valeurs critiques avant préparation.
