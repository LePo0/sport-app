import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';
import { WeightEntry } from '../types/profile';

const HEIGHT = 88;
const PAD = 6; // marge pour l'épaisseur du trait et le point final

const monthLabel = (timestamp: number) => new Date(timestamp).toLocaleDateString('fr-FR', { month: 'short' });
const formatKg = (kg: number) => `${kg.toFixed(1).replace('.', ',')} kg`;

/** Courbe simple du poids ; `entries` dans n'importe quel ordre, au moins 2 points. */
export function WeightChart({ entries }: { entries: WeightEntry[] }) {
    const [width, setWidth] = useState(0);
    const points = [...entries].sort((a, b) => a.date - b.date);
    const first = points[0];
    const last = points[points.length - 1];

    const minW = Math.min(...points.map((p) => p.weightKg));
    const maxW = Math.max(...points.map((p) => p.weightKg));
    const spanW = maxW - minW || 1;
    const spanT = last.date - first.date || 1;

    const coords = points.map((p) => ({
        x: PAD + ((p.date - first.date) / spanT) * (width - PAD * 2),
        y: PAD + (1 - (p.weightKg - minW) / spanW) * (HEIGHT - PAD * 2),
    }));
    const end = coords[coords.length - 1];
    const middle = points[Math.floor(points.length / 2)];

    return (
        <View
            onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
            accessible
            accessibilityRole="image"
            accessibilityLabel={`Évolution du poids, de ${formatKg(first.weightKg)} à ${formatKg(last.weightKg)}`}
        >
            {width > 0 ? (
                <Svg width={width} height={HEIGHT}>
                    <Polyline
                        points={coords.map((c) => `${c.x},${c.y}`).join(' ')}
                        fill="none"
                        stroke={colors.accent}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <Circle cx={end.x} cy={end.y} r={4} fill={colors.accent} />
                </Svg>
            ) : (
                <View style={{ height: HEIGHT }} />
            )}
            <View style={styles.labels}>
                <Text style={styles.label}>{monthLabel(first.date)}</Text>
                {points.length > 2 ? <Text style={styles.label}>{monthLabel(middle.date)}</Text> : null}
                <Text style={styles.label}>{monthLabel(last.date)}</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    labels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
    label: { fontFamily: fonts.body, fontSize: 11, lineHeight: 14, color: colors.text2 },
});
