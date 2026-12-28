
import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
} from 'react-native';

import TrackPlayer, {
    PlayerCommand,
    useIsPlaying,
    useProgress,
} from '@rntp/player';

import { Asset } from 'expo-asset';

// Initialize only once, even if the screen is opened again.
let setupPromise: Promise<void> | null = null;

async function initializePlayer() {
    if (!setupPromise) {
        setupPromise = (async () => {
            await TrackPlayer.setupPlayer({
                contentType: 'music',
                handleAudioBecomingNoisy: true,
                android: {
                    wakeMode: 'local',
                },
            });

            TrackPlayer.setCommands({
                capabilities: [
                    PlayerCommand.PlayPause,
                    PlayerCommand.Next,
                    PlayerCommand.Previous,
                    PlayerCommand.Stop,
                    PlayerCommand.Seek,
                ],
            });

            const audioAsset = Asset.fromModule(
                require('../../assets/audio/sample.mp3')
            );

            await audioAsset.downloadAsync();

            await TrackPlayer.setMediaItems([
                {
                    mediaId: 'sample-1',
                    url: 'https://raw.githubusercontent.com/freedom195/mp3_test_fils/refs/heads/master/Butterfly.mp3',
                    title: 'Sample Audio 1',
                    artist: 'Demo Artist',
                },
                {
                    mediaId: 'sample-2',
                    url: 'https://raw.githubusercontent.com/freedom195/mp3_test_fils/refs/heads/master/Nocturne.mp3',
                    title: 'Sample Audio 2',
                    artist: 'Demo Artist',
                },
            ]);
        })().catch((error) => {
            setupPromise = null;
            throw error;
        });
    }

    return setupPromise;
}

export default function AudioPlayerDemo() {
    const playing = useIsPlaying();
    const { position, duration } = useProgress();

    const [ready, setReady] = useState(false);
    const [error, setError] = useState('');

    const performSkipToNext = () => TrackPlayer.skipToNext();
    const performSkipToPrevious = () => TrackPlayer.skipToPrevious();

    useEffect(() => {
        let mounted = true;

        initializePlayer()
            .then(() => {
                if (mounted) setReady(true);
            })
            .catch((err) => {
                console.error('Player initialization failed:', err);
                if (mounted) {
                    setError(String(err?.message ?? err));
                }
            });

        return () => {
            mounted = false;
        };
    }, []);

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${String(secs).padStart(2, '0')}`;
    };

    if (error) {
        return (
            <View style={styles.container}>
                <Text style={styles.error}>Player error: {error}</Text>
            </View>
        );
    }

    if (!ready) {
        return (
            <View style={styles.container}>
                <ActivityIndicator size="large" />
                <Text style={styles.text}>Initializing audio player...</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <Text style={styles.heading}>Audio Player POC</Text>

            <Text style={styles.musicIcon}>♫</Text>

            <Text style={styles.title}>Sample Audio</Text>
            <Text style={styles.subtitle}>Demo Artist</Text>

            <View style={styles.progressContainer}>
                <Text style={styles.time}>{formatTime(position)}</Text>
                <Text style={styles.time}>{formatTime(duration)}</Text>
            </View>

            <View style={styles.controls}>
                <TouchableOpacity
                    style={styles.button}
                    onPress={() => TrackPlayer.skipToPrevious()}
                >
                    <Text style={styles.buttonText}>⏮</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.button}
                    onPress={() => TrackPlayer.seekTo(Math.max(0, position - 10))}
                >
                    <Text style={styles.buttonText}>-10s</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.playButton}
                    onPress={() => {
                        if (playing) {
                            TrackPlayer.pause();
                        } else {
                            TrackPlayer.play();
                        }
                    }}
                >
                    <Text style={styles.playText}>
                        {playing ? 'PAUSE' : 'PLAY'}
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.button}
                    onPress={() =>
                        TrackPlayer.seekTo(Math.min(duration, position + 10))
                    }
                >
                    <Text style={styles.buttonText}>+10s</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.button}
                    onPress={() => TrackPlayer.skipToNext()}
                >
                    <Text style={styles.buttonText}>⏭</Text>
                </TouchableOpacity>
            </View>


            <TouchableOpacity
                style={styles.stopButton}
                onPress={() => TrackPlayer.stop()}
            >
                <Text style={styles.buttonText}>STOP</Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    heading: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#222222',
    },
    musicIcon: {
        fontSize: 100,
        color: '#FF5722',
        marginTop: 35,
    },
    title: {
        fontSize: 22,
        fontWeight: 'bold',
        marginTop: 20,
    },
    subtitle: {
        fontSize: 16,
        color: '#777777',
        marginTop: 6,
    },
    progressContainer: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 40,
    },
    time: {
        color: '#555555',
        fontSize: 14,
    },
    controls: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 25,
        marginTop: 25,
    },
    button: {
        backgroundColor: '#EEEEEE',
        padding: 15,
        borderRadius: 30,
    },
    buttonText: {
        fontWeight: 'bold',
        color: '#222222',
    },
    playButton: {
        backgroundColor: '#FF5722',
        paddingHorizontal: 28,
        paddingVertical: 18,
        borderRadius: 30,
    },
    playText: {
        color: '#FFFFFF',
        fontWeight: 'bold',
    },
    stopButton: {
        marginTop: 30,
        padding: 15,
    },
    text: {
        marginTop: 15,
    },
    error: {
        color: 'red',
        textAlign: 'center',
    },
});
