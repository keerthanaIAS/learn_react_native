
import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { router } from 'expo-router';

export default function PaymentPending() {
  return (
    <View style={styles.container}>
      <Text style={styles.icon}>◷</Text>
      <Text style={styles.title}>Payment Pending</Text>
      <Text>
        Your payment is not yet confirmed as captured.
        Please check the payment status again.
      </Text>

      <Pressable style={styles.button} onPress={() => router.replace('/')}>
        <Text style={styles.buttonText}>Go Home</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  icon: { fontSize: 60, color: '#E59A00' },
  title: { fontSize: 25, fontWeight: 'bold', marginVertical: 12 },
  button: { marginTop: 25, backgroundColor: '#208AEF', padding: 15, borderRadius: 8 },
  buttonText: { color: '#fff', fontWeight: 'bold' },
});
