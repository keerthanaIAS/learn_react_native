
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Switch,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ScreenCapture from 'expo-screen-capture';

export default function ScreenSecureDemo() {
  const [enabled, setEnabled] = useState(true);
  const [screenshotCount, setScreenshotCount] = useState(0);
  const [message, setMessage] = useState('Starting...');

  useEffect(() => {
    let active = true;

    const startProtection = async () => {
      try {
        const available = await ScreenCapture.isAvailableAsync();

        console.log('Screen capture API available:', available);

        if (!available) {
          setMessage('Screen capture API unavailable');
          return;
        }

        await ScreenCapture.preventScreenCaptureAsync(
          'ios-secure-demo'
        );

        console.log('Protection request completed');

        if (active) {
          setMessage('Protection request completed');
        }
      } catch (error) {
        console.error('Protection failed:', error);
        if (active) setMessage('Protection failed');
      }
    };

    const subscription = ScreenCapture.addScreenshotListener(() => {
      console.log('Screenshot event received');

      setScreenshotCount((previous) => previous + 1);

      Alert.alert(
        'Screenshot detected',
        'iOS reported that a screenshot was taken.'
      );
    });

    if (enabled) {
      startProtection();
    }

    return () => {
      active = false;
      subscription.remove();

      ScreenCapture.allowScreenCaptureAsync('ios-secure-demo')
        .catch(console.error);
    };
  }, [enabled]);

  const toggleProtection = async (value: boolean) => {
    try {
      if (value) {
        await ScreenCapture.preventScreenCaptureAsync(
          'ios-secure-demo'
        );
        setMessage('Protection enabled');
      } else {
        await ScreenCapture.allowScreenCaptureAsync(
          'ios-secure-demo'
        );
        setMessage('Protection disabled');
      }

      setEnabled(value);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>
        iOS Secure Screen Demo
      </Text>

      <View style={styles.status}>
        <Text style={styles.statusText}>{message}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>
          Confidential Account Details
        </Text>

        <Text style={styles.detail}>Account Holder: Arjun Kumar</Text>
        <Text style={styles.detail}>Account: 4092 8831 0049 7721</Text>
        <Text style={styles.detail}>API Key: sk_live_99482_secret</Text>
        <Text style={styles.detail}>Balance: ₹85,000</Text>
      </View>

      <View style={styles.toggle}>
        <Text style={styles.detail}>Screen Protection</Text>
        <Switch
          value={enabled}
          onValueChange={toggleProtection}
        />
      </View>

      <Text style={styles.counter}>
        Screenshot events: {screenshotCount}
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    padding: 22,
  },
  title: {
    color: 'white',
    fontSize: 25,
    fontWeight: 'bold',
    marginBottom: 25,
  },
  status: {
    backgroundColor: '#14532D',
    padding: 16,
    borderRadius: 10,
    marginBottom: 20,
  },
  statusText: {
    color: 'white',
    fontWeight: 'bold',
  },
  card: {
    backgroundColor: '#1E293B',
    padding: 20,
    borderRadius: 12,
  },
  heading: {
    color: 'white',
    fontSize: 19,
    fontWeight: 'bold',
    marginBottom: 18,
  },
  detail: {
    color: 'white',
    fontSize: 15,
    marginVertical: 9,
  },
  toggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 22,
  },
  counter: {
    color: '#CBD5E1',
    textAlign: 'center',
    marginTop: 25,
  },
});
