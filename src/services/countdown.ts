/**
 * Secondes restantes d'un compte à rebours, arrondies au-dessus, calculées depuis
 * l'heure de fin : juste même si l'app a été mise en pause en arrière-plan.
 */
export function secondsUntil(endsAt: number, now: number): number {
    return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

/** Au-delà, la fin a eu lieu hors de l'app : la notification a déjà sonné, pas de sifflet en retard. */
export const LATE_END_TOLERANCE_MS = 1500;

/** Petit retard toléré pour revenir appuyer sur « Passer le repos » : pas compté comme dépassement. */
export const REST_OVERRUN_GRACE_SECONDS = 5;

/** Secondes écoulées depuis la fin (0 avant la fin) : le « +0:47 » du repos dépassé. */
export function secondsSince(endsAt: number, now: number): number {
    return Math.max(0, Math.floor((now - endsAt) / 1000));
}

/** Dépassement compté dans le bilan quand on quitte le repos : 0 dans la marge de tolérance. */
export function countedRestOverrun(endsAt: number, leftAt: number): number {
    const overrun = secondsSince(endsAt, leftAt);
    return overrun > REST_OVERRUN_GRACE_SECONDS ? overrun : 0;
}
