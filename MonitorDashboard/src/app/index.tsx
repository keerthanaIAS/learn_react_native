import React, { useState } from 'react';
import { View, Text, TextInput, Button, StyleSheet } from 'react-native';

export default function App() {
  const [value, setValue] = useState('');
  const [status, setStatus] = useState('Waiting');

  const checkStatus = () => {
    const num = parseFloat(value);
    if (isNaN(num)) {
      setStatus('Invalid number');
      return;
    }
    setStatus(num > 80 ? `WARNING: ${num}` : `NORMAL: ${num}`);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Monitor Dashboard</Text>
      <TextInput
        style={styles.input}
        placeholder="Enter value (e.g. 42)"
        keyboardType="numeric"
        value={value}
        onChangeText={setValue}
      />
      <Button title="CHECK STATUS" onPress={checkStatus} />
      <Text style={styles.status}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  title: { fontSize: 24, marginBottom: 24 },
  input: { width: '100%', borderWidth: 1, padding: 10, marginBottom: 16 },
  status: { fontSize: 18, marginTop: 24 },
});