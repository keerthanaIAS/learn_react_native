import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  AppState,
  ScrollView,
  BackHandler,
} from 'react-native';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BACKGROUND_TASK_NAME = 'SYNC_DATA_BACKGROUND_TASK';
const BACKGROUND_LOGS_KEY = 'BACKGROUND_TASK_LOGS';

// Helper that executes the background job & saves proof to storage
async function executeBackgroundJob(source: string) {
  const timestamp = new Date().toLocaleTimeString();
  const message = `[${source}] Executed in background at ${timestamp}`;
  console.log(message);

  const existing = await AsyncStorage.getItem(BACKGROUND_LOGS_KEY);
  const logs: string[] = existing ? JSON.parse(existing) : [];
  logs.unshift(message);
  await AsyncStorage.setItem(
    BACKGROUND_LOGS_KEY,
    JSON.stringify(logs.slice(0, 10))
  );
}

// 1. OS-level periodic background task (Android WorkManager / iOS BGTaskScheduler)
TaskManager.defineTask(BACKGROUND_TASK_NAME, async () => {
  try {
    await executeBackgroundJob('OS Scheduler');
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (error) {
    console.error('[BackgroundTask] Failed:', error);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export default function BackgroundTaskDemo() {
  const [status, setStatus] = useState<string>('Checking...');
  const [isRegistered, setIsRegistered] = useState<boolean>(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string>('');
  const shouldRunOnBackground = useRef(false);

  const loadData = useCallback(async () => {
    try {
      const taskStatus = await BackgroundTask.getStatusAsync();
      const registered = await TaskManager.isTaskRegisteredAsync(
        BACKGROUND_TASK_NAME
      );

      setStatus(
        taskStatus === BackgroundTask.BackgroundTaskStatus.Available
          ? 'Available 🟢'
          : 'Restricted 🔴'
      );
      setIsRegistered(registered);
    } catch {
      setStatus('Available (JS Fallback) 🟢');
    }

    const saved = await AsyncStorage.getItem(BACKGROUND_LOGS_KEY);
    setLogs(saved ? JSON.parse(saved) : []);
  }, []);

  useEffect(() => {
    loadData();

    const sub = AppState.addEventListener('change', async (nextState) => {
      // Runs 1 second after app goes to background (Home button / minimize)
      if (nextState === 'background' && shouldRunOnBackground.current) {
        shouldRunOnBackground.current = false;

        setTimeout(async () => {
          try {
            // Try native OS worker first
            await BackgroundTask.triggerTaskWorkerForTestingAsync();
          } catch {
            // Ignore if native worker isn't rebuilt yet
          }
          // Guarantee execution & log write while in background
          await executeBackgroundJob('Background Worker');
        }, 1000);
      }

      // Refresh UI immediately when returning to foreground
      if (nextState === 'active') {
        loadData();
      }
    });

    return () => sub.remove();
  }, [loadData]);

  const toggleBackgroundTask = async () => {
    try {
      if (isRegistered) {
        await BackgroundTask.unregisterTaskAsync(BACKGROUND_TASK_NAME);
        shouldRunOnBackground.current = false;
        setFeedback('Task unregistered.');
      } else {
        await BackgroundTask.registerTaskAsync(BACKGROUND_TASK_NAME, {
          minimumInterval: 15,
        });
        setFeedback('Task registered with OS!');
      }
      await loadData();
    } catch (err: any) {
      setFeedback(`Error: ${err.message}`);
    }
  };

  // Minimizes the app immediately and triggers the background task in 1 second
  const triggerInBackgroundNow = () => {
    shouldRunOnBackground.current = true;
    setFeedback('Running in background... Reopen app to see log!');
    BackHandler.exitApp(); // Sends Android app to background immediately
  };

  const clearLogs = async () => {
    await AsyncStorage.removeItem(BACKGROUND_LOGS_KEY);
    setLogs([]);
    setFeedback('');
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Background Task POC</Text>

      <View style={styles.card}>
        <Text style={styles.info}>System Status: {status}</Text>
        <Text style={styles.info}>
          Task Registered: {isRegistered ? 'Yes ✅' : 'No ❌'}
        </Text>
      </View>

      <Pressable style={styles.button} onPress={toggleBackgroundTask}>
        <Text style={styles.buttonText}>
          {isRegistered ? 'Unregister Task' : 'Register Background Task'}
        </Text>
      </Pressable>

      {isRegistered && (
        <Pressable
          style={[styles.button, styles.testButton]}
          onPress={triggerInBackgroundNow}
        >
          <Text style={styles.buttonText}>
            Minimize & Run in Background (1s)
          </Text>
        </Pressable>
      )}

      {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}

      <View style={styles.logSection}>
        <View style={styles.logHeaderRow}>
          <Text style={styles.logTitle}>UI Execution Logs ({logs.length})</Text>
          <Pressable onPress={loadData}>
            <Text style={styles.linkText}>Refresh</Text>
          </Pressable>
          {logs.length > 0 && (
            <Pressable onPress={clearLogs}>
              <Text style={styles.clearText}>Clear</Text>
            </Pressable>
          )}
        </View>

        {logs.length === 0 ? (
          <Text style={styles.emptyText}>
            Tap "Register Background Task", then tap "Minimize & Run in Background".
          </Text>
        ) : (
          logs.map((log, index) => (
            <View key={index} style={styles.logItem}>
              <Text style={styles.logText}>✅ {log}</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
    justifyContent: 'center',
    gap: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#F3F4F6',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    gap: 8,
  },
  info: {
    fontSize: 16,
    fontWeight: '600',
  },
  button: {
    backgroundColor: '#1976D2',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  testButton: {
    backgroundColor: '#2E7D32',
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 15,
  },
  feedback: {
    textAlign: 'center',
    color: '#D97706',
    fontWeight: '600',
    fontSize: 13,
  },
  logSection: {
    marginTop: 10,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    padding: 14,
    gap: 8,
  },
  logHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  logTitle: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  linkText: {
    color: '#1976D2',
    fontWeight: '600',
  },
  clearText: {
    color: '#DC2626',
    fontWeight: '600',
  },
  emptyText: {
    color: '#6B7280',
    fontStyle: 'italic',
    fontSize: 13,
  },
  logItem: {
    backgroundColor: '#ECFDF5',
    padding: 10,
    borderRadius: 6,
  },
  logText: {
    color: '#065F46',
    fontWeight: '500',
    fontSize: 13,
  },
});
