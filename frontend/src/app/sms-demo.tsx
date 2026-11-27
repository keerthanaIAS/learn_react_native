import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Alert } from 'react-native';
import * as SMS from 'expo-sms';

export default function SmsDemo() {
  const [phoneNumber, setPhoneNumber] = useState('+919876543210');
  const [message, setMessage] = useState('Hello! This is a test message from React Native.');

  const handleSendSMS = async () => {
    // 1. Check if the device can send SMS
    const isAvailable = await SMS.isAvailableAsync();

    if (!isAvailable) {
      Alert.alert('Not Supported', 'SMS is not available on this device (e.g., iPad or Emulator without SIM).');
      return;
    }

    try {
      // 2. Open the native SMS app with prefilled data
      const { result } = await SMS.sendSMSAsync(
        [phoneNumber], // Array of recipients
        message        // The message body
      );

      // 3. Handle the result (Sent or Cancelled)
      if (result === 'sent') {
        Alert.alert('Success', 'The SMS was sent successfully.');
      } else {
        Alert.alert('Cancelled', 'You closed the SMS app without sending.');
      }
    } catch (error) {
      console.log('SMS Error:', error);
      Alert.alert('Error', 'Something went wrong while opening the SMS app.');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>SMS Demo</Text>
      <Text style={styles.subtitle}>
        This will open your phone's native Messaging app.
      </Text>

      <Text style={styles.label}>Phone Number</Text>
      <TextInput
        style={styles.input}
        value={phoneNumber}
        onChangeText={setPhoneNumber}
        keyboardType="phone-pad"
        placeholder="+91..."
      />

      <Text style={styles.label}>Message</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        value={message}
        onChangeText={setMessage}
        multiline
        numberOfLines={4}
        placeholder="Type your message..."
      />

      <Pressable style={styles.button} onPress={handleSendSMS}>
        <Text style={styles.buttonText}>Open SMS App</Text>
      </Pressable>

      <Text style={styles.hint}>
        Note: If you are using a Dual SIM phone, the OS will ask you to choose SIM 1 or SIM 2 when you tap "Send" inside the messaging app.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#F2F5FA', justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', marginBottom: 5 },
  subtitle: { fontSize: 14, color: '#666', textAlign: 'center', marginBottom: 30 },
  label: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 5 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 15,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  button: {
    backgroundColor: '#2563EB',
    padding: 16,
    borderRadius: 10,
    marginTop: 10,
  },
  buttonText: { color: 'white', textAlign: 'center', fontWeight: 'bold', fontSize: 16 },
  hint: { marginTop: 25, color: '#64748B', fontSize: 12, textAlign: 'center', lineHeight: 18 },
});