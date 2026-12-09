/** Chrono : « 0:14 », « 10:37 », « 1:02:37 ». */
export function formatClock(totalSeconds: number): string {
    const safe = Math.max(0, Math.round(totalSeconds));
    const hours = Math.floor(safe / 3600);
    const minutes = Math.floor((safe % 3600) / 60);
    const seconds = String(safe % 60).padStart(2, '0');
    if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`;
    return `${minutes}:${seconds}`;
}

/** Durée lisible pour les stats : « 45 s », « 12 min », « 3 h 40 ». */
export function formatDurationShort(totalSeconds: number): string {
    const safe = Math.max(0, Math.round(totalSeconds));
    if (safe < 60) return `${safe} s`;
    const totalMinutes = Math.floor(safe / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours === 0) return `${totalMinutes} min`;
    return minutes === 0 ? `${hours} h` : `${hours} h ${String(minutes).padStart(2, '0')}`;
}

/** Durée de repos / d'exercice : « 20 s », « 1 min 30 ». */
export function formatSeconds(totalSeconds: number): string {
    const safe = Math.max(0, Math.round(totalSeconds));
    if (safe < 60) return `${safe} s`;
    const minutes = Math.floor(safe / 60);
    const seconds = safe % 60;
    return seconds === 0 ? `${minutes} min` : `${minutes} min ${String(seconds).padStart(2, '0')}`;
}
