
import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { router } from 'expo-router';

export default function PaymentFailed() {
  return (
    <View style={styles.container}>
      <Text style={styles.icon}>✕</Text>
      <Text style={styles.title}>Payment Failed</Text>
      <Text>Please try making the payment again.</Text>

      <Pressable style={styles.button} onPress={() => router.back()}>
        <Text style={styles.buttonText}>Try Again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  icon: { fontSize: 60, color: 'red' },
  title: { fontSize: 25, fontWeight: 'bold', marginVertical: 12 },
  button: { marginTop: 25, backgroundColor: '#208AEF', padding: 15, borderRadius: 8 },
  buttonText: { color: '#fff', fontWeight: 'bold' },
});
