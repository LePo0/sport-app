import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { colors } from '../theme/colors';
import { Icon } from './ui/Icon';

type Props = {
    mediaPath: string | null;
    mediaType: 'image' | 'video' | null;
    /** Vidéo figée sur la 1re frame (vignettes). */
    paused?: boolean;
    /** `contain` : la vidéo, exportée sur bg, se fond dans le fond. */
    fit?: 'cover' | 'contain';
    /** Taille de l'icône haltère affichée sans média. */
    placeholderIconSize?: number;
    style?: StyleProp<ViewStyle>;
};

// Média posé directement sur bg, sans cadre
export function ExerciseMedia({
    mediaPath,
    mediaType,
    paused = false,
    fit = 'cover',
    placeholderIconSize = 28,
    style,
}: Props) {
    const videoPlayer = useVideoPlayer(mediaType === 'video' && mediaPath ? mediaPath : null, (player) => {
        player.loop = true;
        player.muted = true;
        if (!paused) player.play();
    });

    let content: React.ReactNode;
    if (mediaType === 'image' && mediaPath) {
        content = <Image source={{ uri: mediaPath }} contentFit={fit} transition={150} style={s.media} />;
    } else if (mediaType === 'video' && mediaPath) {
        content = <VideoView player={videoPlayer} style={s.media} contentFit={fit} nativeControls={false} />;
    } else {
        content = <Icon name="dumbbell" size={placeholderIconSize} color={colors.textDecor} strokeWidth={1.6} />;
    }

    return (
        <View style={[s.container, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {content}
        </View>
    );
}

const s = StyleSheet.create({
    container: {
        width: '100%',
        overflow: 'hidden',
        backgroundColor: colors.bg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    media: { width: '100%', height: '100%', backgroundColor: colors.bg },
});
