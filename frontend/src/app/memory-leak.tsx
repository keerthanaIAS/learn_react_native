
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Button,
  StyleSheet,
  ScrollView,
} from 'react-native';

// Global store intentionally keeps callbacks alive
const globalListeners: Array<() => number> = [];

function LeakyComponent({ leakMode }: { leakMode: boolean }) {
  const [dataCount] = useState(20000);

  useEffect(() => {
    // Create a large dataset
    const largeData = Array.from({ length: dataCount }, (_, index) => ({
      id: index,
      name: `Student_${index}`,
      description: `Student information and memory leak testing data ${index}`,
      address: `Address_${index}_TamilNadu`,
    }));

    // Callback retains largeData in its closure
    const listener = () => largeData.length;

    // Store callback globally
    globalListeners.push(listener);

    console.log(
      'Listener added. Total retained listeners:',
      globalListeners.length
    );

    return () => {
      if (!leakMode) {
        // Correct cleanup
        const index = globalListeners.indexOf(listener);

        if (index !== -1) {
          globalListeners.splice(index, 1);
        }

        console.log('Listener removed. Proper cleanup completed.');
      } else {
        console.log('Intentional leak: listener not removed');
      }
    };
  }, [leakMode, dataCount]);

  return (
    <View style={styles.component}>
      <Text>Component mounted</Text>
      <Text>Created dataset: {dataCount} objects</Text>
    </View>
  );
}

export default function MemoryLeakScreen() {
  const [leakMode, setLeakMode] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [cycles, setCycles] = useState(0);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Memory Leak Detection POC</Text>

      <Text style={styles.info}>
        Mode: {leakMode ? 'Intentional Leak' : 'Fixed Cleanup'}
      </Text>

      <Text style={styles.info}>
        Retained listeners: {globalListeners.length}
      </Text>

      <Text style={styles.info}>
        Mount / Unmount cycles: {cycles}
      </Text>

      <View style={styles.button}>
        <Button
          title={leakMode ? 'Switch to Fixed Mode' : 'Switch to Leak Mode'}
          onPress={() => {
            setMounted(false);
            setLeakMode(!leakMode);
          }}
        />
      </View>

      <View style={styles.button}>
        <Button
          title={mounted ? 'Unmount Component' : 'Mount Component'}
          onPress={() => {
            setMounted(!mounted);

            if (mounted) {
              setCycles(prev => prev + 1);
            }
          }}
        />
      </View>

      <View style={styles.button}>
        <Button
          title="Run 10 Mount / Unmount Cycles"
          onPress={() => {
            setMounted(false);
            setCycles(prev => prev + 10);

            // Force repeated mount/unmount cycles
            let count = 0;

            const runCycle = () => {
              setMounted(true);

              setTimeout(() => {
                setMounted(false);
                count++;

                if (count < 10) {
                  setTimeout(runCycle, 100);
                }
              }, 100);
            };

            runCycle();
          }}
        />
      </View>

      {mounted && <LeakyComponent leakMode={leakMode} />}

      <Text style={styles.note}>
        Leak mode retains callbacks and their datasets.
        Fixed mode removes callbacks during cleanup.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    flexGrow: 1,
    backgroundColor: '#ffffff',
  },
  title: {
    fontSize: 23,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  info: {
    fontSize: 17,
    marginBottom: 12,
  },
  button: {
    marginVertical: 8,
  },
  component: {
    marginTop: 20,
    padding: 20,
    backgroundColor: '#eeeeee',
  },
  note: {
    marginTop: 20,
    fontSize: 15,
  },
});
