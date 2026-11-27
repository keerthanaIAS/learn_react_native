
import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

export default function PaymentSuccess() {
  const { paymentId } = useLocalSearchParams<{ paymentId: string }>();

  return (
    <View style={styles.container}>
      <Text style={styles.icon}>✓</Text>
      <Text style={styles.title}>Payment Successful!</Text>
      <Text style={styles.message}>Your payment has been verified.</Text>
      <Text style={styles.detail}>Payment ID: {paymentId}</Text>

      <Pressable style={styles.button} onPress={() => router.replace('/')}>
        <Text style={styles.buttonText}>Go Home</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  icon: { fontSize: 60, color: 'green' },
  title: { fontSize: 25, fontWeight: 'bold', marginVertical: 12 },
  message: { fontSize: 16 },
  detail: { marginTop: 15, color: '#666' },
  button: { marginTop: 25, backgroundColor: '#208AEF', padding: 15, borderRadius: 8 },
  buttonText: { color: '#fff', fontWeight: 'bold' },
});
