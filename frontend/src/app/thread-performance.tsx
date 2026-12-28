
import React, { useEffect, useRef, useState } from 'react';

import {
  View,
  Text,
  Button,
  StyleSheet,
  Animated,
} from 'react-native';

export default function ThreadPerformanceScreen() {
  const [status, setStatus] = useState('Ready');
  const [result, setResult] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  const rotation = useRef(new Animated.Value(0)).current;

  // Native-driven animation
  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      })
    );

    animation.start();

    return () => animation.stop();
  }, [rotation]);

  // Heavy synchronous JS processing
  const runBlockingTask = () => {
    setStatus('Blocking JS thread...');
    setResult(0);
    setElapsed(0);

    const start = Date.now();

    let sum = 0;

    // Intentionally heavy synchronous computation
    for (let i = 0; i < 50_000_000; i++) {
      sum += i % 10;
    }

    const end = Date.now();

    setResult(sum);
    setElapsed(end - start);
    setStatus('Blocking task completed');

    console.log('Blocking result:', sum);
    console.log('Blocking time:', end - start, 'ms');
  };

  // Optimized task: process in smaller batches
  const runOptimizedTask = () => {
    setStatus('Optimized processing...');
    setResult(0);
    setElapsed(0);

    const start = Date.now();

    let i = 0;
    let sum = 0;

    const total = 50_000_000;
    const batchSize = 100_000;

    const processBatch = () => {
      const limit = Math.min(i + batchSize, total);

      while (i < limit) {
        sum += i % 10;
        i++;
      }

      if (i < total) {
        setTimeout(processBatch, 0);
      } else {
        const end = Date.now();

        setResult(sum);
        setElapsed(end - start);
        setStatus('Optimized task completed');

        console.log('Optimized result:', sum);
        console.log('Optimized time:', end - start, 'ms');
      }
    };

    processBatch();
  };

  const spin = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.container}>
      <Text style={styles.title}>
        JS Thread vs UI Thread POC
      </Text>

      <Text style={styles.status}>
        Status: {status}
      </Text>

      <Text style={styles.info}>
        Result: {result}
      </Text>

      <Text style={styles.info}>
        Execution time: {elapsed} ms
      </Text>

      <View style={styles.animationContainer}>
        <Animated.View
          style={[
            styles.spinner,
            { transform: [{ rotate: spin }] },
          ]}
        />

        <Text style={styles.animationText}>
          Native-driven animation
        </Text>
      </View>

      <View style={styles.button}>
        <Button
          title="Run Blocking JS Task"
          onPress={runBlockingTask}
        />
      </View>

      <View style={styles.button}>
        <Button
          title="Run Optimized JS Task"
          onPress={runOptimizedTask}
        />
      </View>

      <Text style={styles.note}>
        Observe the animation, button responsiveness,
        status updates and CPU usage while processing.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#ffffff',
  },
  title: {
    fontSize: 23,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  status: {
    fontSize: 18,
    marginBottom: 12,
  },
  info: {
    fontSize: 16,
    marginBottom: 10,
  },
  animationContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 30,
  },
  spinner: {
    width: 60,
    height: 60,
    borderWidth: 6,
    borderColor: '#cccccc',
    borderTopColor: '#007AFF',
    borderRadius: 30,
  },
  animationText: {
    marginTop: 15,
    fontSize: 16,
  },
  button: {
    marginVertical: 10,
  },
  note: {
    marginTop: 20,
    fontSize: 14,
  },
});
