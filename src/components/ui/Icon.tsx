import React from 'react';
import { ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../theme/colors';

// Tracés issus des maquettes (viewBox 24, icônes au trait sauf `play`)
const paths = {
    back: 'M15 5l-7 7 7 7',
    chevronRight: 'M9 5l7 7-7 7',
    close: 'M6 6l12 12M18 6L6 18',
    plus: 'M12 5v14M5 12h14',
    edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
    trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
    drag: 'M5 9h14M5 15h14',
    skip: 'M5 5l7 7-7 7M13 5l7 7-7 7',
    arrowRight: 'M5 12h14M13 6l6 6-6 6',
    play: 'M7 4.5v15l12-7.5z',
    // Onglets
    dumbbell: 'M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12',
    list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
    calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6',
} as const;

const filled = new Set<IconName>(['play']);

export type IconName = keyof typeof paths;

interface IconProps {
    name: IconName;
    size?: number;
    color?: ColorValue;
    strokeWidth?: number;
}

export function Icon({ name, size = 20, color = colors.text, strokeWidth = 2 }: IconProps) {
    const isFilled = filled.has(name);
    return (
        <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
            <Path
                d={paths[name]}
                fill={isFilled ? color : 'none'}
                stroke={isFilled ? 'none' : color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </Svg>
    );
}
