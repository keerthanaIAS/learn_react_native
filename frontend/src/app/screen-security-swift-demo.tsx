import React, { useEffect, useState } from 'react';
import {
    Button,
    NativeEventEmitter,
    NativeModules,
    Platform,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const { ScreenSecurity } = NativeModules;

export default function ScreenSecurityDemo() {
    const [enabled, setEnabled] = useState(false);
    const [simulatedRecording, setSimulatedRecording] = useState(false);
    const [lastEvent, setLastEvent] = useState<string>('None yet');

    useEffect(() => {
        if (Platform.OS !== 'ios' || !ScreenSecurity) return;

        const emitter = new NativeEventEmitter(ScreenSecurity);

        const screenshotSub = emitter.addListener('onScreenshotTaken', (data: any) => {
            setLastEvent(`Screenshot taken at ${new Date(data.timestamp).toLocaleTimeString()}`);
        });

        const captureSub = emitter.addListener('onScreenCaptureChanged', (data: any) => {
            setLastEvent(`Screen captured changed: ${String(data.captured)}`);
        });

        return () => {
            screenshotSub.remove();
            captureSub.remove();
            ScreenSecurity.disableSecureScreen();
        };
    }, []);

    const toggleSecurity = async () => {
        if (!ScreenSecurity) return;
        if (enabled) {
            ScreenSecurity.disableSecureScreen();
            setEnabled(false);
            setSimulatedRecording(false);
        } else {
            ScreenSecurity.enableSecureScreen();
            setEnabled(true);
        }
    };

    const triggerSimulatedRecording = () => {
        if (!ScreenSecurity?.debugSimulateScreenRecording || !enabled) return;
        setSimulatedRecording(true);
        ScreenSecurity.debugSimulateScreenRecording(true);

        // Automatically hide the black shield after 3 seconds so you aren't stuck on a black screen
        setTimeout(() => {
            ScreenSecurity.debugSimulateScreenRecording(false);
            setSimulatedRecording(false);
        }, 3000);
    };

    return (
        <SafeAreaView style={styles.container}>
            <Text style={styles.title}>Screen Security Test</Text>

            <View style={styles.secretCard}>
                <Text style={styles.secretLabel}>SENSITIVE DATA</Text>
                <Text style={styles.secretValue}>PIN: 8492  |  Balance: $12,450.00</Text>
            </View>

            <Text style={styles.status}>
                Protection Status: {enabled ? 'ENABLED (Protected)' : 'DISABLED (Visible)'}
            </Text>
            <Text style={styles.status}>Last Event: {lastEvent}</Text>

            <View style={styles.buttonGroup}>
                <Button
                    title={enabled ? 'Disable Secure Screen' : 'Enable Secure Screen'}
                    onPress={toggleSecurity}
                />

                {__DEV__ && (
                    <Button
                        title={
                            simulatedRecording
                                ? 'Shield Active (Auto-closes in 3s)...'
                                : 'Simulate Screen Recording Shield (3s)'
                        }
                        onPress={triggerSimulatedRecording}
                        disabled={!enabled || simulatedRecording}
                    />
                )}
            </View>

            <View style={styles.instructions}>
                <Text style={styles.instructionTitle}>How to verify in iOS Simulator:</Text>
                <Text style={styles.instructionText}>
                    1. Tap "Enable Secure Screen".{'\n'}
                    2. Screenshot test: In Mac top menu click Device → Trigger Screenshot (do NOT use Cmd+S), then check Simulator Photos app (image will be blank/black).{'\n'}
                    3. App Switcher test: Press Cmd+Shift+H twice to see "Protected Screen".{'\n'}
                    4. Recording Shield test: Tap "Simulate Screen Recording Shield (3s)".
                </Text>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, padding: 20, justifyContent: 'center', backgroundColor: '#F5F5F7' },
    title: { fontSize: 22, fontWeight: '700', marginBottom: 16, textAlign: 'center' },
    secretCard: {
        backgroundColor: '#1C1C1E',
        padding: 20,
        borderRadius: 12,
        marginBottom: 16,
    },
    secretLabel: { color: '#8E8E93', fontSize: 12, fontWeight: '600', marginBottom: 4 },
    secretValue: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
    status: { fontSize: 14, color: '#333', marginBottom: 6, textAlign: 'center' },
    buttonGroup: { gap: 12, marginVertical: 16 },
    instructions: {
        backgroundColor: '#E5E5EA',
        padding: 14,
        borderRadius: 10,
        marginTop: 8,
    },
    instructionTitle: { fontWeight: '700', marginBottom: 6, fontSize: 14 },
    instructionText: { fontSize: 13, lineHeight: 19, color: '#222' },
});
