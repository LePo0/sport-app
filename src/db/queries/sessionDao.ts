import { asc, desc, eq, sql } from 'drizzle-orm';
import { db, sqliteDatabase } from '../client';
import { programs, sessionSteps, sessions } from '../schema';
import { StepType } from '../../types/enums';
import { SessionStep } from '../../types/session';
import { computeWeekStreak } from '../../services/weekStreak';
import { computeExerciseDayTotals, ExerciseDayTotal } from '../../services/dailyTotals';

export interface SessionStepInput {
    stepType: StepType;
    exerciseName: string | null;
    orderIndex: number;
    sets: number | null;
    reps: number | null;
    durationSeconds: number | null;
    restAfterSetSeconds: number | null;
    restAfterExerciseSeconds: number | null;
}

function generateId(): string {
    return `sess_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

export async function createSession(
    programId: string,
    programName: string,
    date: Date,
    totalDurationSeconds: number,
    rounds: number,
    restBetweenRoundsSeconds: number,
    steps: SessionStepInput[],
    restOverrunSeconds = 0
): Promise<string> {
    const id = generateId();

    sqliteDatabase.execSync('BEGIN');
    try {
        await db.insert(sessions).values({
            id,
            programId,
            programName,
            date: date.getTime(),
            totalDurationSeconds,
            rounds,
            restBetweenRoundsSeconds,
            restOverrunSeconds,
        });

        if (steps.length > 0) {
            await db.insert(sessionSteps).values(
                steps.map((step) => ({
                    sessionId: id,
                    stepType: step.stepType,
                    exerciseName: step.exerciseName,
                    orderIndex: step.orderIndex,
                    sets: step.sets,
                    reps: step.reps,
                    durationSeconds: step.durationSeconds,
                    restAfterSetSeconds: step.restAfterSetSeconds,
                    restAfterExerciseSeconds: step.restAfterExerciseSeconds,
                }))
            );
        }

        sqliteDatabase.execSync('COMMIT');
    } catch (error) {
        sqliteDatabase.execSync('ROLLBACK');
        throw error;
    }

    return id;
}

export async function getSessionById(sessionId: string): Promise<{
    id: string;
    programId: string;
    programName: string;
    date: number;
    totalDurationSeconds: number;
    rounds: number;
    restBetweenRoundsSeconds: number;
} | null> {
    const result = await db.select().from(sessions).where(eq(sessions.id, sessionId)).get();
    return result || null;
}

export async function getSessionSteps(sessionId: string): Promise<SessionStep[]> {
    const rows = await db
        .select()
        .from(sessionSteps)
        .where(eq(sessionSteps.sessionId, sessionId))
        .orderBy(asc(sessionSteps.orderIndex))
        .all();

    return rows as SessionStep[];
}

// Dernière séance jouée (carte « Reprendre » de l'écran Programmes)
export async function getLastSession(): Promise<{ programId: string; date: number; totalDurationSeconds: number } | null> {
    const row = await db
        .select({ programId: sessions.programId, date: sessions.date, totalDurationSeconds: sessions.totalDurationSeconds })
        .from(sessions)
        .orderBy(desc(sessions.date))
        .limit(1)
        .get();
    return row ?? null;
}

export async function getSessionDates(): Promise<string[]> {
    const dateExpr = sql<string>`strftime('%Y-%m-%d', ${sessions.date} / 1000, 'unixepoch', 'localtime')`;

    const rows = await db
        .select({ date: dateExpr })
        .from(sessions)
        .groupBy(dateExpr)
        .orderBy(dateExpr)
        .all();

    return rows.map((row) => row.date);
}

export interface SessionForDateItem {
    id: string;
    programId: string;
    programName: string;
    totalDurationSeconds: number;
    rounds: number;
    /** Nombre d'exercices de la séquence jouée (snapshot), par tour. */
    exerciseCount: number;
}

export async function getSessionsForDate(date: string): Promise<SessionForDateItem[]> {
    const rows = await db
        .select({
            id: sessions.id,
            programId: sessions.programId,
            programName: sql<string>`coalesce(${sessions.programName}, ${programs.name}, 'Programme')`,
            totalDurationSeconds: sessions.totalDurationSeconds,
            rounds: sessions.rounds,
            exerciseCount: sql<number>`(
                select count(*) from ${sessionSteps}
                where ${sessionSteps.sessionId} = ${sessions.id} and ${sessionSteps.stepType} = ${StepType.EXERCISE}
            )`,
        })
        .from(sessions)
        .leftJoin(programs, eq(programs.id, sessions.programId))
        .where(sql`strftime('%Y-%m-%d', ${sessions.date} / 1000, 'unixepoch', 'localtime') = ${date}`)
        .orderBy(asc(sessions.date))
        .all();

    return rows;
}

// Total par exercice des séances d'une journée (« 135 pompes », « 4 min de gainage »)
export async function getExerciseTotalsForDate(date: string): Promise<ExerciseDayTotal[]> {
    const rows = await db
        .select({
            exerciseName: sessionSteps.exerciseName,
            sets: sessionSteps.sets,
            reps: sessionSteps.reps,
            durationSeconds: sessionSteps.durationSeconds,
            rounds: sessions.rounds,
        })
        .from(sessionSteps)
        .innerJoin(sessions, eq(sessions.id, sessionSteps.sessionId))
        .where(
            sql`strftime('%Y-%m-%d', ${sessions.date} / 1000, 'unixepoch', 'localtime') = ${date}
                and ${sessionSteps.stepType} = ${StepType.EXERCISE}`
        )
        .orderBy(asc(sessions.date), asc(sessionSteps.orderIndex))
        .all();

    return computeExerciseDayTotals(rows);
}

// Stats d'en-tête de l'écran Séances : séances et temps total du mois en cours
export async function getCurrentMonthStats(): Promise<{ count: number; totalSeconds: number }> {
    const row = await db
        .select({
            count: sql<number>`count(*)`,
            totalSeconds: sql<number>`coalesce(sum(${sessions.totalDurationSeconds}), 0)`,
        })
        .from(sessions)
        .where(
            sql`strftime('%Y-%m', ${sessions.date} / 1000, 'unixepoch', 'localtime') = strftime('%Y-%m', 'now', 'localtime')`
        )
        .get();
    return { count: row?.count ?? 0, totalSeconds: row?.totalSeconds ?? 0 };
}

// Semaines consécutives (lundi → dimanche) avec au moins une séance.
// La semaine en cours ne casse pas la série tant qu'elle n'est pas finie.
export async function getWeekStreak(): Promise<number> {
    const mondayExpr = sql<string>`date(${sessions.date} / 1000, 'unixepoch', 'localtime', 'weekday 0', '-6 days')`;
    const rows = await db.select({ monday: mondayExpr }).from(sessions).groupBy(mondayExpr).all();
    return computeWeekStreak(rows.map((row) => row.monday));
}

export async function getSessionDetail(sessionId: string): Promise<{
    id: string;
    programId: string;
    programName: string;
    date: number;
    totalDurationSeconds: number;
    rounds: number;
    restBetweenRoundsSeconds: number;
    restOverrunSeconds: number;
} | null> {
    const row = await db
        .select({
            id: sessions.id,
            programId: sessions.programId,
            programName: sessions.programName,
            date: sessions.date,
            totalDurationSeconds: sessions.totalDurationSeconds,
            rounds: sessions.rounds,
            restBetweenRoundsSeconds: sessions.restBetweenRoundsSeconds,
            restOverrunSeconds: sessions.restOverrunSeconds,
        })
        .from(sessions)
        .where(eq(sessions.id, sessionId))
        .get();

    return row ?? null;
}
