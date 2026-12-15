# Plan — Labo de poche (évolution de l'appli Dilutions LC/MS)

> Statut : **réalisé le 15/12/2026** (v2 en ligne) — détail, valeurs par défaut et points à vérifier dans [NOUVEAUTES.md](NOUVEAUTES.md). Ancienne version : `/v1/`.
>
> | Étape | Statut |
> |---|---|
> | 0. Outils existants rangés + aide ❓, historique ⟲, unités en clair | ✅ fait |
> | 1. Accueil modulable + recettes + restructuration | ✅ fait |
> | 2. Convertisseur + minuteur / compteur | ✅ fait |
> | Tables de référence (§4) | ✅ fait (quelques colonnes volontairement laissées de côté, voir NOUVEAUTES.md) |
> | 3. Vérification des pipettes | ✅ fait |
> | 4. Égaliseur de concentrations | ✅ fait |
> | 5. Assistant de pipetage / plaque + worklist | ✅ fait (format de worklist générique, à ajuster au logiciel de l'instrument) |
> | 6. Rangement des échantillons | ✅ fait |
> | 9. Réglages / sauvegarde / corbeille 30 j | ✅ fait |
> | Stockage IndexedDB | ⏸ partiel : tout reste dans le stockage local (suffisant pour quelques milliers d'échantillons) |
> | Glisser-déposer des tuiles au doigt | ⏸ partiel : flèches ◀ ▶ sur téléphone, glisser-déposer sur PC |
> Principe : reprendre les **idées** d'outils vues dans une appli de labo du commerce, mais avec **notre propre design**, **en français**, **modulable**, **sans pub ni abonnement**, **hors ligne**, et **adapté à la LC/MS / métabolomique**.
> Rien n'est copié de l'appli d'origine (nom, logo, icônes, textes, illustrations) : seulement les fonctionnalités.

---

## 0. Ce qui existe déjà (à garder tel quel, juste rangé dans la nouvelle structure)

- ① Solution mère (pesée, pureté, sel/hydrate, masse molaire depuis la formule, m/z)
- ② Dilution pour injection (plans multi-étapes, plan personnalisé)
- ③ Gamme d'étalonnage (directe + intermédiaires / cascade)
- ④ Mélange (multi-étalons)
- ⑤ C1·V1 = C2·V2
- Inventaire des solutions, journal, bibliothèque de composés, réglages (pipettes, lieux de conservation), export/import CSV & JSON

**Ajouts transverses à faire sur ces outils** : bouton ❓ aide par outil, ⟲ historique des derniers calculs, champ « unité » sous chaque saisie (rappel en clair : « millilitres », « molaire »…).

---

## 1. Accueil modulable (étape 1)

- Page d'accueil en **tuiles**, regroupées en sections :
  - **Calculs** : Solution mère, Dilution, Gamme, Mélange, C1V1, Convertisseur
  - **Préparations** : Recettes (phases mobiles, tampons, mélanges), Minuteur, Compteur
  - **Outils labo** : Vérification des pipettes, Égaliseur de concentrations, Assistant de pipetage / plaque
  - **Stockage** : Inventaire des solutions, Rangement des échantillons
  - **Références** : Tables (voir §3)
- **Modulable** : afficher / masquer chaque tuile, réordonner (glisser-déposer), ⭐ épingler des favoris en haut, choisir la taille (grande / petite tuile).
- **Recherche globale** en haut (outil, composé, recette, échantillon, table).
- Menu latéral ☰ avec tous les outils.
- Thème **Automatique / Clair / Sombre**.

## 2. Recettes enregistrées (étape 1) — équivalent « bibliothèque de tampons » + « mastermix »

- Recette = nom + liste d'ingrédients (quantité, unité, ou % v/v, ou concentration finale) + notes + étiquettes.
- **Mise à l'échelle** : je veux X mL → quantités recalculées. Pour un mix : n échantillons + marge (%) → volume par composant.
- Recettes LC/MS fournies au départ (modifiables) :
  - Eau + 0,1 % acide formique ; ACN + 0,1 % acide formique ; MeOH + 0,1 % acide formique
  - Acétate d'ammonium 10 mM (± acide acétique) ; formiate d'ammonium 10 mM ; bicarbonate d'ammonium 10 mM
  - Solvants d'extraction (MeOH/H2O 80:20, MeOH/ACN/H2O 40:40:20…) ; solution d'étalons internes
- Créer, modifier, dupliquer, supprimer (avec corbeille), imprimer la fiche, noter au journal, lier à l'inventaire.

## 3. Convertisseur d'unités + minuteur / compteur (étape 2)

- Catégories utiles en LC/MS (on oublie OD600) :
  - **Concentration** : massique, molaire (avec M), ppm/ppb/ppt, % m/v et v/v
  - **Volume**, **Masse**, **Temps**, **Température**, **Longueur**
  - **Pression** (bar, psi, MPa, atm — utile pour la pompe LC)
  - **Débit** (mL/min ↔ µL/min ↔ µL/s)
  - **Centrifugation** : tr/min ↔ g (avec le rayon du rotor, rotors enregistrés)
- **Minuteur** : plusieurs minuteurs nommés en parallèle (sonication, vortex, évaporation…), alarme sonore + vibration, préréglages.
- **Compteur** : compteurs nommés (+1 / −1), remise à zéro, historique.

## 4. Tables de référence (avec l'étape 2 ou 3)

Recherche dans toutes les tables. Contenu orienté LC/MS (données à vérifier soigneusement avant mise en ligne) :
- Acides aminés (formules, masses moyenne & monoisotopique, pKa, pI…)
- **Adduits ESI** courants (+/−) et calcul automatique des m/z pour un composé
- **Solvants LC/MS** (densité, viscosité, miscibilité, grade)
- **Tampons / additifs volatils compatibles MS**
- **Contaminants MS fréquents** (polymères, plastifiants, siloxanes… avec m/z)
- Préfixes, constantes, conversions ; sécurité (pictogrammes SGH, phrases H/P)
- Tables personnelles : possibilité d'ajouter ses propres tables

## 5. Vérification des pipettes (étape 3)

- Liste des pipettes du labo (n° de série, volume, marque, emplacement), réutilise les pipettes des réglages.
- Session de contrôle gravimétrique : volume testé, n pesées (ex. 10), température de l'eau → facteur Z (densité), calcul du volume moyen, **erreur systématique (%)**, **CV (%)**, **conforme / non conforme** selon tolérances (ISO 8655, modifiables).
- Historique par pipette, graphique d'évolution, date du prochain contrôle (rappel), export / impression du certificat interne.

## 6. Égaliseur de concentrations (étape 4)

- « Run » nommé → ajout d'échantillons : nom, concentration mesurée (unité au choix), couleur, commentaire, **rôle** (contrôle positif, négatif, normalisation, étiquette perso).
- Cible : concentration finale + volume final (ou quantité), pipette / volume minimal → pour chaque échantillon : **volume d'échantillon + volume de diluant**, alerte si impossible.
- Variante métabolomique : **normalisation par masse de tissu (mg) ou volume** → volume de solvant d'extraction par échantillon.
- Ajout en série (« Enregistrer et ajouter un autre »), import d'une liste (CSV / coller depuis Excel), archive des runs, export.
- Les infos saisies peuvent être réutilisées dans le rangement des échantillons.

## 7. Assistant de pipetage / plan de plaque (étape 5)

- Nouveau run : nom, support (**plaque 96**, 384, portoir de vials, tubes), échantillons.
- Placement automatique ou manuel ; **séquence LC/MS** : blancs, QC pool tous les n échantillons, gamme, randomisation des échantillons.
- **Modèles** réutilisables (ex. « Séquence métabo : 3 blancs + gamme 7 pts + QC tous les 10 »).
- **Pipetage guidé** puits par puits (le puits courant s'allume, je valide, suivant), vue plaque colorée.
- Export **liste d'injection (worklist) CSV** pour le logiciel de l'instrument, impression du plan de plaque, archive.

## 8. Rangement des échantillons (étape 6)

- Arborescence : **congélateur / frigo → étagère / rack → boîte (9×9, 10×10, personnalisée) → position**.
- Fiche échantillon : nom, projet / étude, matrice, date, volume, nb d'aliquotes, préparé par, commentaire, couleur.
- Vue boîte en grille, ⭐ favoris, sélection multiple, déplacer, retirer (avec historique), recherche, export.
- Mode **démo** au premier lancement pour découvrir l'outil.

## 9. Réglages / profil

- Thème, pipettes, lieux de conservation, rotors, tolérances.
- **Sauvegarde / restauration** complète (fichier JSON), date de la dernière sauvegarde affichée + rappel.
- **Corbeille 30 jours** (« supprimés récemment ») pour tout ce qui est supprimé.

## Hors périmètre

Culture cellulaire, ensemencement, viabilité cellulaire, OD600, blog / articles, pub, abonnement.

---

## Technique

- Même lien : https://to9800.github.io/Dilution/ — reste une PWA installable et **hors ligne**.
- Découpage en plusieurs fichiers (`css/`, `js/outils/…`, `data/`) au lieu d'un seul HTML.
- Stockage : localStorage pour les réglages, **IndexedDB** pour les gros volumes (échantillons, historiques).
- **Migration automatique** de l'inventaire, du journal et des réglages actuels.
- Design propre à l'appli (couleurs par famille de tuiles, icônes originales), lisible sur Pixel et sur PC de paillasse.

## Ordre et estimation

| Étape | Contenu | Estimation (travail Claude) |
|---|---|---|
| 1 | Accueil modulable + recettes (phases mobiles / tampons / mix) + restructuration | ~1 h 30 |
| 2 | Convertisseur + minuteur / compteur (+ début des tables) | ~1 h |
| 3 | Vérification des pipettes | ~1 h |
| 4 | Égaliseur de concentrations | ~1 h |
| 5 | Assistant de pipetage / plaque + worklist | ~1 h 30 |
| 6 | Rangement des échantillons | ~1 h 30 |

≈ **7 à 8 h** de travail réparties sur **4 à 5 séances**, + ~15–20 min de test par étape pour Théo. Validation étape par étape avant de passer à la suivante.

## Questions à trancher au démarrage

1. Formats de boîtes au congélateur (9×9 ? 10×10 ?) et organisation des congélateurs.
2. Logiciel de l'instrument LC/MS → format exact de la liste d'injection à exporter.
3. Plaques / portoirs utilisés (96 puits ? vials 2 mL ?).
4. Phases mobiles et solvants d'extraction réellement utilisés au labo.
5. Tolérances pipettes à appliquer (ISO 8655 ou règles internes).
6. Usage solo ou partagé avec l'équipe (impacte la sauvegarde / synchronisation).
