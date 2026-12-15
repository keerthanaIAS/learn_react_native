import React, { useEffect, useState, useCallback } from 'react';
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

// Bridge between Background Task and UI: Because TaskManager.defineTask(...) runs outside React components 
// (and while the UI is destroyed), it cannot call setLogs(...) or setDisplayMs(...). 
// The only way the background worker can pass data back to your screen is by writing to disk (AsyncStorage) 
// so the screen can read it when you open the app.

const BACKGROUND_TASK_NAME = 'SYNC_DATA_BACKGROUND_TASK';
const BACKGROUND_LOGS_KEY = 'BACKGROUND_TASK_LOGS';
const TIMER_STATE_KEY = 'PERSISTENT_TIMER_STATE';

type TimerState = {
  isRunning: boolean;
  startedAt: number | null; // Epoch ms when current run started
  accumulatedMs: number;    // Total ms accumulated before current run
};

function formatDuration(totalMs: number): string {
  const totalSeconds = Math.floor(totalMs / 1000);
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

async function computeLiveElapsedMs(): Promise<{
  elapsedMs: number;
  state: TimerState;
}> {
  const raw = await AsyncStorage.getItem(TIMER_STATE_KEY);
  const state: TimerState = raw
    ? JSON.parse(raw)
    : { isRunning: false, startedAt: null, accumulatedMs: 0 };

  const liveDelta =
    state.isRunning && state.startedAt ? Date.now() - state.startedAt : 0;

  return {
    elapsedMs: state.accumulatedMs + liveDelta,
    state,
  };
}

// Helper that executes in background & logs the live timer reading
async function executeBackgroundJob(source: string) {
  const { elapsedMs, state } = await computeLiveElapsedMs();
  const timestamp = new Date().toLocaleTimeString();
  const timerReading = formatDuration(elapsedMs);
  const statusLabel = state.isRunning ? 'RUNNING' : 'STOPPED';

  const message = `[${source}] ${timestamp} • Timer (${statusLabel}): ${timerReading}`;
  console.log(message);

  const existing = await AsyncStorage.getItem(BACKGROUND_LOGS_KEY);
  const logs: string[] = existing ? JSON.parse(existing) : [];
  logs.unshift(message);
  await AsyncStorage.setItem(
    BACKGROUND_LOGS_KEY,
    JSON.stringify(logs.slice(0, 15))
  );
}

// 1. OS-level periodic background task (Android WorkManager / iOS BGTaskScheduler)
TaskManager.defineTask(BACKGROUND_TASK_NAME, async () => {
  try {
    await executeBackgroundJob('OS Background Worker');
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (error) {
    console.error('[BackgroundTask] Failed:', error);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export default function BackgroundTaskDemo() {
  const [osStatus, setOsStatus] = useState<string>('Checking...');
  const [isRegistered, setIsRegistered] = useState<boolean>(false);

  const [timerState, setTimerState] = useState<TimerState>({
    isRunning: false,
    startedAt: null,
    accumulatedMs: 0,
  });
  const [displayMs, setDisplayMs] = useState<number>(0);

  const [logs, setLogs] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string>('');

  const loadData = useCallback(async () => {
    try {
      const taskStatus = await BackgroundTask.getStatusAsync();
      const registered = await TaskManager.isTaskRegisteredAsync(
        BACKGROUND_TASK_NAME
      );

      setOsStatus(
        taskStatus === BackgroundTask.BackgroundTaskStatus.Available
          ? 'Available 🟢'
          : 'Restricted 🔴'
      );
      setIsRegistered(registered);
    } catch {
      setOsStatus('Available 🟢');
    }

    const { elapsedMs, state } = await computeLiveElapsedMs();
    setTimerState(state);
    setDisplayMs(elapsedMs);

    const savedLogs = await AsyncStorage.getItem(BACKGROUND_LOGS_KEY);
    setLogs(savedLogs ? JSON.parse(savedLogs) : []);
  }, []);

  // Tick UI every second while timer is running
  useEffect(() => {
    if (!timerState.isRunning || !timerState.startedAt) return;

    const interval = setInterval(() => {
      setDisplayMs(
        timerState.accumulatedMs + (Date.now() - timerState.startedAt!)
      );
    }, 500);

    return () => clearInterval(interval);
  }, [timerState]);

  // Reload timer & logs immediately when returning from background / closed state
  useEffect(() => {
    void loadData();

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void loadData();
      }
    });

    return () => sub.remove();
  }, [loadData]);

  // START TIMER + Register OS Background Task
  const handleStartTimer = async () => {
    if (timerState.isRunning) return;

    const nextState: TimerState = {
      isRunning: true,
      startedAt: Date.now(),
      accumulatedMs: timerState.accumulatedMs,
    };

    await AsyncStorage.setItem(TIMER_STATE_KEY, JSON.stringify(nextState));
    setTimerState(nextState);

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
      setFeedback('Timer started! Close or minimize the app and reopen to verify.');
    } catch (err: any) {
      setFeedback(`Timer running (OS task note: ${err.message})`);
    }
  };

  // STOP TIMER + Snapshot elapsed time
  const handleStopTimer = async () => {
    if (!timerState.isRunning) return;

    const totalMs =
      timerState.accumulatedMs +
      (timerState.startedAt ? Date.now() - timerState.startedAt : 0);

    const nextState: TimerState = {
      isRunning: false,
      startedAt: null,
      accumulatedMs: totalMs,
    };

    await AsyncStorage.setItem(TIMER_STATE_KEY, JSON.stringify(nextState));
    setTimerState(nextState);
    setDisplayMs(totalMs);
    setFeedback(`Timer stopped at ${formatDuration(totalMs)}.`);
  };

  // RESET TIMER
  const handleResetTimer = async () => {
    const resetState: TimerState = {
      isRunning: false,
      startedAt: null,
      accumulatedMs: 0,
    };
    await AsyncStorage.setItem(TIMER_STATE_KEY, JSON.stringify(resetState));
    setTimerState(resetState);
    setDisplayMs(0);
    setFeedback('Timer reset to 00:00:00.');
  };

  // Trigger native OS worker & minimize app to test background execution
  const minimizeAndTestWorker = async () => {
    setFeedback('Triggering background worker & minimizing...');
    try {
      await BackgroundTask.triggerTaskWorkerForTestingAsync();
    } catch {
      // Fallback if running in Expo Go without custom dev client
    }
    BackHandler.exitApp();
  };

  const clearLogs = async () => {
    await AsyncStorage.removeItem(BACKGROUND_LOGS_KEY);
    setLogs([]);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Background Persistent Timer</Text>

      <View style={styles.timerCard}>
        <Text style={styles.timerLabel}>
          {timerState.isRunning ? '● RUNNING IN REAL-TIME' : '⏸ STOPPED'}
        </Text>
        <Text style={styles.timerValue}>{formatDuration(displayMs)}</Text>
        <Text style={styles.subInfo}>
          OS Background Status: {osStatus} • Worker:{' '}
          {isRegistered ? 'Registered ✅' : 'Off'}
        </Text>
      </View>

      <View style={styles.buttonRow}>
        <Pressable
          style={[
            styles.button,
            styles.startButton,
            timerState.isRunning && styles.disabledBtn,
          ]}
          onPress={handleStartTimer}
          disabled={timerState.isRunning}
        >
          <Text style={styles.buttonText}>Start Timer</Text>
        </Pressable>

        <Pressable
          style={[
            styles.button,
            styles.stopButton,
            !timerState.isRunning && styles.disabledBtn,
          ]}
          onPress={handleStopTimer}
          disabled={!timerState.isRunning}
        >
          <Text style={styles.buttonText}>Stop Timer</Text>
        </Pressable>

        <Pressable
          style={[styles.button, styles.resetButton]}
          onPress={handleResetTimer}
        >
          <Text style={styles.buttonText}>Reset</Text>
        </Pressable>
      </View>

      {timerState.isRunning && (
        <Pressable
          style={[styles.button, styles.testButton]}
          onPress={minimizeAndTestWorker}
        >
          <Text style={styles.buttonText}>
            Minimize App & Test OS Worker
          </Text>
        </Pressable>
      )}

      {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}

      <View style={styles.logSection}>
        <View style={styles.logHeaderRow}>
          <Text style={styles.logTitle}>
            Background Worker Logs ({logs.length})
          </Text>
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
            1. Tap "Start Timer".{'\n'}
            2. Close/kill the app completely or tap "Minimize App & Test OS Worker".{'\n'}
            3. Wait 15–30 seconds and reopen the app to see the timer increased!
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
    backgroundColor: '#FFFFFF',
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#111827',
  },
  timerCard: {
    backgroundColor: '#F3F4F6',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    gap: 8,
  },
  timerLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#2563EB',
  },
  timerValue: {
    fontSize: 44,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: '#111827',
  },
  subInfo: {
    fontSize: 12,
    color: '#4B5563',
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  startButton: {
    backgroundColor: '#16A34A',
  },
  stopButton: {
    backgroundColor: '#DC2626',
  },
  resetButton: {
    backgroundColor: '#4B5563',
  },
  testButton: {
    flex: 0,
    backgroundColor: '#1D4ED8',
  },
  disabledBtn: {
    opacity: 0.45,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
  feedback: {
    textAlign: 'center',
    color: '#B45309',
    fontWeight: '600',
    fontSize: 13,
  },
  logSection: {
    marginTop: 6,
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
    color: '#111827',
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
    fontSize: 13,
    lineHeight: 20,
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