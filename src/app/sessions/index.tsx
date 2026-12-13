import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Calendar, LocaleConfig, DateData } from 'react-native-calendars';
import { useFocusEffect, useRouter } from 'expo-router';
import { colors } from '../../theme/colors';
import { glow } from '../../theme/glow';
import { fonts, type } from '../../theme/typography';
import { radius, space } from '../../theme/layout';
import {
    getCurrentMonthStats,
    getExerciseTotalsForDate,
    getSessionDates,
    getSessionsForDate,
    getWeekStreak,
    SessionForDateItem,
} from '../../db/queries/sessionDao';
import { formatClock, formatDurationShort, formatSeconds } from '../../services/format';
import { ExerciseDayTotal } from '../../services/dailyTotals';
import { MetricType } from '../../types/enums';
import { Screen } from '../../components/ui/Screen';
import { ScreenTitle } from '../../components/ui/ScreenTitle';
import { SectionLabel } from '../../components/ui/SectionLabel';
import { Stat } from '../../components/ui/Stat';
import { Surface } from '../../components/ui/Surface';
import { Icon } from '../../components/ui/Icon';
import { IconButton } from '../../components/ui/IconButton';

LocaleConfig.locales.fr = {
    monthNames: ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'],
    monthNamesShort: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
    dayNames: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
    dayNamesShort: ['D', 'L', 'M', 'M', 'J', 'V', 'S'],
    today: "Aujourd'hui",
};
LocaleConfig.defaultLocale = 'fr';

const DAY_SIZE = 34;

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;

// « SAMEDI 29 AOÛT » (la casse est gérée par SectionLabel)
function formatDayLabel(dateString: string): string {
    const [y, m, d] = dateString.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

interface MonthStats {
    count: number;
    totalSeconds: number;
    streak: number;
}

export default function SessionsScreen() {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(true);
    const [sessionDates, setSessionDates] = useState<string[]>([]);
    const [stats, setStats] = useState<MonthStats>({ count: 0, totalSeconds: 0, streak: 0 });
    const [selectedDate, setSelectedDate] = useState<string | null>(null);
    const [sessionsForDay, setSessionsForDay] = useState<SessionForDateItem[]>([]);
    const [totalsForDay, setTotalsForDay] = useState<ExerciseDayTotal[]>([]);
    const [isLoadingDay, setIsLoadingDay] = useState(false);

    const selectedDateRef = useRef<string | null>(null);

    const selectDate = useCallback(async (dateString: string) => {
        selectedDateRef.current = dateString;
        setSelectedDate(dateString);
        setIsLoadingDay(true);
        try {
            const [daySessions, dayTotals] = await Promise.all([
                getSessionsForDate(dateString),
                getExerciseTotalsForDate(dateString),
            ]);
            // Un autre jour a pu être choisi pendant le chargement
            if (selectedDateRef.current !== dateString) return;
            setSessionsForDay(daySessions);
            setTotalsForDay(dayTotals);
        } finally {
            setIsLoadingDay(false);
        }
    }, []);

    // Relu à chaque retour sur l'écran : une séance a pu être enregistrée entre-temps
    useFocusEffect(
        useCallback(() => {
            let isActive = true;
            Promise.all([getSessionDates(), getCurrentMonthStats(), getWeekStreak()])
                .then(([dates, month, streak]) => {
                    if (!isActive) return;
                    setSessionDates(dates);
                    setStats({ ...month, streak });
                    // Par défaut, la dernière date avec une séance ; on recharge la liste du jour
                    const next = selectedDateRef.current ?? dates[dates.length - 1] ?? null;
                    if (next) selectDate(next).catch(console.error);
                })
                .catch(console.error)
                .finally(() => isActive && setIsLoading(false));
            return () => {
                isActive = false;
            };
        }, [selectDate])
    );

    const markedDates = useMemo(() => {
        const marks: Record<string, { marked?: boolean; selected?: boolean }> = {};
        for (const date of sessionDates) marks[date] = { marked: true };
        if (selectedDate) marks[selectedDate] = { ...marks[selectedDate], selected: true };
        return marks;
    }, [sessionDates, selectedDate]);

    return (
        <Screen scroll gap={22}>
            <ScreenTitle title="Séances" />

            <View style={s.stats}>
                <Stat value={stats.count} label="ce mois-ci" />
                <Stat value={stats.streak} label={stats.streak > 1 ? "semaines d'affilée" : "semaine d'affilée"} />
                <Stat value={formatDurationShort(stats.totalSeconds)} label="au total ce mois" />
            </View>

            <Surface radius={radius.hero} style={s.calendarCard}>
                {isLoading ? (
                    <ActivityIndicator color={colors.accent} style={s.loader} />
                ) : (
                    <Calendar
                        initialDate={selectedDate ?? undefined}
                        firstDay={1}
                        markedDates={markedDates}
                        onDayPress={(day: DateData) => selectDate(day.dateString).catch(console.error)}
                        dayComponent={CalendarDay}
                        customHeader={MonthHeader}
                        theme={calendarTheme}
                        style={s.calendar}
                    />
                )}
            </Surface>

            {selectedDate ? (
                <View style={s.day}>
                    <SectionLabel>{formatDayLabel(selectedDate)}</SectionLabel>
                    {isLoadingDay ? (
                        <ActivityIndicator color={colors.accent} />
                    ) : sessionsForDay.length === 0 ? (
                        <Text style={s.empty}>Aucune séance ce jour-là.</Text>
                    ) : (
                        sessionsForDay.map((session) => (
                            <Pressable
                                key={session.id}
                                onPress={() => router.push({ pathname: '/sessions/[id]', params: { id: session.id } })}
                                accessibilityRole="button"
                                accessibilityLabel={`${session.programName}, ${formatClock(session.totalDurationSeconds)}`}
                                style={({ pressed }) => [s.session, pressed && s.pressed]}
                            >
                                <View style={s.sessionBody}>
                                    <Text style={s.sessionName} numberOfLines={1}>{session.programName}</Text>
                                    <Text style={s.meta}>
                                        {plural(session.rounds, 'tour')} · {plural(session.exerciseCount * session.rounds, 'exercice')}
                                    </Text>
                                </View>
                                <Text style={s.sessionTime}>{formatClock(session.totalDurationSeconds)}</Text>
                                <Icon name="chevronRight" size={18} color={colors.text2} />
                            </Pressable>
                        ))
                    )}
                    {!isLoadingDay && totalsForDay.length > 0 ? <DayTotals totals={totalsForDay} /> : null}
                </View>
            ) : null}
        </Screen>
    );
}

const formatBreakdownValue = (total: ExerciseDayTotal, value: number) =>
    total.metricType === MetricType.REPS ? String(value) : formatSeconds(value);

// Total du jour par exercice : « Pompes · 5 × 12 + 5 × 15 → 135 rép. »
function DayTotals({ totals }: { totals: ExerciseDayTotal[] }) {
    return (
        <Surface style={s.totals}>
            <SectionLabel>Total du jour</SectionLabel>
            {totals.map((total) => {
                const isReps = total.metricType === MetricType.REPS;
                const value = isReps ? String(total.total) : formatDurationShort(total.total);
                const detail = total.breakdown
                    .map((part) => `${part.sets} × ${formatBreakdownValue(total, part.value)}`)
                    .join(' + ');
                return (
                    <View
                        key={`${total.metricType}:${total.exerciseName}`}
                        style={s.totalRow}
                        accessible
                        accessibilityLabel={`${total.exerciseName} : ${isReps ? `${total.total} répétitions` : value} au total (${detail})`}
                    >
                        <View style={s.totalBody}>
                            <Text style={s.totalName} numberOfLines={1}>{total.exerciseName}</Text>
                            <Text style={s.meta}>{detail}</Text>
                        </View>
                        <Text style={s.totalValue}>
                            {value}
                            {isReps ? <Text style={s.totalUnit}> rép.</Text> : null}
                        </Text>
                    </View>
                );
            })}
        </Surface>
    );
}

type DayComponentProps = {
    date?: DateData;
    state?: string;
    marking?: { marked?: boolean; selected?: boolean };
    onPress?: (date?: DateData) => void;
};

// Jour rond 34 px : séance = accentSoft + accent gras, sélectionné = accent + glow
function CalendarDay({ date, state, marking, onPress }: DayComponentProps) {
    if (!date) return <View style={s.dayCell} />;
    const isSelected = !!marking?.selected;
    const hasSession = !!marking?.marked;
    const isOutside = state === 'disabled' || state === 'inactive';

    return (
        <Pressable
            onPress={() => onPress?.(date)}
            style={s.dayCell}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${date.day}${hasSession ? ', séance' : ''}`}
        >
            <View style={[s.dayCircle, hasSession && s.dayWithSession, isSelected && s.daySelected]}>
                <Text
                    style={[
                        s.dayText,
                        isOutside && s.dayTextOutside,
                        hasSession && s.dayTextSession,
                        isSelected && s.dayTextSelected,
                    ]}
                >
                    {date.day}
                </Text>
            </View>
        </Pressable>
    );
}

// Initiales des jours, lundi en premier (firstDay={1})
const WEEK_DAY_INITIALS = [...LocaleConfig.locales.fr.dayNamesShort.slice(1), LocaleConfig.locales.fr.dayNamesShort[0]];

type MonthHeaderProps = {
    /** Mois affiché (XDate fourni par react-native-calendars). */
    month?: { getMonth(): number; getFullYear(): number };
    addMonth?: (count: number) => void;
};

// En-tête remplaçant celui de la bibliothèque, dont le contenu est masqué aux lecteurs d'écran
// et qui n'a pas de libellé : le mois est un titre annoncé à chaque changement, les flèches
// sont de vrais boutons nommés.
function MonthHeader({ month, addMonth }: MonthHeaderProps) {
    if (!month) return null;
    const label = `${LocaleConfig.locales.fr.monthNames[month.getMonth()]} ${month.getFullYear()}`;

    return (
        <View>
            <View style={s.monthRow}>
                <IconButton
                    icon="back"
                    variant="ghost"
                    color={colors.text2}
                    iconSize={20}
                    onPress={() => addMonth?.(-1)}
                    accessibilityLabel="Mois précédent"
                />
                <Text style={s.month} accessibilityRole="header" accessibilityLiveRegion="polite">
                    {label}
                </Text>
                <IconButton
                    icon="chevronRight"
                    variant="ghost"
                    color={colors.text2}
                    iconSize={20}
                    onPress={() => addMonth?.(1)}
                    accessibilityLabel="Mois suivant"
                />
            </View>
            {/* Initiales seules : inutiles à l'oral, masquées aux lecteurs d'écran */}
            <View style={s.weekDays} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {WEEK_DAY_INITIALS.map((initial, index) => (
                    <Text key={index} style={s.weekDay}>
                        {initial}
                    </Text>
                ))}
            </View>
        </View>
    );
}

const calendarTheme = {
    calendarBackground: 'transparent',
    weekVerticalMargin: 1,
} as Record<string, unknown>;

const s = StyleSheet.create({
    stats: { flexDirection: 'row', gap: space.sm },
    calendarCard: { paddingTop: 14, paddingHorizontal: space.md, paddingBottom: space.lg },
    calendar: { backgroundColor: 'transparent' },
    loader: { marginVertical: space.xxxl * 2 },
    // En-tête du calendrier : mêmes mesures que l'en-tête d'origine de react-native-calendars
    monthRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: space.sm },
    month: { fontFamily: fonts.displaySemi, fontSize: 22, lineHeight: 26, color: colors.text },
    weekDays: { flexDirection: 'row', justifyContent: 'space-around', height: 24, alignItems: 'center' },
    weekDay: {
        width: 32,
        marginTop: 2,
        marginBottom: 7,
        textAlign: 'center',
        fontFamily: fonts.bodySemi,
        fontSize: 11,
        color: colors.text2,
    },
    dayCell: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    dayCircle: { width: DAY_SIZE, height: DAY_SIZE, borderRadius: DAY_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
    dayWithSession: { backgroundColor: colors.accentSoft },
    daySelected: { backgroundColor: colors.accent, boxShadow: glow.selectedDay },
    dayText: { fontFamily: fonts.body, fontSize: 14, color: colors.text },
    dayTextOutside: { color: colors.text2 },
    dayTextSession: { fontFamily: fonts.bodySemi, color: colors.accent },
    dayTextSelected: { fontFamily: fonts.bodySemi, color: colors.onAccent },
    day: { gap: 10 },
    empty: { ...type.meta, color: colors.text2 },
    session: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.lg,
        paddingLeft: 18,
        paddingRight: 14,
        borderRadius: radius.card,
        backgroundColor: colors.surface,
    },
    pressed: { opacity: 0.8 },
    sessionBody: { flex: 1, gap: space.xs },
    sessionName: { ...type.cardTitle, color: colors.text },
    meta: { ...type.meta, color: colors.text2 },
    sessionTime: { ...type.stat, color: colors.text },
    totals: { gap: space.md, paddingVertical: space.lg, paddingHorizontal: 18 },
    totalRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
    totalBody: { flex: 1, gap: 2 },
    totalName: { ...type.bodyMedium, color: colors.text },
    totalValue: { ...type.number, fontVariant: ['tabular-nums'], color: colors.text },
    totalUnit: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.text2 },
});
