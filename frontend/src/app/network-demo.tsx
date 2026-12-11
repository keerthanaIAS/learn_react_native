import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  AppState,
} from 'react-native';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';

export default function NetworkDemo() {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [connectionType, setConnectionType] = useState('');

  const updateNetworkState = useCallback((state: NetInfoState) => {
    setIsConnected(state.isConnected);
    setConnectionType(state.type);
  }, []);

  const checkConnection = useCallback(async () => {
    const state = await NetInfo.fetch();
    if (state.isConnected) {
      updateNetworkState(state);
      return;
    }

    // Fallback ping: bypasses iOS Simulator NWPathMonitor stuck cache
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      const res = await fetch('https://google.com', {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok || res.status === 204) {
        setIsConnected(true);
        setConnectionType(state.type === 'none' ? 'wifi' : state.type);
        return;
      }
    } catch {
      // Still genuinely offline
    }

    updateNetworkState(state);
  }, [updateNetworkState]);

  useEffect(() => {
    checkConnection();
    const unsubscribe = NetInfo.addEventListener(updateNetworkState);
    const appStateSub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') checkConnection();
    });

    return () => {
      unsubscribe();
      appStateSub.remove();
    };
  }, [checkConnection, updateNetworkState]);

  // Auto-check every 2 seconds while offline (no manual reload needed)
  useEffect(() => {
    if (isConnected === false) {
      const interval = setInterval(checkConnection, 2000);
      return () => clearInterval(interval);
    }
  }, [isConnected, checkConnection]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Network Connectivity</Text>

      <Text style={styles.status}>
        {isConnected === null
          ? 'Checking connection...'
          : isConnected
          ? 'You are Online 🟢'
          : 'You are Offline 🔴'}
      </Text>

      <Text style={styles.info}>
        Connection Type: {connectionType}
      </Text>

      {isConnected === false && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>
            No internet connection. Please check your network.
          </Text>
          {/* <Pressable style={styles.button} onPress={checkConnection}>
            <Text style={styles.buttonText}>Retry Check</Text>
          </Pressable> */}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  status: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  info: {
    fontSize: 16,
  },
  banner: {
    backgroundColor: '#D32F2F',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    gap: 10,
  },
  bannerText: {
    color: 'white',
    textAlign: 'center',
  },
  button: {
    backgroundColor: 'white',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  buttonText: {
    color: '#D32F2F',
    fontWeight: 'bold',
  },
});
