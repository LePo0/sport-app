/** Respiration guidée pendant le repos : expiration plus longue que l'inspiration, pour calmer le cœur. */
export const INHALE_SECONDS = 4;
export const EXHALE_SECONDS = 6;
export const BREATH_CYCLE_SECONDS = INHALE_SECONDS + EXHALE_SECONDS;

export type BreathingPhase = 'inhale' | 'exhale';

/** Phase à un instant du repos (secondes écoulées depuis son début) et secondes restantes dans la phase. */
export function breathingPhaseAt(elapsedSeconds: number): { phase: BreathingPhase; secondsLeft: number } {
    const t = ((Math.floor(elapsedSeconds) % BREATH_CYCLE_SECONDS) + BREATH_CYCLE_SECONDS) % BREATH_CYCLE_SECONDS;
    return t < INHALE_SECONDS
        ? { phase: 'inhale', secondsLeft: INHALE_SECONDS - t }
        : { phase: 'exhale', secondsLeft: BREATH_CYCLE_SECONDS - t };
}
