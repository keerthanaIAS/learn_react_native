import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    FORMS_API_URL,
    loadFormsForDisplay,
    startAutoSync,
    StoredFormRecord,
    submitFormSmart,
} from '../db/pouchMongoSync';
import NetInfo from '@react-native-community/netinfo';

export default function OfflineFormScreen() {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [errorMessage, setErrorMessage] = useState('');

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showSuccessPage, setShowSuccessPage] = useState(false);

    const [lastSubmittedRecord, setLastSubmittedRecord] =
        useState<StoredFormRecord | null>(null);
    const [submittedRecords, setSubmittedRecords] = useState<StoredFormRecord[]>([]);

    const mountedRef = useRef(true);

    const refreshRecords = useCallback(async () => {
        try {
            const records = await loadFormsForDisplay(FORMS_API_URL);
            if (mountedRef.current) {
                setSubmittedRecords(records);
            }
        } catch {
            // Silently ignore so offline state never disrupts the user
        }
    }, []);

    const handleSubmitForm = async () => {
        if (isSubmitting) return;

        if (!name.trim()) {
            setErrorMessage('Please enter your full name.');
            return;
        }

        setErrorMessage('');
        setIsSubmitting(true);

        try {
            const result = await submitFormSmart(
                { name: name.trim(), email: email.trim() },
                FORMS_API_URL
            );

            if (!mountedRef.current) return;

            if (!result.success || !result.record) {
                setErrorMessage(result.error || 'Unable to save form. Please try again.');
                return;
            }

            setLastSubmittedRecord(result.record);
            setName('');
            setEmail('');
            setShowSuccessPage(true);

            // Optimistically ensure the newly saved record appears right away, then refresh
            setSubmittedRecords((prev) => {
                const filtered = prev.filter((item) => item.id !== result.record!.id);
                return [result.record!, ...filtered];
            });
            void refreshRecords();
        } catch {
            if (mountedRef.current) {
                setErrorMessage('Something went wrong. Please try again.');
            }
        } finally {
            if (mountedRef.current) {
                setIsSubmitting(false);
            }
        }
    };

    useEffect(() => {
        mountedRef.current = true;
        void refreshRecords();

        const stopSync = startAutoSync(FORMS_API_URL, () => {
            void refreshRecords();
        });

        return () => {
            mountedRef.current = false;
            stopSync();
        };
    }, [refreshRecords]);

    if (showSuccessPage) {
        return (
            <SafeAreaView style={styles.successContainer}>
                <Text style={styles.successIcon}>✅</Text>
                <Text style={styles.successTitle}>Form Submitted!</Text>
                <Text style={styles.successSubtitle}>
                    Thank you. Your details have been saved successfully.
                </Text>

                {lastSubmittedRecord && (
                    <View style={styles.summaryBox}>
                        <Text style={styles.summaryText}>
                            Name: {lastSubmittedRecord.name}
                        </Text>
                        <Text style={styles.summaryText}>
                            Email: {lastSubmittedRecord.email || 'N/A'}
                        </Text>
                    </View>
                )}

                <Pressable
                    style={styles.primaryButton}
                    onPress={() => {
                        setShowSuccessPage(false);
                        setLastSubmittedRecord(null);
                    }}
                >
                    <Text style={styles.primaryButtonText}>Fill Another Form</Text>
                </Pressable>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.screen}>
            <ScrollView
                contentContainerStyle={styles.container}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="none"
            >
                <Text style={styles.title}>User Details Form</Text>
                <Text style={styles.subtitle}>
                    Fill in your details below and tap submit.
                </Text>

                <TextInput
                    style={styles.input}
                    placeholder="Enter Full Name"
                    value={name}
                    onChangeText={(text) => {
                        setName(text);
                        if (errorMessage) setErrorMessage('');
                    }}
                    editable={!isSubmitting}
                />

                <TextInput
                    style={styles.input}
                    placeholder="Enter Email"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    editable={!isSubmitting}
                />

                {errorMessage ? (
                    <Text style={styles.errorText}>{errorMessage}</Text>
                ) : null}

                <Pressable
                    style={[
                        styles.primaryButton,
                        (!name.trim() || isSubmitting) && styles.disabledButton,
                    ]}
                    onPress={handleSubmitForm}
                    disabled={!name.trim() || isSubmitting}
                >
                    {isSubmitting ? (
                        <View style={styles.loadingRow}>
                            <ActivityIndicator color="#FFFFFF" />
                            <Text style={styles.primaryButtonText}>Submitting...</Text>
                        </View>
                    ) : (
                        <Text style={styles.primaryButtonText}>Submit Form</Text>
                    )}
                </Pressable>

                <Text style={styles.sectionHeading}>
                    Submitted Forms ({submittedRecords.length})
                </Text>

                {submittedRecords.map((item) => (
                    <View key={item.id} style={styles.card}>
                        <Text style={styles.cardTitle}>
                            {item.name}
                            {item.email ? ` (${item.email})` : ''}
                        </Text>
                        <Text style={styles.cardMeta}>
                            Saved{item.createdAt ? ` • ${new Date(item.createdAt).toLocaleString()}` : ''}
                        </Text>
                    </View>
                ))}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: '#FFFFFF' },
    container: { padding: 20, gap: 14 },
    title: { fontSize: 22, fontWeight: '700', marginTop: 4, color: '#111827' },
    subtitle: { fontSize: 14, color: '#6B7280', marginBottom: 4 },
    input: {
        borderWidth: 1,
        borderColor: '#D1D5DB',
        borderRadius: 8,
        padding: 12,
        fontSize: 16,
        backgroundColor: '#FFFFFF',
    },
    errorText: { color: '#DC2626', fontSize: 13, fontWeight: '500' },
    primaryButton: {
        backgroundColor: '#2563EB',
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 8,
        alignItems: 'center',
    },
    disabledButton: { backgroundColor: '#93C5FD' },
    loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    primaryButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
    sectionHeading: { fontSize: 16, fontWeight: '700', marginTop: 12, color: '#111827' },
    card: { backgroundColor: '#F3F4F6', padding: 12, borderRadius: 8 },
    cardTitle: { fontWeight: '600', fontSize: 15, color: '#111827' },
    cardMeta: { color: '#6B7280', fontSize: 12, marginTop: 4 },
    successContainer: {
        flex: 1,
        padding: 24,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        gap: 14,
    },
    successIcon: { fontSize: 56 },
    successTitle: { fontSize: 22, fontWeight: '700', textAlign: 'center', color: '#111827' },
    successSubtitle: { fontSize: 14, color: '#4B5563', textAlign: 'center' },
    summaryBox: {
        width: '100%',
        backgroundColor: '#F3F4F6',
        padding: 16,
        borderRadius: 10,
        gap: 6,
        marginVertical: 8,
    },
    summaryText: { fontSize: 15, fontWeight: '600', color: '#111827' },
});
