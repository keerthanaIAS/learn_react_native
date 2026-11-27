// To test the "Allow once / Allow only this time" permission concept locally, you need to trigger a dangerous permission (like Camera or Location).
// When you request it, Android will show you the dialog with the "Only this time" (Allow once) and "While using the app" options.
import { useState } from 'react';
import { View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import * as Location from 'expo-location';

export default function PermissionTestDemo() {
  const [status, setStatus] = useState('Not requested');

  const requestPermission = async () => {
    // This will trigger the native Android/iOS permission dialog
    const { status: resultStatus } = await Location.requestForegroundPermissionsAsync();
    
    setStatus(resultStatus);

    if (resultStatus === 'granted') {
      // On Android, this means the user tapped "Only this time" OR "While using the app"
      Alert.alert('Granted', 'Permission granted. (Did you tap "Only this time"?)');
    } else {
      Alert.alert('Denied', 'Permission denied.');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Permission Test</Text>
      
      <View style={styles.card}>
        <Text style={styles.label}>Current Status:</Text>
        <Text style={styles.value}>{status}</Text>
      </View>

      <Pressable style={styles.button} onPress={requestPermission}>
        <Text style={styles.buttonText}>Request Location</Text>
      </Pressable>

      <Text style={styles.hint}>
        Tap "Request Location". On the system dialog, choose "Only this time" (Allow once). Then, kill the app and reopen it to see the permission reset.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#F2F5FA', justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
  card: { backgroundColor: '#fff', padding: 20, borderRadius: 10, marginBottom: 20 },
  label: { fontSize: 14, color: '#666' },
  value: { fontSize: 18, fontWeight: 'bold', marginTop: 5 },
  button: { backgroundColor: '#2563EB', padding: 16, borderRadius: 10 },
  buttonText: { color: 'white', textAlign: 'center', fontWeight: 'bold', fontSize: 16 },
  hint: { marginTop: 20, color: '#666', fontSize: 13, textAlign: 'center', lineHeight: 18 }
});