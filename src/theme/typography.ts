import { TextStyle } from 'react-native';

/** Barlow Condensed : chiffres et titres. Inter : tout le reste. */
export const fonts = {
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
    // Barlow Condensed occupe 1,2 × fontSize : en dessous, Android rogne les jambages (g, y, p)
    exerciseTitle: { fontFamily: fonts.display, fontSize: 40, lineHeight: 48 },
    screenTitle: { fontFamily: fonts.display, fontSize: 34, lineHeight: 41 },
    stat: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36 },
    number: { fontFamily: fonts.display, fontSize: 24, lineHeight: 26 }, // valeurs dans les lignes
    cardTitle: { fontFamily: fonts.displaySemi, fontSize: 22, lineHeight: 27 },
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
        textTransform: 'uppercase',
    },
} as const satisfies Record<string, TextStyle>;
