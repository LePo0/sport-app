/**
 * Secondes restantes d'un compte à rebours, arrondies au-dessus, calculées depuis
 * l'heure de fin : juste même si l'app a été mise en pause en arrière-plan.
 */
export function secondsUntil(endsAt: number, now: number): number {
    return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

/** Au-delà, la fin a eu lieu hors de l'app : la notification a déjà sonné, pas de sifflet en retard. */
export const LATE_END_TOLERANCE_MS = 1500;
