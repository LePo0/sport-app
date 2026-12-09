import * as SQLite from 'expo-sqlite';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from '../client';
import { programs, programSteps } from '../schema';
import { StepType } from '../../types/enums';

export interface ProgramSummary {
    id: string;
    name: string;
    rounds: number;
    restBetweenRoundsSeconds: number;
    createdAt: number;
    exerciseCount: number;
}

function generateId(): string {
    return `prog_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

export async function createProgram(name: string, rounds: number, restBetweenRoundsSeconds: number = 0): Promise<string> {
    const id = generateId();
    await db.insert(programs).values({ id, name, rounds, restBetweenRoundsSeconds, createdAt: Date.now() });
    return id;
}

export async function updateProgram(id: string, name: string, rounds: number, restBetweenRoundsSeconds: number = 0): Promise<void> {
    await db.update(programs).set({ name, rounds, restBetweenRoundsSeconds }).where(eq(programs.id, id));
}

export async function getAllPrograms(): Promise<{ id: string; name: string; rounds: number; restBetweenRoundsSeconds: number; createdAt: number }[]> {
    return db.select().from(programs).all();
}

export async function getProgramById(id: string): Promise<{ id: string; name: string; rounds: number; restBetweenRoundsSeconds: number; createdAt: number } | null> {
    const result = await db.select().from(programs).where(eq(programs.id, id)).get();
    return result || null;
}

// Liste des programmes avec leur nombre d'exercices (écran Programmes)
export async function getProgramSummaries(): Promise<ProgramSummary[]> {
    return db
        .select({
            id: programs.id,
            name: programs.name,
            rounds: programs.rounds,
            restBetweenRoundsSeconds: programs.restBetweenRoundsSeconds,
            createdAt: programs.createdAt,
            exerciseCount: sql<number>`count(${programSteps.id})`,
        })
        .from(programs)
        .leftJoin(
            programSteps,
            sql`${programSteps.programId} = ${programs.id} and ${programSteps.stepType} = ${StepType.EXERCISE}`
        )
        .groupBy(programs.id)
        .orderBy(asc(programs.createdAt))
        .all();
}

// Se met à jour quand un programme ou ses étapes changent
export function watchProgramSummaries(callback: (programs: ProgramSummary[]) => void): () => void {
    const refresh = () => getProgramSummaries().then(callback).catch(console.error);
    refresh();

    const subscription = SQLite.addDatabaseChangeListener(({ tableName }) => {
        if (tableName === 'programs' || tableName === 'programSteps') refresh();
    });

    return () => {
        subscription.remove();
    };
}

export async function deleteProgram(id: string): Promise<void> {
    await db.delete(programs).where(eq(programs.id, id));
}
