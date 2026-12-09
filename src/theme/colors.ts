/**
 * Palette « Néon maîtrisé ».
 * Règles : cyan = action / état actif uniquement, ambre = repos uniquement,
 * rouge = dialogues de confirmation uniquement.
 */
const palette = {
    bg: '#0A0E12', // fond — les vidéos d'exercices sont exportées dessus
    surface: '#121820', // cartes, lignes de liste
    surface2: '#1A222C', // champs, chips, boutons secondaires, boutons icône
    tabBar: '#0D1217',
    line: '#243040', // séparateurs (rares), pistes de progression vides
    hairline: '#1A222C', // séparateur interne d'une carte

    text: '#EAF0F5',
    text2: '#8B9AA9', // libellés, méta
    textDecor: '#5E6C7A', // poignées, placeholders de média — jamais pour du texte lisible

    accent: '#26E6FF', // action, élément actif, effort
    onAccent: '#061015', // texte / icône posé sur accent
    accentSoft: 'rgba(38,230,255,0.12)',
    accentMuted: 'rgba(38,230,255,0.35)', // zone normale de la jauge IMC

    rest: '#FFB547', // repos et pauses uniquement
    restSoft: 'rgba(255,181,71,0.12)',

    danger: '#FF5D6C', // dialogues de suppression uniquement

    overlay: 'rgba(0,0,0,0.75)', // fond assombri des modales
} as const;

export const colors = {
    ...palette,

    // Alias de l'ancien thème — à supprimer une fois les écrans migrés (phase 4)
    background: palette.bg,
    surfaceElevated: palette.surface2,
    accentPrimary: palette.accent,
    accentSecondary: palette.accent,
    textPrimary: palette.text,
    textSecondary: palette.text2,
    success: palette.accent,
    warning: palette.rest,
    border: palette.line,
    borderAccent: palette.accentSoft,
    disabled: palette.line,
} as const;

export type Colors = typeof colors;
