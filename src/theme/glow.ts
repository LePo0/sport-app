/**
 * Glow — un seul élément lumineux par écran : le bouton principal,
 * ou l'étape en cours (segment de progression, anneau de repos, jour sélectionné).
 * S'applique via `boxShadow` (nouvelle architecture, rendu coloré sur Android).
 */
export const glow = {
    primary: '0 0 28px rgba(38,230,255,0.35)',
    player: '0 0 32px rgba(38,230,255,0.40)',
    active: '0 0 10px rgba(38,230,255,0.80)', // segment courant, onglet actif
    selectedDay: '0 0 16px rgba(38,230,255,0.60)',
    rest: '0 0 14px rgba(255,181,71,0.45)',
} as const;

/** Glow texte (temps total de l'écran de fin). */
export const textGlow = {
    textShadowColor: 'rgba(38,230,255,0.45)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 24,
} as const;
