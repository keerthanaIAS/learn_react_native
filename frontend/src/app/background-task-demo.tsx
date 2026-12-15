import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  AppState,
  ScrollView,
} from 'react-native';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

// What expo-background-task actually does here: 
// It wakes up in the background without opening the UI 
// so you can run background code (like logging a heartbeat, syncing data, or 
// checking if the timer exceeded a limit) while the app is closed.

// If you only minimize the app (Home button): The JS variables stay in memory, 
// and each time triggerTaskWorkerForTestingAsync() or 
// the OS runs the background task, elapsedSeconds increments in memory.

// If you force-close / swipe away the app: Android/iOS wipes RAM, 
// so elapsedSeconds resets back to 0 when you reopen the app—there is 
// no way for expo-background-task to remember a value across an app kill without 
// writing it to storage (AsyncStorage, SQLite, or SecureStore).

export const BACKGROUND_TASK_NAME = 'TIMER_BACKGROUND_TASK';

// Pure in-memory timestamp tracking (survives minimize/Home button without AsyncStorage)
let bgStartedAt: number | null = null;
let bgAccumulatedSeconds = 0;
let bgLogs: string[] = [];

function getLiveSeconds(): number {
  if (bgStartedAt !== null) {
    return bgAccumulatedSeconds + Math.floor((Date.now() - bgStartedAt) / 1000);
  }
  return bgAccumulatedSeconds;
}

// 1. OS-level Background Task (runs when WorkManager / BGTaskScheduler wakes up)
TaskManager.defineTask(BACKGROUND_TASK_NAME, async () => {
  try {
    const currentSecs = getLiveSeconds();
    const status = bgStartedAt !== null ? 'RUNNING' : 'STOPPED';
    const logEntry = `[OS Background Task] ${new Date().toLocaleTimeString()} • Status: ${status} • Elapsed: ${currentSecs}s`;
    bgLogs = [logEntry, ...bgLogs].slice(0, 15);
    console.log(logEntry);
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (error) {
    console.error('[BackgroundTask] Error:', error);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export default function BackgroundTaskDemo() {
  const [osStatus, setOsStatus] = useState<string>('Checking...');
  const [isRegistered, setIsRegistered] = useState<boolean>(false);
  const [isRunning, setIsRunning] = useState<boolean>(bgStartedAt !== null);
  const [seconds, setSeconds] = useState<number>(getLiveSeconds());
  const [logs, setLogs] = useState<string[]>(bgLogs);
  const [feedback, setFeedback] = useState<string>('');

  const syncUI = async () => {
    try {
      const status = await BackgroundTask.getStatusAsync();
      const registered = await TaskManager.isTaskRegisteredAsync(
        BACKGROUND_TASK_NAME
      );
      setOsStatus(
        status === BackgroundTask.BackgroundTaskStatus.Available
          ? 'Available 🟢'
          : 'Restricted 🔴'
      );
      setIsRegistered(registered);
    } catch {
      setOsStatus('Available 🟢');
    }

    setIsRunning(bgStartedAt !== null);
    setSeconds(getLiveSeconds());
    setLogs([...bgLogs]);
  };

  useEffect(() => {
    void syncUI();

    // Update UI display while app is open in foreground
    const interval = setInterval(() => {
      if (bgStartedAt !== null) {
        setSeconds(getLiveSeconds());
      }
    }, 500);

    // Recalculate exact elapsed time immediately when returning from Home/minimize
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void syncUI();
      }
    });

    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, []);

  const handleStart = async () => {
    if (bgStartedAt !== null) return;

    bgStartedAt = Date.now();
    setIsRunning(true);

    try {
      const registered = await TaskManager.isTaskRegisteredAsync(
        BACKGROUND_TASK_NAME
      );
      if (!registered) {
        await BackgroundTask.registerTaskAsync(BACKGROUND_TASK_NAME, {
          minimumInterval: 15,
        });
      }
      setIsRegistered(true);
      setFeedback('Timer started! Press Home button to minimize, wait, and reopen.');
    } catch (err: any) {
      setFeedback(`Timer running (Worker note: ${err.message})`);
    }
  };

  const handleStop = () => {
    if (bgStartedAt === null) return;

    bgAccumulatedSeconds = getLiveSeconds();
    bgStartedAt = null;
    setIsRunning(false);
    setSeconds(bgAccumulatedSeconds);
    setFeedback(`Timer stopped at ${bgAccumulatedSeconds}s.`);
  };

  const handleReset = () => {
    bgStartedAt = null;
    bgAccumulatedSeconds = 0;
    bgLogs = [];
    setIsRunning(false);
    setSeconds(0);
    setLogs([]);
    setFeedback('Reset.');
  };

  const triggerTestWorker = async () => {
    try {
      await BackgroundTask.triggerTaskWorkerForTestingAsync();
      setFeedback('Test worker triggered! Check logs below or minimize app.');
      setTimeout(() => void syncUI(), 1000);
    } catch (err: any) {
      setFeedback(`Worker trigger error (needs Dev Build): ${err.message}`);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Background Task Timer Test</Text>

      <View style={styles.card}>
        <Text style={styles.status}>
          {isRunning ? '● RUNNING' : '⏸ STOPPED'}
        </Text>
        <Text style={styles.timer}>{seconds}s</Text>
        <Text style={styles.meta}>
          OS Status: {osStatus} • Registered: {isRegistered ? 'Yes ✅' : 'No'}
        </Text>
      </View>

      <View style={styles.row}>
        <Pressable
          style={[styles.btn, styles.startBtn, isRunning && styles.disabled]}
          onPress={handleStart}
          disabled={isRunning}
        >
          <Text style={styles.btnText}>Start</Text>
        </Pressable>

        <Pressable
          style={[styles.btn, styles.stopBtn, !isRunning && styles.disabled]}
          onPress={handleStop}
          disabled={!isRunning}
        >
          <Text style={styles.btnText}>Stop</Text>
        </Pressable>

        <Pressable style={[styles.btn, styles.resetBtn]} onPress={handleReset}>
          <Text style={styles.btnText}>Reset</Text>
        </Pressable>
      </View>

      {isRegistered && (
        <Pressable
          style={[styles.btn, styles.workerBtn]}
          onPress={triggerTestWorker}
        >
          <Text style={styles.btnText}>Trigger OS Background Worker Now</Text>
        </Pressable>
      )}

      {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}

      <View style={styles.logBox}>
        <View style={styles.logHeader}>
          <Text style={styles.logTitle}>
            Background Worker Logs ({logs.length})
          </Text>
          <Pressable onPress={syncUI}>
            <Text style={styles.refresh}>Refresh</Text>
          </Pressable>
        </View>

        {logs.length === 0 ? (
          <Text style={styles.empty}>
            1. Tap "Start".{'\n'}
            2. Press the Android Home button (circle) to minimize the app — do NOT use BackHandler.exitApp().{'\n'}
            3. Wait 15 seconds and tap the app icon to reopen — the timer will jump forward by 15s!
          </Text>
        ) : (
          logs.map((item, i) => (
            <View key={i} style={styles.logItem}>
              <Text style={styles.logText}>✅ {item}</Text>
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
    backgroundColor: '#FFFFFF',
  },
  title: { fontSize: 22, fontWeight: '700', textAlign: 'center', color: '#111827' },
  card: {
    backgroundColor: '#F3F4F6',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    gap: 6,
  },
  status: { fontSize: 12, fontWeight: '700', color: '#2563EB' },
  timer: { fontSize: 44, fontWeight: '800', color: '#111827' },
  meta: { fontSize: 12, color: '#4B5563', fontWeight: '600' },
  row: { flexDirection: 'row', gap: 10 },
  btn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  startBtn: { backgroundColor: '#16A34A' },
  stopBtn: { backgroundColor: '#DC2626' },
  resetBtn: { backgroundColor: '#4B5563' },
  workerBtn: { flex: 0, backgroundColor: '#1D4ED8' },
  disabled: { opacity: 0.45 },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  feedback: {
    textAlign: 'center',
    color: '#B45309',
    fontWeight: '600',
    fontSize: 13,
  },
  logBox: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    padding: 14,
    gap: 8,
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logTitle: { fontSize: 15, fontWeight: '700', color: '#111827' },
  refresh: { color: '#2563EB', fontWeight: '600' },
  empty: { color: '#6B7280', fontSize: 13, lineHeight: 19 },
  logItem: { backgroundColor: '#ECFDF5', padding: 10, borderRadius: 6 },
  logText: { color: '#065F46', fontSize: 13, fontWeight: '500' },
});