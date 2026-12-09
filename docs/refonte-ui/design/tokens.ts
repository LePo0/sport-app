/**
 * Refonte UI « Néon maîtrisé » — tokens de référence.
 *
 * Ce fichier est une SOURCE à reporter dans src/theme/ (en respectant la
 * structure existante), pas un fichier à copier tel quel. Valeurs issues
 * des maquettes dans maquettes/png et maquettes/html.
 */

export const colors = {
  bg: '#0A0E12', // fond — inchangé, les vidéos d'exercices sont exportées dessus
  surface: '#121820', // cartes, lignes de liste
  surface2: '#1A222C', // champs, chips, boutons secondaires, boutons icône
  tabBar: '#0D1217',
  line: '#243040', // séparateurs (rares), pistes de progression vides
  hairline: '#1A222C', // séparateur interne d'une carte

  text: '#EAF0F5',
  text2: '#8B9AA9', // libellés, méta — contraste ≥ 4.5:1 sur bg et surface
  textDecor: '#5E6C7A', // poignées, placeholders de média — jamais pour du texte lisible

  accent: '#26E6FF', // action, élément actif, effort
  onAccent: '#061015', // texte / icône posé sur accent
  accentSoft: 'rgba(38,230,255,0.12)', // fond de chip / jour avec séance

  rest: '#FFB547', // repos et pauses uniquement
  restSoft: 'rgba(255,181,71,0.12)',

  danger: '#FF5D6C', // dialogues de suppression uniquement
} as const;

export const fonts = {
  // Barlow Condensed : chiffres et titres. Inter : tout le reste.
  display: 'BarlowCondensed_700Bold',
  displaySemi: 'BarlowCondensed_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
} as const;

export const type = {
  displayXL: { fontFamily: fonts.display, fontSize: 150, lineHeight: 135 }, // reps dans le lecteur
  displayL: { fontFamily: fonts.display, fontSize: 132, lineHeight: 119 }, // temps total, écran de fin
  displayM: { fontFamily: fonts.display, fontSize: 104, lineHeight: 94 }, // compte à rebours repos
  displayS: { fontFamily: fonts.display, fontSize: 72, lineHeight: 65 }, // IMC
  exerciseTitle: { fontFamily: fonts.display, fontSize: 40, lineHeight: 40 },
  screenTitle: { fontFamily: fonts.display, fontSize: 34, lineHeight: 34 },
  stat: { fontFamily: fonts.display, fontSize: 30, lineHeight: 30 },
  number: { fontFamily: fonts.display, fontSize: 24, lineHeight: 26 }, // valeurs dans les lignes
  cardTitle: { fontFamily: fonts.displaySemi, fontSize: 22, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22 },
  bodyMedium: { fontFamily: fonts.bodyMedium, fontSize: 16, lineHeight: 22 },
  button: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 20 },
  meta: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  // Titre de section : gris, majuscules, espacé — JAMAIS en cyan
  sectionLabel: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.7,
    textTransform: 'uppercase' as const,
  },
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const screenPadding = 20;

export const radius = { sm: 12, md: 14, lg: 16, xl: 18, card: 20, hero: 24, pill: 999 } as const;

export const sizes = {
  touch: 44, // cible tactile minimale
  buttonPrimary: 56,
  buttonPlayer: 64, // « Suivant », « Passer le repos », « Enregistrer la séance »
  buttonSecondary: 48,
  tabBarHeight: 84,
  progressSegment: 4,
} as const;

/**
 * Glow — un seul élément lumineux par écran : le bouton principal,
 * ou l'étape en cours (segment de progression, anneau de repos, jour sélectionné).
 * Android : shadowColor/shadowRadius n'ont pas d'effet ; utiliser `boxShadow`
 * (RN ≥ 0.76, nouvelle architecture) si disponible, sinon `elevation` ne donne
 * pas de halo coloré → accepter l'absence de glow plutôt qu'un rendu gris.
 */
export const glow = {
  primary: '0 0 28px rgba(38,230,255,0.35)',
  player: '0 0 32px rgba(38,230,255,0.40)',
  active: '0 0 10px rgba(38,230,255,0.80)', // segment courant, onglet actif
  selectedDay: '0 0 16px rgba(38,230,255,0.60)',
  rest: '0 0 14px rgba(255,181,71,0.45)',
} as const;
