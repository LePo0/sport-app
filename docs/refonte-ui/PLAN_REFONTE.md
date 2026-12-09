# Plan de refonte UI — « Néon maîtrisé »

> À l'attention de Claude Code. Lis ce fichier en entier avant de toucher au code.
> Les maquettes de référence sont dans `docs/refonte-ui/maquettes/` :
> `png/` (captures à 2x, la source de vérité visuelle), `html/` (mêmes écrans
> ouvrables dans un navigateur, styles inline lisibles pour extraire une
> valeur exacte), `source/` (fichiers d'origine, à ignorer sauf besoin).
> Les tokens sont dans `docs/refonte-ui/design/tokens.ts`.

## 1. Contexte

App Android perso de suivi sportif, **React Native / Expo + TypeScript, SQLite
via Drizzle, 100 % locale** (aucun backend, aucun compte). APK via EAS Build.

L'UI actuelle utilise un thème « néon sombre » (`src/theme/`, fond `#0a0e12`,
accent `#26e6ff`, tokens de glow dans `src/theme/glow.ts`). Le problème n'est
pas la palette mais son usage : le cyan est partout (titres de section,
valeurs, boutons, onglets), tout est encadré de bordures, il n'y a pas de
hiérarchie. La refonte garde le fond et le cyan et change les règles d'usage.

**Cette refonte est purement visuelle.** Elle ne modifie ni le schéma Drizzle,
ni les migrations, ni la logique métier.

## 2. Règles de design (à respecter sur chaque écran)

1. **Le cyan = l'action ou l'état actif.** Bouton principal, onglet actif,
   étape en cours, jour sélectionné. Jamais pour un titre ou un libellé.
2. **Un seul élément lumineux (glow) par écran**, celui sur lequel on doit taper
   (ou l'étape en cours dans le lecteur).
3. **Les titres de section** sont des libellés gris (`text2`), 12 px,
   majuscules, espacés (`type.sectionLabel`).
4. **Pas de bordures.** Les blocs se distinguent par leur fond (`surface`,
   `surface2`). Les séparateurs `hairline` restent rares (intérieur d'une carte).
5. **Les chiffres sont les héros** : Barlow Condensed, très grands (reps, temps,
   IMC, stats). Le texte autour est petit et gris.
6. **Ambre (`rest`) réservé aux repos/pauses**, partout : éditeur, lecteur, chips.
7. **Rouge (`danger`) uniquement dans les dialogues de confirmation.** Plus de
   corbeille rouge sur chaque ligne.
8. Cibles tactiles ≥ 44 px. Texte lisible jamais plus sombre que `text2`.
9. Titre d'écran : Barlow Condensed 34 px, en haut à gauche, plus gros que tout
   le reste de l'en-tête.

## 3. Contraintes du projet (non négociables)

- Pas de dépendance nouvelle sans justification. Exceptions acceptées pour
  cette refonte :
  - polices : `@expo-google-fonts/barlow-condensed` et `@expo-google-fonts/inter`
    (ou fichiers TTF dans `assets/fonts/` chargés via `expo-font`, déjà utilisé :
    choisis la solution la plus proche de ce qui existe) ;
  - `react-native-svg` **seulement s'il est déjà présent** dans `package.json`
    (sinon voir les variantes sans SVG plus bas). Installe avec `npx expo install`.
- Pas de gestion d'état externe : `useState` / `useRef` uniquement.
- Pas de couche repository : les écrans appellent les DAO directement. Si un
  écran a besoin d'une nouvelle requête (stats), ajoute une méthode **scopée à
  ce besoin** dans le DAO concerné, rien de spéculatif.
- Ne change pas les comportements validés :
  - chrono global **caché** pendant la séance, affiché seulement à la fin ;
  - « Quitter » avec confirmation, sans sauvegarde partielle ;
  - tours bonus illimités en fin de séquence ;
  - snapshot de la séquence jouée en fin de séance (`session_steps`) ;
  - mécanisme de réordonnancement des étapes **tel qu'il existe aujourd'hui**
    (la poignée de la maquette n'est qu'un indicateur visuel).
- Simplicité avant tout : composants petits, pas d'abstraction prématurée.

## 4. Étapes

Travaille **phase par phase**, un commit par phase (ou par écran en phase 3).
À la fin de chaque phase : `npx tsc --noEmit`, lint s'il existe, puis
récapitulatif court de ce qui a changé et de ce qui reste à vérifier sur
appareil. Ne commence pas la phase suivante si la précédente ne compile pas.

### Phase 0 — Inventaire (pas de modification)

1. Lis `src/theme/` en entier, `package.json`, la config de navigation (tab bar)
   et liste les écrans existants avec leur fichier.
2. Repère les couleurs, tailles de police et bordures codées en dur hors du
   thème (`grep` sur `#`, `borderWidth`, `fontSize`).
3. Vérifie la version de React Native et si `boxShadow` est supporté (nouvelle
   architecture, RN ≥ 0.76). Sinon, les glows Android sont abandonnés (pas de
   faux glow gris via `elevation`).
4. Rends-moi un état des lieux bref : fichiers concernés, valeurs en dur
   trouvées, décisions à prendre. **Attends ma validation** avant la phase 1.

### Phase 1 — Tokens et polices

1. Reporte `design/tokens.ts` dans `src/theme/` en **adaptant la structure
   existante** (garde les noms d'export déjà importés partout si possible,
   remplace leurs valeurs ; ajoute ce qui manque).
2. Réduis `glow.ts` aux glows listés dans `tokens.glow`.
3. Charge Barlow Condensed (600, 700) et Inter (400, 500, 600) au démarrage,
   avec le splash maintenu jusqu'au chargement des polices.
4. Remplace les couleurs en dur trouvées en phase 0 par des tokens.

### Phase 2 — Composants de base (`src/components/ui/` ou l'équivalent existant)

Crée uniquement ceux qui servent à au moins deux écrans :

| Composant | Rôle | Référence |
|---|---|---|
| `Screen` | fond `bg`, padding horizontal 20, padding haut sous la status bar | tous |
| `ScreenTitle` | titre 34 px + slot d'action à droite (bouton icône 44 px) | 02, 07, 08, 09 |
| `SectionLabel` | libellé de section gris majuscule | tous |
| `Surface` | carte `surface`, rayon 18–24, sans bordure | tous |
| `PrimaryButton` | fond `accent`, texte `onAccent`, hauteur 56 (64 en variante `player`), glow | 02, 03, 04, 06 |
| `SecondaryButton` | fond `surface2`, texte `text` (ou `rest`) | 03, 05, 06 |
| `IconButton` | rond 44 px, fond `surface2` ou transparent, `accessibilityLabel` obligatoire | partout |
| `Chip` | pill `surface2`, variantes `accent` / `rest` (fond soft + texte coloré) | 01, 07 |
| `Stepper` | − valeur + (boutons ronds 44 px, valeur en Barlow 26) | 03 |
| `Stat` | gros chiffre + légende grise | 02, 06, 08 |
| `SegmentedProgress` | un segment par étape ; fait = accent, courant = accent + glow (ou `rest` si repos), à venir = `surface2` | 04, 05, 06 |
| `StepRow` / `RestRow` | ligne d'étape numérotée (01, 02…) avec valeur à droite / ligne de repos ambre fine entre deux étapes | 03 |

Restyle la **tab bar** (fichier 10) : fond `tabBar`, filet haut `hairline`,
icônes trait 24 px, inactif `text2`, actif `accent` + petite barre lumineuse
de 28×3 px au-dessus de l'icône. Utilise les options de la lib de navigation
existante (ou `tabBar` custom si c'est déjà le cas).

### Phase 3 — Écrans (dans cet ordre)

Pour chaque écran : ouvre le PNG correspondant, reproduis la hiérarchie et
les espacements, puis liste les écarts volontaires.

1. **Lecteur — exercice** (`04-Lecteur.png`)
   - Pas de carte autour du média : la vidéo est posée directement sur `bg`
     (elle a été exportée sur `#0A0E12`), hauteur ~300.
   - En-tête : bouton fermer (= « Quitter », confirmation conservée),
     « NOM · TOUR x/y » en libellé, `SegmentedProgress` sur la séquence du tour.
   - Nom de l'exercice 40 px, valeur (reps) en `displayXL`, légende
     « répétitions · série a sur b ». Pour un exercice en durée : compte à
     rebours à la place de la valeur.
   - Ligne « Ensuite · Repos 20 s puis <exercice> ».
   - Bouton `PrimaryButton` variante player « Suivant ». **Aucun chrono global visible.**
2. **Lecteur — repos** (`05-LecteurRepos.png`)
   - Anneau de compte à rebours ambre (cercle SVG avec `strokeDashoffset`)
     et `0:14` en `displayM`. **Sans `react-native-svg`** : grand chiffre seul
     + barre de progression ambre horizontale.
   - Chips `+15 s` / `Pause` si ces actions existent déjà ; sinon ne les
     ajoute pas, signale-le.
   - Carte « À suivre » (vignette média 56 px + nom + valeur).
   - « Passer le repos » en `SecondaryButton` 64 px (pas de glow : l'anneau est
     l'élément lumineux de l'écran).
3. **Fin de séance** (`06-Fin.png`)
   - Le temps total est le héros : `displayL`, couleur `accent`, glow texte.
   - Stats : tours, exercices joués, répétitions totales — calculées depuis la
     séquence jouée (pas de nouvelle table).
   - `PrimaryButton` « Enregistrer la séance » + `SecondaryButton` « Faire un tour bonus ».
4. **Programmes** (`02-Programmes.png`)
   - Carte « Reprendre » pour le programme de la dernière séance (requête :
     dernière session → programme). S'il n'y a aucune session, carte du premier
     programme sans la ligne « Dernière fois ».
   - Stats du programme (tours, nb d'exercices, repos entre tours), bouton
     d'édition crayon, `PrimaryButton` « Lancer la séance » (seul glow de l'écran).
   - Liste « Tous les programmes » : nom + méta, bouton play rond `surface2`
     avec icône cyan **sans glow**.
5. **Édition de programme** (`03-ProgrammeEdit.png`)
   - Écran poussé, **sans tab bar**, bouton « Enregistrer » fixe en bas.
   - Nom : champ sans cadre, Barlow 34, simple filet en dessous.
   - Tours et repos entre tours en `Stepper` dans une seule carte (repos en ambre).
   - Séquence : `StepRow` numérotées, repos en `RestRow` ambre entre elles.
   - Boutons « + Exercice » / « + Repos » (ce dernier en texte ambre).
   - Suppression du programme : icône corbeille grise dans l'en-tête → dialogue.
   - Suppression d'une étape : **appui long → dialogue de confirmation**
     (pas de nouvelle dépendance). Pas de corbeille par ligne.
6. **Exercices** (`07-Exercices.png`)
   - Recherche (filtre local en mémoire), chips de filtre Tous / Répétitions /
     Durée (chip active = fond `text`, texte `bg`).
   - Grille 2 colonnes : vignette carrée sur `bg` (vidéo en pause sur la 1re
     frame ou image), nom, type. Sans média : icône haltère `textDecor`.
   - Suppression : appui long → dialogue (en gardant la liste des programmes
     impactés déjà implémentée).
7. **Séances** (`08-Seances.png`)
   - 3 stats en tête : séances ce mois-ci, semaines consécutives avec au moins
     une séance, temps total du mois. Requêtes scopées dans le DAO sessions.
   - Calendrier dans une carte `surface` : garder `react-native-calendars`,
     passer par `dayComponent` (ou `renderDay`) + `theme` pour obtenir des jours
     ronds de 34 px. Jour avec séance = fond `accentSoft` + texte `accent` gras.
     Jour sélectionné = fond `accent` + texte `onAccent` + glow. Semaine en
     français commençant lundi (`firstDay={1}` + locale `fr`).
   - Sous le calendrier : libellé de la date (« SAMEDI 29 AOÛT ») et une carte
     par séance (programme, tours/exercices, durée, chevron → `SessionDetailScreen`).
8. **Profil** (`09-Profil.png`)
   - Carte IMC : valeur `displayS`, catégorie en `accent`, « poids · taille »
     en méta, jauge 15–35 en 4 segments (zone normale 18,5–25 en accent atténué)
     avec un curseur clair : en `View`s, pas de lib.
   - Taille : ligne cliquable (valeur + chevron) qui ouvre l'édition. Plus de
     gros bouton « Enregistrer » permanent.
   - Poids : courbe simple (polyline SVG si `react-native-svg` est dispo, sinon
     omets la courbe et signale-le), champ « Nouveau poids » + bouton compact
     « Ajouter », historique en lignes date / valeur. Suppression par appui
     long → dialogue.
9. **Détail de séance** (`SessionDetailScreen`, pas de maquette) : applique
   les mêmes règles (titre, stats en tête, liste `StepRow`/`RestRow` lue depuis
   le snapshot).

### Phase 4 — Vérification

- `npx tsc --noEmit` propre, aucune couleur en dur restante hors `src/theme`
  (`grep -rn "#[0-9a-fA-F]\{6\}" src --include=*.tsx | grep -v theme`).
- Liste de contrôle par écran : un seul glow, aucun titre de section en cyan,
  aucune bordure visible, cibles ≥ 44 px, `accessibilityLabel` sur chaque
  bouton icône.
- Donne-moi la liste des écrans à vérifier sur téléphone (luminosité max, OLED)
  et les écarts connus avec les maquettes.

## 5. Hors périmètre

- Publication Play Store, catalogue d'exercices/programmes intégrés,
  export/sauvegarde des données, Health Connect.
- Toute modification du schéma Drizzle.

## 6. Données affichées dans les maquettes

Les chiffres des maquettes (66 répétitions, 4 séances, courbe de poids, noms
« [Programme 2] ») sont des exemples. Tout doit venir de la base. Quand une
valeur n'est pas calculable sans changer le schéma, n'affiche pas le bloc et
signale-le plutôt que d'inventer.
