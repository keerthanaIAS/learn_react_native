
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
} from 'react-native';
import { io } from 'socket.io-client';
import { sendSocketMessage } from '../services/socket-service';

const SOCKET_URL = 'http://10.55.66.138:3000';

export default function SocketDemo() {
  const [message, setMessage] = useState('');
  const [receivedMessage, setReceivedMessage] = useState(
    'Waiting for server...',
  );
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const socket = io(SOCKET_URL);

    socket.on('connect', () => setConnected(true));

    socket.on('server-message', (data: string) => {
      setReceivedMessage(data);
    });

    socket.on('disconnect', () => setConnected(false));

    return () => {
      socket.disconnect();
    };
  }, []);

  const handleSend = async () => {
    if (!message.trim()) {
      Alert.alert('Please enter a message');
      return;
    }

    try {
      setLoading(true);
      await sendSocketMessage(message.trim());
      setMessage('');
    } catch (error) {
      console.log('Send message error:', error);
      Alert.alert('Error', 'Could not send message');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Socket.IO Demo</Text>

      <Text>
        Connection: {connected ? 'Connected' : 'Disconnected'}
      </Text>

      <TextInput
        style={styles.input}
        placeholder="Enter a message"
        value={message}
        onChangeText={setMessage}
      />

      <Pressable
        style={styles.button}
        onPress={handleSend}
        disabled={loading || !connected}
      >
        <Text style={styles.buttonText}>
          {loading ? 'Sending...' : 'Send Message'}
        </Text>
      </Pressable>

      <Text style={styles.subtitle}>Received from server:</Text>
      <Text style={styles.received}>{receivedMessage}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  input: {
    borderWidth: 1,
    borderColor: '#999',
    padding: 12,
    marginTop: 20,
    borderRadius: 8,
  },
  button: {
    backgroundColor: '#208AEF',
    padding: 14,
    borderRadius: 8,
    marginTop: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  subtitle: {
    marginTop: 30,
    fontSize: 16,
  },
  received: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 10,
  },
});
