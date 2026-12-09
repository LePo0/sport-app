import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';

const MIN = 15;
const MAX = 35;
// Bornes des zones : maigreur, normal (atténué en accent), surpoids, obésité
const ZONES = [
    { from: 15, to: 18.5 },
    { from: 18.5, to: 25, normal: true },
    { from: 25, to: 30 },
    { from: 30, to: 35 },
];
const TICKS = [15, 18.5, 25, 30, 35];
const TICK_WIDTH = 32;

const ratio = (value: number) => (Math.min(MAX, Math.max(MIN, value)) - MIN) / (MAX - MIN);
const formatTick = (value: number) => String(value).replace('.', ',');

// Jauge IMC 15–35 en 4 segments, curseur clair positionné sur la valeur
export function BmiGauge({ bmi }: { bmi: number }) {
    return (
        <View accessible accessibilityLabel={`Jauge IMC, valeur ${formatTick(bmi)} sur une échelle de 15 à 35`}>
            <View style={styles.track}>
                <View style={styles.segments}>
                    {ZONES.map((zone) => (
                        <View
                            key={zone.from}
                            style={[styles.segment, { flex: zone.to - zone.from }, zone.normal && styles.segmentNormal]}
                        />
                    ))}
                </View>
                <View style={[styles.cursor, { left: `${ratio(bmi) * 100}%` }]} />
            </View>
            <View style={styles.ticks}>
                {TICKS.map((tick, i) => (
                    <Text
                        key={tick}
                        style={[
                            styles.tick,
                            { left: `${ratio(tick) * 100}%` },
                            i === 0 && styles.tickFirst,
                            i === TICKS.length - 1 && styles.tickLast,
                        ]}
                    >
                        {formatTick(tick)}
                    </Text>
                ))}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    track: { height: 18, justifyContent: 'center' },
    segments: { flexDirection: 'row', gap: 3 },
    segment: { height: 6, borderRadius: 3, backgroundColor: colors.line },
    segmentNormal: { backgroundColor: colors.accentMuted },
    cursor: {
        position: 'absolute',
        top: 0,
        width: 4,
        height: 18,
        marginLeft: -2,
        borderRadius: 2,
        backgroundColor: colors.text,
    },
    ticks: { height: 16, marginTop: 8 },
    tick: {
        position: 'absolute',
        width: TICK_WIDTH,
        marginLeft: -TICK_WIDTH / 2,
        textAlign: 'center',
        fontFamily: fonts.body,
        fontSize: 11,
        lineHeight: 16,
        color: colors.text2,
    },
    tickFirst: { marginLeft: 0, textAlign: 'left' },
    tickLast: { marginLeft: -TICK_WIDTH, textAlign: 'right' },
});
