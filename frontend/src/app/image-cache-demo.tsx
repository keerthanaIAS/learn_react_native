
import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
} from 'react-native';
import { Image } from 'expo-image';

const images = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400',
  'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=400',
];

export default function ImageCacheDemo() {
  const [reload, setReload] = useState(0);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Image Caching Demo</Text>

      <Text style={styles.info}>
        Cache Policy: Memory + Disk
      </Text>

      <Pressable
        style={styles.button}
        onPress={() => setReload(prev => prev + 1)}
      >
        <Text style={styles.buttonText}>Reload Images</Text>
      </Pressable>

      {images.map((uri, index) => (
        <View key={index} style={styles.card}>
          <Text style={styles.label}>
            Student Image {index + 1}
          </Text>

          <Image
            source={{ uri }}
            style={styles.image}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={500}
            placeholder={{ blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj' }}
          />
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    gap: 15,
  },
  title: {
    fontSize: 23,
    fontWeight: 'bold',
  },
  info: {
    color: 'green',
    fontSize: 14,
  },
  button: {
    backgroundColor: '#208AEF',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold',
  },
  card: {
    backgroundColor: 'white',
    padding: 12,
    borderRadius: 12,
    gap: 8,
  },
  label: {
    color: '#222',
    fontWeight: 'bold',
  },
  image: {
    width: '100%',
    height: 200,
    borderRadius: 10,
  },
});
