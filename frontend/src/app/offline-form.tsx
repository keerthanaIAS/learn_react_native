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
    checkBackendOnline,
    FORMS_API_URL,
    loadFormsForDisplay,
    startAutoSync,
    StoredFormRecord,
    submitFormSmart,
    syncToBackendApi,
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
    const [isOnline, setIsOnline] = useState<boolean>(true);
    const [isSyncing, setIsSyncing] = useState<boolean>(false);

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

            // Immediately reflect whether it saved online (MongoDB) or offline (PouchDB)
            setIsOnline(result.savedTo === 'mongodb');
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

        const checkAndSync = async () => {
            const reachable = await checkBackendOnline(FORMS_API_URL);
            if (!mountedRef.current) return;

            setIsOnline(reachable);

            if (reachable) {
                setIsSyncing(true);
                await syncToBackendApi(FORMS_API_URL);
                await refreshRecords();
                if (mountedRef.current) setIsSyncing(false);
            }
        };

        void checkAndSync();

        const unsubscribeNet = NetInfo.addEventListener((state) => {
            if (!state.isConnected) {
                setIsOnline(false);
                setIsSyncing(false);
            } else {
                void checkAndSync();
            }
        });

        const intervalId = setInterval(() => {
            void checkAndSync();
        }, 4000);

        return () => {
            mountedRef.current = false;
            unsubscribeNet();
            clearInterval(intervalId);
        };
    }, [refreshRecords]);

    if (showSuccessPage) {
        return (
            <SafeAreaView style={styles.successContainer}>
                <Text style={styles.successIcon}>✅</Text>
                <Text style={styles.successTitle}>
                    {lastSubmittedRecord?.synced
                        ? 'Form Submitted Online!'
                        : 'Saved Offline!'}
                </Text>
                <Text style={styles.successSubtitle}>
                    {lastSubmittedRecord?.synced
                        ? 'Your details have been saved directly to MongoDB.'
                        : 'You are offline. Your form is saved locally and will sync automatically when back online.'}
                </Text>

                {lastSubmittedRecord && (
                    <View style={styles.summaryBox}>
                        <Text style={styles.summaryText}>
                            Name: {lastSubmittedRecord.name}
                        </Text>
                        <Text style={styles.summaryText}>
                            Email: {lastSubmittedRecord.email || 'N/A'}
                        </Text>
                        <Text style={styles.summaryText}>
                            Status:{' '}
                            {lastSubmittedRecord.synced
                                ? 'Synced to Server'
                                : 'Pending Sync (Local PouchDB)'}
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
                <View style={styles.headerRow}>
                    <Text style={styles.title}>User Details Form</Text>
                    <View
                        style={[
                            styles.statusBadge,
                            isOnline ? styles.onlineBadge : styles.offlineBadge,
                        ]}
                    >
                        <View
                            style={[
                                styles.statusDot,
                                isOnline ? styles.onlineDot : styles.offlineDot,
                            ]}
                        />
                        <Text
                            style={[
                                styles.statusText,
                                isOnline ? styles.onlineText : styles.offlineText,
                            ]}
                        >
                            {isSyncing
                                ? 'Syncing...'
                                : isOnline
                                    ? 'Online'
                                    : 'Offline'}
                        </Text>
                    </View>
                </View>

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
                        <View style={styles.cardHeader}>
                            <Text style={styles.cardTitle}>
                                {item.name}
                                {item.email ? ` (${item.email})` : ''}
                            </Text>
                            <Text
                                style={[
                                    styles.syncTag,
                                    item.synced === false
                                        ? styles.pendingTag
                                        : styles.syncedTag,
                                ]}
                            >
                                {item.synced === false ? 'Pending Sync' : 'Synced'}
                            </Text>
                        </View>
                        <Text style={styles.cardMeta}>
                            Saved
                            {item.createdAt
                                ? ` • ${new Date(item.createdAt).toLocaleString()}`
                                : ''}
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
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 4,
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        gap: 6,
    },
    onlineBadge: { backgroundColor: '#DCFCE7' },
    offlineBadge: { backgroundColor: '#FEE2E2' },
    statusDot: { width: 8, height: 8, borderRadius: 4 },
    onlineDot: { backgroundColor: '#16A34A' },
    offlineDot: { backgroundColor: '#DC2626' },
    statusText: { fontSize: 12, fontWeight: '700' },
    onlineText: { color: '#15803D' },
    offlineText: { color: '#B91C1C' },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
    },
    syncTag: {
        fontSize: 11,
        fontWeight: '700',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 6,
        overflow: 'hidden',
    },
    syncedTag: { backgroundColor: '#DCFCE7', color: '#15803D' },
    pendingTag: { backgroundColor: '#FEF3C7', color: '#B45309' },
});
