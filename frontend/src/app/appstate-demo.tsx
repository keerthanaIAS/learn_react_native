
import { useCallback, useRef, useState } from 'react';
import {
    AppState,
    AppStateStatus,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';

export default function AppStateDemo() {
    const [state, setState] = useState<AppStateStatus>(
        (AppState.currentState as AppStateStatus | null) ?? 'active'
    );

    const [lastReturnedAfter, setLastReturnedAfter] = useState<number | null>(null);
    const [logs, setLogs] = useState<string[]>([]);

    const backgroundedAt = useRef<number | null>(null);

    const addLog = (message: string) => {
        const time = new Date().toLocaleTimeString();
        const entry = `${time} - ${message}`;

        console.log(`[AppState] ${message}`);
        setLogs(previous => [entry, ...previous].slice(0, 15));
    };

    useFocusEffect(
        useCallback(() => {
            addLog('AppState listener registered');

            const changeSubscription = AppState.addEventListener(
                'change',
                (nextState) => {
                    setState(nextState);

                    if (nextState === 'background') {
                        backgroundedAt.current = Date.now();
                        setLastReturnedAfter(null);
                        addLog('→ background: pause timers, save drafts');
                    } else if (nextState === 'active') {
                        if (backgroundedAt.current !== null) {
                            const seconds = Math.round(
                                (Date.now() - backgroundedAt.current) / 1000
                            );

                            backgroundedAt.current = null;
                            setLastReturnedAfter(seconds);
                            addLog(`→ active after ${seconds}s in background`);
                        } else {
                            addLog('→ active (initial or from blur/inactive)');
                        }
                    } else if (nextState === 'inactive') {
                        addLog('→ inactive (iOS transition)');
                    }
                }
            );

            // iOS memory warning
            let memorySubscription: { remove: () => void } | undefined;

            if (Platform.OS === 'ios') {
                memorySubscription = AppState.addEventListener('memoryWarning', () => {
                    addLog('memory warning — release caches');
                });
            }

            return () => {
                changeSubscription.remove();
                memorySubscription?.remove();

                addLog('AppState listeners cleaned up');
            };
        }, [])
    );

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.heading}>AppState Demo</Text>

            <Text style={styles.label}>Current state</Text>
            <Text style={styles.value}>{state}</Text>

            {lastReturnedAfter !== null && (
                <Text style={styles.sub}>
                    Last return: {lastReturnedAfter}s in background
                </Text>
            )}

            <View style={styles.divider} />

            <Text style={styles.heading}>Recent Events</Text>

            {logs.length === 0 ? (
                <Text style={styles.sub}>No events yet</Text>
            ) : (
                logs.map((log, index) => (
                    <Text key={`${index}-${log}`} style={styles.log}>
                        {log}
                    </Text>
                ))
            )}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flexGrow: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
        gap: 12,
    },
    heading: {
        fontSize: 22,
        fontWeight: '700',
        marginBottom: 10,
    },
    label: {
        fontSize: 14,
        color: '#888',
    },
    value: {
        fontSize: 32,
        fontWeight: '600',
        color: '#2563EB',
    },
    sub: {
        fontSize: 14,
        color: '#555',
    },
    divider: {
        height: 1,
        backgroundColor: '#ddd',
        width: '100%',
        marginVertical: 15,
    },
    log: {
        fontSize: 12,
        color: '#444',
        width: '100%',
        padding: 8,
        backgroundColor: '#f1f1f1',
        borderRadius: 6,
    },
});
