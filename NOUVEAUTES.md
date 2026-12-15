# Nouveautés — Dilutions LC/MS

## v2.1 — nouveau look « labo doux », centré sur la dilution (15/12/2026, soir)

Suite au retour de Théo (« trop d'outils, pas assez guidé, look ancien ») et au choix de la maquette **C en mode sombre** :
- **Accueil épuré** : « Nouvelle dilution — Tu pars de quoi ? » avec 3 points de départ (pesée de poudre, solution existante, liste d'échantillons), préparations récentes à reprendre, alertes, quelques calculs rapides.
- **Parcours guidé en 4 étapes** avec barre de progression et bulle d'aide ❓ à chaque étape :
  1. **Contexte** : étude, opérateur, matrice, ionisation, diluant, injections prévues (→ volume à préparer), zone de travail de la méthode (facultatif, sert à proposer cibles et gamme) ;
  2. **Départ** : pesée (composé, masse réelle, pureté/sel, solution mère visée), solution de l'inventaire, ou liste collée depuis Excel (concentrations à égaliser ou masses à normaliser) ;
  3. **Objectif** : concentration dans le vial (propositions selon le contexte) ou gamme, volume calculé automatiquement ;
  4. **Plan** : chemin en pastilles (pesée → mère → intermédiaires → finale), étapes à cocher en gros chiffres, autres plans possibles, Enregistrer (préparations + journal + solution mère à l'inventaire), Imprimer, Étiquette, Plaque.
- **Barre de navigation en bas** : Accueil · Préparations · Inventaire · Outils. Tous les anciens outils sont dans « Outils » (tuiles toujours personnalisables).
- **Nouveau thème** (police Manrope intégrée hors ligne, cartes arrondies, gros boutons) ; **sombre par défaut**, clair disponible (bouton lune ou Réglages).
- Calculs identiques (vérifié : Phe 2,37 mg → 2,37 mL pour 1 mg/mL ; 1/1000 → 1/100 puis 1/10, 100 µL à préparer pour 3 × 5 µL + 50 µL de volume mort).

---

## v2 « labo de poche » (15/12/2026, matin)

👉 **Appli : https://to9800.github.io/Dilution/** · ancienne version conservée : **https://to9800.github.io/Dilution/v1/**

Sur le Pixel, la nouvelle version arrive à la prochaine ouverture avec du réseau (au besoin : fermer complètement l'appli puis la rouvrir).

---

## 1. Ce qui a été fait (les 6 étapes de PLAN.md)

| Étape | Contenu | Où le trouver |
|---|---|---|
| 1 | Accueil en tuiles modulable, menu latéral ☰, recherche globale, thème Auto/Clair/Sombre, **Recettes** (phases mobiles, tampons, solvants d'extraction, mélanges/mastermix), corbeille 30 jours, sauvegarde/restauration complète, historique ⟲ des calculs, aide ❓ par outil, rappel des unités en toutes lettres | Accueil · tuile **Recettes** (Préparations) · **Réglages** · **Corbeille** |
| 2 | **Convertisseur** (concentration massique/molaire, ppm, % m/v, quantité mol↔masse, fractions, volume, masse, temps, température, longueur, pression, débit, centrifugation tr/min↔g avec rotors enregistrés), **Minuteurs** nommés en parallèle (alarme + vibration, préréglages), **Compteurs**, **Tables de référence**, **Adduits d'un composé** | Calculs → Convertisseur · Préparations → Minuteurs / Compteurs · Références |
| 3 | **Vérification des pipettes** : liste des pipettes, contrôle gravimétrique (facteur Z selon température/pression/humidité), erreur systématique, écart-type, CV, conformité ISO 8655 (tolérances modifiables + facteur interne), historique, graphique, certificat imprimable, date du prochain contrôle + rappel sur l'accueil, export CSV/Excel | Outils labo → Vérification des pipettes |
| 4 | **Égaliseur de concentrations** : runs, rôles (contrôles +/−, normalisation, blanc, QC, perso), couleurs, 3 modes (même concentration / même quantité / normalisation par masse de tissu ou volume), saisie en série, import collé depuis Excel/CSV, archive, export, envoi vers la plaque et vers le rangement | Outils labo → Égaliseur |
| 5 | **Assistant de pipetage** : plaque 96/384/48, portoirs de vials 54/40, tubes 24, format personnalisé ; séquence blancs / gamme / QC (conditionnement + tous les n) ; randomisation reproductible (graine) ; modèles ; échange de puits ; **pipetage guidé** (écran maintenu allumé) ; **liste d'injection CSV** au format configurable ; impression ; durée et heure de fin estimées | Outils labo → Assistant de pipetage |
| 6 | **Rangement des échantillons** : congélateur/frigo → rack → boîte (9×9, 10×10, 8×12, 5×5, 4×6, personnalisé) → position ; fiche échantillon ; aliquotes en un clic ; sélection multiple (déplacer, retirer, favori) ; retrait avec motif et historique ; favoris ; recherche ; impression du plan de boîte ; export ; **mode démo** au premier lancement | Stockage → Rangement des échantillons |

Les outils d'origine (Solution mère, Dilution injection, Gamme, Mélange, C1·V1, Inventaire, Journal, Bibliothèque, Réglages) sont **inchangés dans leurs calculs** (vérifié : Phe C9H11NO2 = 165,19 g/mol, [M+H]+ 166,0863 ; 1/1000 avec 5 µL minimum → plan recommandé 1/100 puis 1/10).

### Données
- Les données existantes (`dil_inventory`, `dil_journal`, `dil_library`, `dil_settings`, `dil_study`, `dil_mixrows`) sont **conservées telles quelles** : même format, mêmes clés. La v1 (dossier `/v1/`) lit donc toujours les mêmes données.
- Au premier lancement, une **copie de sécurité** de toutes les données d'origine est gardée (Réglages → Sauvegarde → « Données d'origine »).
- Avant chaque restauration de sauvegarde, une copie des données actuelles est gardée et peut être rétablie.
- Les nouvelles données ont leurs propres clés `dil_*` (recettes, runs, plaques, pipettes, rangement, minuteurs…). Tout est dans la sauvegarde JSON.
- Tout ce qui est supprimé passe par la **corbeille (30 jours)**.

### Sauvegarde du code avant refonte
- Ancienne appli : dossier `/v1/` (sans service worker), en ligne sur `/Dilution/v1/`.
- Le tag Git `v1-avant-refonte` n'a pas pu être poussé (le serveur refuse les tags depuis cet environnement) : le même état est sauvegardé dans la **branche `sauvegarde-v1-avant-refonte`**. Tu peux créer le tag toi-même depuis GitHub si tu y tiens.

---

## 2. Idées ajoutées par Claude

Chaque idée est une tuile masquable depuis « ✎ Personnaliser l'accueil » (sauf les boutons d'export, qui ne modifient rien).

| Idée | À quoi elle sert | Où la trouver |
|---|---|---|
| **Alertes sur l'accueil** | Solutions périmées / à renouveler sous 30 jours, pipettes dont le contrôle est dépassé, rappel de sauvegarde (jamais faite ou > 30 jours). Un clic ouvre l'outil concerné. | Haut de l'accueil (masquable en mode personnalisation) |
| **Étiquettes & QR codes** | Étiquettes pour les solutions de l'inventaire, les échantillons d'une boîte (ou favoris), les positions d'un plan de plaque ou une liste libre. Formats microtube, vial, planches A4 (38,1 × 21,2 et 63,5 × 38,1 mm) ou personnalisé ; « sauter » N étiquettes pour réutiliser une planche entamée. QR code généré dans l'appli (hors ligne), vérifié avec un décodeur indépendant. | Stockage → Étiquettes & QR codes |
| **Phases mobiles d'une séquence** | Volumes de phase A et B à préparer pour une séquence : débit × durée × nb d'injections, réparti selon le gradient (intégration du %B), + purge + marge, flacon conseillé. Peut reprendre un plan de l'assistant de pipetage. | Préparations → Phases mobiles d'une séquence |
| **Erreur de masse (ppm)** | Δ ppm / Δ mDa entre m/z mesuré et théorique (théorique calculable depuis formule + adduit), fenêtre d'extraction ±ppm, mode série pour vérifier une calibration. | Références → Erreur de masse |
| **Adduits d'un composé** | m/z de ~30 adduits ESI+/− pour un composé de la bibliothèque **ou de l'inventaire**, avec fenêtre ±5 ppm, copiable. | Références → Adduits d'un composé |
| **Chaîne inventaire → gamme → plaque** | Bouton « → Plaque » sous la gamme (les points de gamme deviennent les standards de la séquence) ; depuis l'égaliseur « → Plaque » (échantillons) et « → Rangement » (file « À placer » dans le rangement). | Gamme, Égaliseur, Rangement |
| **Export Excel (.xlsx)** | Vrai fichier Excel (en-têtes en gras, filtres, volet figé) sans dépendance : inventaire, journal, échantillons, égalisation, contrôles de pipettes. | Boutons « ⬇ Excel » |
| **Durée de séquence** | Durée totale et heure de fin estimées d'une séquence, volume prélevé dans le vial de QC. | Assistant de pipetage |
| **Barre « étude » repliable** | Sur téléphone, l'étude / l'opérateur / la date tiennent sur une ligne (toucher pour modifier). | En haut des outils de calcul |

## 3. Idées pour plus tard
- **Synchronisation équipe** (fichier partagé ou petit serveur) : aujourd'hui chaque appareil a ses données ; on passe par la sauvegarde JSON.
- **Scanner les QR codes** avec la caméra du téléphone pour ouvrir directement la fiche d'un échantillon ou d'une solution (nécessite un décodeur d'image : plus lourd).
- **Formats de worklist prêts à l'emploi** pour le logiciel de ton instrument (Xcalibur, MassHunter, Analyst, MassLynx…) : il faut un exemple de fichier de séquence exporté par l'instrument pour coller exactement au format.
- **Suivi du stock de réactifs / solvants** (bouteilles ouvertes, dates d'ouverture, quantités restantes) relié aux recettes.
- **Fiches de sécurité** : lier un solvant / réactif à ses mentions H/P et pictogrammes selon la FDS du fournisseur.
- **Calcul d'incertitude** de la préparation (balance + pipettes vérifiées → incertitude élargie de la concentration).
- **Carte de contrôle QC** (Levey-Jennings) des QC pool à partir des aires exportées — à relier au futur projet « cartes de contrôle ».
- **IndexedDB** si le rangement dépasse plusieurs milliers d'échantillons (aujourd'hui tout est dans le stockage local du navigateur, ≈ 5 Mo ; l'espace utilisé est affiché dans Réglages).
- Glisser-déposer des tuiles au doigt sur téléphone (aujourd'hui : flèches ◀ ▶ sur téléphone, glisser-déposer sur PC).

---

## 4. Valeurs par défaut choisies (toutes modifiables dans l'appli)

| Sujet | Défaut | Où le changer |
|---|---|---|
| Boîtes de congélation | 9 × 9 (aussi 10 × 10, 8 × 12, 5 × 5, 4 × 6, personnalisé) | Rangement → ✎ Boîte |
| Organisation congélateur | Congélateur −80 °C → racks → boîtes (démo à supprimer) | Rangement |
| Supports de plaque | Plaque 96 puits, remplissage par ligne ; un puits par injection pour blancs/QC/gamme sur plaque, un seul vial sur portoir | Assistant de pipetage |
| Séquence (modèle fourni) | 3 blancs + gamme 7 pts au début + 1 blanc + 2 QC de conditionnement + QC tous les 10 + 1 QC final + 1 blanc final, ordre randomisé | Assistant → modèles |
| Liste d'injection | CSV « ; » ; colonnes N°, Nom, Type, Position (A1), Volume, Méthode, Fichier ; types Blank / QC / Standard / Unknown ; fichier `{date}_{run}_{n}_{name}` ; 5 µL injectés ; 15 min / injection | Assistant → Liste d'injection |
| Phases mobiles fournies | Eau / ACN / MeOH + 0,1 % acide formique ; acétate d'ammonium 10 mM (± 0,1 % acide acétique) ; formiate d'ammonium 10 mM ; bicarbonate d'ammonium 10 mM ; MeOH/H2O 80:20 ; MeOH/ACN/H2O 40:40:20 ; exemple de solution d'EI ; mastermix de reprise | Recettes |
| Tolérances pipettes | ISO 8655-2:2002 (pipettes à piston, au volume nominal), facteur interne 1, 10 pesées, contrôle tous les 12 mois, volumes testés 10 / 50 / 100 % | Vérification des pipettes → Tolérances |
| Facteur Z | Calculé (eau : Tanaka 2001 ; air : formule CIPM simplifiée ; poids de 8,0 g/cm³) ; 21 °C, 1013 hPa, 50 % HR par défaut | Session de contrôle |
| Égaliseur | Cible 1 µg/mL dans 100 µL ; normalisation 20 µL de solvant par mg ; tube max 1 500 µL ; volume min pipeté = Réglages (5 µL) | Égaliseur |
| Rotor | « Microcentrifugeuse (exemple) » r = 8,4 cm (à remplacer par tes rotors) | Convertisseur → Centrifugation |
| Minuteurs | Vortex 30 s, Sonication 5 min, Centrifugation 10 min, Incubation 30 min, Évaporation 1 h, Dérivatisation 1 h 30 | Minuteurs → Modifier les préréglages |
| Étiquettes | Microtube 25 × 12 mm avec QR code | Étiquettes |
| Usage | Solo, données sur l'appareil ; partage par sauvegarde JSON / exports | Réglages |
| Thème | Automatique (suit le téléphone) | Bouton 🌙 ou Réglages |

## 5. Points à vérifier
1. **Ouvrir l'appli sur le Pixel** : vérifier que l'inventaire, le journal et la bibliothèque sont bien là (ils doivent l'être, rien n'a été transformé).
2. **Tolérances ISO 8655** : les valeurs fournies sont celles de l'ISO 8655-2:2002 ; à confirmer avec la version de la norme / la procédure qualité appliquée au labo (la révision 2022 a modifié certains points).
3. **pKa / pI des acides aminés** : valeurs classiques des manuels (type Lehninger), légèrement variables selon les sources.
4. **Tables laissées de côté volontairement** : viscosités des solvants (trop variables selon la température et les mélanges), mentions H/P par produit (dépendent de la FDS du fournisseur et de la concentration), indices de polarité (valeurs divergentes selon les sources). Toutes les masses et m/z des tables sont calculées à partir des formules.
5. **Liste d'injection** : tester l'import du CSV dans le logiciel de l'instrument et ajuster colonnes / libellés / format de position (une fois réglé, c'est mémorisé).
6. **Étiquettes** : imprimer une page test sur papier pour vérifier l'alignement avec les planches utilisées (marges réglables en « Personnalisé »).
7. **Alarme des minuteurs** sur téléphone : garder l'écran allumé (un téléphone en veille peut retarder l'alarme d'une page web).
8. Les recettes fournies sont des **exemples** : les adapter aux pratiques du labo.

## 6. Tests réalisés
- Chaque étape testée dans Chromium (Playwright) en vue téléphone (412 px) et PC, **en clair et en sombre**, sans aucune erreur dans la console.
- Calculs vérifiés : outils d'origine (masse molaire, m/z, plan 1/100 puis 1/10), recettes (acétate d'ammonium 10 mM → 770,8 mg/L ; 0,1 % → 1 mL/L ; mastermix 24 × 1,1), convertisseur (1 000 bar = 14 504 psi ; 1 mg/mL Phe = 6,054 mM), facteur Z (1,0029 µL/mg à 20 °C, conforme à la table ISO), adduits et contaminants (D5 [M+H]+ 371,1012 ; DEHP [M+H]+ 391,2843…), égaliseur, séquence de plaque (47 injections pour 30 échantillons avec le modèle), gradient (%B moyen), QR codes décodés par OpenCV, fichiers Excel ouverts par LibreOffice et openpyxl.
- Sauvegarde → modification → restauration : OK ; la v1 relit les mêmes données : OK.
