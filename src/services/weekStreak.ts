/** Clé « AAAA-MM-JJ » en heure locale (même format que la date SQLite). */
export function toDateKey(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * Nombre de semaines consécutives (lundi → dimanche) contenant au moins une séance.
 * `weekMondays` : lundis (clé « AAAA-MM-JJ ») des semaines où une séance a eu lieu.
 * La semaine en cours sans séance ne casse pas la série : on repart de la précédente.
 */
export function computeWeekStreak(weekMondays: Iterable<string>, today: Date = new Date()): number {
    const weeks = new Set(weekMondays);

    const cursor = new Date(today);
    cursor.setHours(12, 0, 0, 0); // midi : évite les décalages au changement d'heure
    cursor.setDate(cursor.getDate() - ((cursor.getDay() + 6) % 7)); // lundi de la semaine en cours

    if (!weeks.has(toDateKey(cursor))) cursor.setDate(cursor.getDate() - 7);
    let streak = 0;
    while (weeks.has(toDateKey(cursor))) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 7);
    }
    return streak;
}
