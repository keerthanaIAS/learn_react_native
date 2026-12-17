
import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Platform,
} from 'react-native';

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const STORAGE_KEY = 'security_poc_token';
const DEMO_TOKEN = 'DEMO_SECRET_TOKEN_987654321';

export default function StorageSecurityDemo() {
  const [status, setStatus] = useState('Ready to test');
  const [asyncExists, setAsyncExists] = useState(false);
  const [secureExists, setSecureExists] = useState(false);

  if (Platform.OS === 'web') {
    return (
      <View style={styles.container}>
        <Text>Run this security test on Android or iOS.</Text>
      </View>
    );
  }

  async function saveBoth() {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, DEMO_TOKEN);
      await SecureStore.setItemAsync(STORAGE_KEY, DEMO_TOKEN);

      setAsyncExists(true);
      setSecureExists(true);
      setStatus('Same token saved in both storage systems.');
    } catch (error) {
      setStatus('Save failed: ' + String(error));
    }
  }

  async function readBoth() {
    try {
      const asyncToken = await AsyncStorage.getItem(STORAGE_KEY);
      const secureToken = await SecureStore.getItemAsync(STORAGE_KEY);

      setAsyncExists(asyncToken !== null);
      setSecureExists(secureToken !== null);

      setStatus(
        `AsyncStorage retrieved: ${asyncToken === DEMO_TOKEN}\n` +
        `SecureStore retrieved: ${secureToken === DEMO_TOKEN}`
      );
    } catch (error) {
      setStatus('Read failed: ' + String(error));
    }
  }

  async function deleteBoth() {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
      await SecureStore.deleteItemAsync(STORAGE_KEY);

      setAsyncExists(false);
      setSecureExists(false);
      setStatus('Token deleted from both storage systems.');
    } catch (error) {
      setStatus('Delete failed: ' + String(error));
    }
  }

  async function inspectStatus() {
    const asyncToken = await AsyncStorage.getItem(STORAGE_KEY);
    const secureToken = await SecureStore.getItemAsync(STORAGE_KEY);

    setAsyncExists(asyncToken !== null);
    setSecureExists(secureToken !== null);

    setStatus('Storage checked successfully.');
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Storage Security POC</Text>

      <Text style={styles.subtitle}>
        Same dummy token stored in AsyncStorage and SecureStore
      </Text>

      <View style={styles.card}>
        <Text style={styles.heading}>AsyncStorage</Text>
        <Text style={styles.value}>
          {asyncExists ? 'Token exists' : 'No token detected'}
        </Text>
        <Text style={styles.description}>
          Persistent storage without encryption by default
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>SecureStore</Text>
        <Text style={styles.value}>
          {secureExists ? 'Token exists' : 'No token detected'}
        </Text>
        <Text style={styles.description}>
          Encrypted storage using Android Keystore
        </Text>
      </View>

      <Pressable style={styles.button} onPress={saveBoth}>
        <Text style={styles.buttonText}>Save Same Token to Both</Text>
      </Pressable>

      <Pressable style={styles.button} onPress={readBoth}>
        <Text style={styles.buttonText}>Retrieve and Verify Both</Text>
      </Pressable>

      <Pressable style={styles.button} onPress={inspectStatus}>
        <Text style={styles.buttonText}>Check Storage Status</Text>
      </Pressable>

      <Pressable style={styles.deleteButton} onPress={deleteBoth}>
        <Text style={styles.buttonText}>Delete Both Tokens</Text>
      </Pressable>

      <Text style={styles.status}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    padding: 20,
    justifyContent: 'center',
  },
  title: {
    fontSize: 25,
    fontWeight: 'bold',
    color: '#172554',
  },
  subtitle: {
    color: '#64748B',
    marginTop: 8,
    marginBottom: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 10,
    marginBottom: 12,
  },
  heading: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#172554',
  },
  value: {
    marginTop: 8,
    color: '#059669',
    fontWeight: 'bold',
  },
  description: {
    marginTop: 5,
    color: '#64748B',
  },
  button: {
    backgroundColor: '#2563EB',
    padding: 14,
    borderRadius: 8,
    marginTop: 10,
    alignItems: 'center',
  },
  deleteButton: {
    backgroundColor: '#DC2626',
    padding: 14,
    borderRadius: 8,
    marginTop: 10,
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  status: {
    marginTop: 20,
    color: '#334155',
  },
});

// Terminal Logs for reference:
// ---------------------------
// keerthana@Keerthanas-MacBook-Air frontend % adb shell pm list packages | grep frontend
// package:com.anonymous.frontend
// keerthana@Keerthanas-MacBook-Air frontend % adb shell run-as com.anonymous.frontend find . -type f
// ./cache/data/user/0/com.anonymous.frontend/no_backup/androidx.work.workdb.lck
// ./cache/updates.db.lck
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/.sentry-native/7158ce77-6d84-4896-ff40-847a8e4cb8b9.run.lock
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/.sentry-native/installation_id
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/.scope-cache/tags.json
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/.scope-cache/breadcrumbs.json
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/.scope-cache/contexts.json
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/.scope-cache/replay.json
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/.scope-cache/user.json
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/.ongoing_segment
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501715203.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501716204.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501717204.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501718205.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501719208.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501720209.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501721211.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501722215.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501723214.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501724217.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501725217.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501726217.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501728219.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501729218.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501730219.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501731221.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501732222.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501733224.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501734225.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501735227.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501736230.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501737231.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501738233.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501739234.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501740236.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501741236.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501742236.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501743237.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501714212.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/replay_a97a889874b54165b101b8cd668fa493/1797501727217.jpg
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/session.json
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/.options-cache/release.json
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/.options-cache/sdk-version.json
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/.options-cache/environment.json
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/.options-cache/tags.json
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/.options-cache/replay-error-sample-rate.json
// ./cache/sentry/6a08dc148beea28e613e66775587585ca494e08e/.options-cache/app-last-update-time.json
// ./cache/image_cache/v2.ols100.1/20.0/Yf54KPQw6fBQXBWQSSfncunJYnE.cnt
// ./cache/image_cache/v2.ols100.1/61.0/J4EMxLctGg-ZWXD02nTPj7K5iyo.cnt
// ./cache/image_cache/v2.ols100.1/59.0/PL70k19cRktafPHLqarTQ_aQ5TI.cnt
// ./cache/image_cache/v2.ols100.1/13.0/PBrNhpgFG-UwqvOb9Exl2Xo5ibc.cnt
// ./cache/image_cache/v2.ols100.1/60.0/URvG5t1gb4IXBnlZbZEaUmdsSf0.cnt
// ./cache/image_cache/v2.ols100.1/47.0/M0aeElvBKRXIoeYUaEspZzVTYnM.cnt
// ./cache/image_cache/v2.ols100.1/34.0/UrzUmNgsNzRSt9bp5hF5uvj_Yak.cnt
// ./cache/image_cache/v2.ols100.1/87.0/ap0Pzt2v-hyK0BDXCOh8K_Di-Dk.cnt
// ./cache/image_cache/v2.ols100.1/9.0/0FSz2e7aZpJYGSR8Di7QzLhKsbs.cnt
// ./cache/ExponentAsset-b4eb097d35f44ed943676fd56f6bdc51.ttf
// ./cache/http-cache/journal
// ./cache/http-cache/1acb4111f771abcc27f39275c4f69f27.1
// ./cache/http-cache/4efaebd04f8d5f0e5ada9635a06db16b.1
// ./cache/http-cache/4efaebd04f8d5f0e5ada9635a06db16b.0
// ./cache/http-cache/ae2b2771ddef30515e3093a57fbc0f48.1
// ./cache/http-cache/922066eff5008281203c5f5eed7d6617.1
// ./cache/http-cache/0d89f8775479b6a144ac552d753c44d4.1
// ./cache/http-cache/ae2b2771ddef30515e3093a57fbc0f48.0
// ./cache/http-cache/1acb4111f771abcc27f39275c4f69f27.0
// ./cache/http-cache/0d89f8775479b6a144ac552d753c44d4.0
// ./cache/http-cache/922066eff5008281203c5f5eed7d6617.0
// ./cache/webrtc_video_1796640433396.mp4
// ./cache/full_screen_1796646311112.mp4
// ./cache/full_screen_1796646323381.mp4
// ./cache/full_screen_1796647789023.mp4
// ./shared_prefs/com.google.firebase.messaging.xml
// ./shared_prefs/dev.expo.EASSharedPreferences.xml
// ./shared_prefs/expo.modules.devmenu.sharedpreferences.xml
// ./shared_prefs/com.anonymous.frontend_preferences.xml
// ./shared_prefs/expo.modules.kotlin.PersistentDataManager.xml
// ./shared_prefs/expo.modules.devlauncher.recentyopenedapps.xml
// ./shared_prefs/WebViewChromiumPrefs.xml
// ./shared_prefs/com.google.android.gms.appid.xml
// ./shared_prefs/TaskManagerModule.xml
// ./shared_prefs/expo.modules.devlauncher.errorregistry.xml
// ./shared_prefs/SecureStore.xml
// ./no_backup/com.google.android.gms.appid-no-backup
// ./no_backup/androidx.work.workdb
// ./no_backup/androidx.work.workdb-wal
// ./no_backup/androidx.work.workdb-shm
// ./no_backup/expo-dev-launcher-installation-id.txt
// ./files/generatefid.lock
// ./files/datastore/FirebaseHeartBeatW0RFRkFVTFRd+MTo1ODE5NDAxNTI5MTM6YW5kcm9pZDpjZDBmNjBkZDFiYzljMDE0OGQ0Njcw.preferences_pb
// ./files/PersistedInstallation.W0RFRkFVTFRd+MTo1ODE5NDAxNTI5MTM6YW5kcm9pZDpjZDBmNjBkZDFiYzljMDE0OGQ0Njcw.json
// ./files/dev.expo.modules.core.logging.dev.expo.updates
// ./files/okhttp/journal
// ./files/okhttp/570fabe7e597d59263f2e3427a520962.1
// ./files/okhttp/187ec824e12510ad66c3e51598fe866c.1
// ./files/okhttp/570fabe7e597d59263f2e3427a520962.0
// ./files/okhttp/92e2cd365b7851ade8cc08ed91a1221e.1
// ./files/okhttp/187ec824e12510ad66c3e51598fe866c.0
// ./files/okhttp/457372368cbaf7fce1427ce46fc4b199.1
// ./files/okhttp/92e2cd365b7851ade8cc08ed91a1221e.0
// ./files/okhttp/1cc342e4cc6c9c4f713aff96a46b6c9f.1
// ./files/okhttp/457372368cbaf7fce1427ce46fc4b199.0
// ./files/okhttp/1cc342e4cc6c9c4f713aff96a46b6c9f.0
// ./files/profileInstalled
// ./files/INSTALLATION
// ./files/DevLauncherApp-BridgelessReactNativeDevBundle.js
// ./files/BridgelessReactNativeDevBundle.js
// ./databases/updates.db
// ./databases/updates.db-wal
// ./databases/updates.db-shm
// ./databases/RKStorage
// ./databases/RKStorage-journal
// ./app_webview/Default/Cookies
// ./app_webview/Default/Cookies-journal
// keerthana@Keerthanas-MacBook-Air frontend % adb shell run-as com.anonymous.frontend cat shared_prefs/SecureStore.xml
// <?xml version='1.0' encoding='utf-8' standalone='yes' ?>
// <map>
//     <string name="key_v1-security_poc_token">{&quot;ct&quot;:&quot;JrM\/aRyuZFyJ\/BDNDwudmnPMjCDdCM8hRMBXZGK14qkWeWcN6ZBt\/auHfg==&quot;,&quot;iv&quot;:&quot;x8x7UUASCUWNKE5H&quot;,&quot;tlen&quot;:128,&quot;scheme&quot;:&quot;aes&quot;,&quot;usesKeystoreSuffix&quot;:true,&quot;keystoreAlias&quot;:&quot;key_v1&quot;,&quot;requireAuthentication&quot;:false}</string>
//     <string name="key_v1-demo_access_token">{&quot;ct&quot;:&quot;QDCWpeJzZ7AOK2iZ9Gt5t+mWLBu9iM2O0JvIql\/uIJE=&quot;,&quot;iv&quot;:&quot;H8MGyz0z0r8eI0Gn&quot;,&quot;tlen&quot;:128,&quot;scheme&quot;:&quot;aes&quot;,&quot;usesKeystoreSuffix&quot;:true,&quot;keystoreAlias&quot;:&quot;key_v1&quot;,&quot;requireAuthentication&quot;:false}</string>
// </map>

//  Meaning:
{/* <string name="key_v1-security_poc_token">
  {
    "ct": "JrM/aRyuZFyJ/BDNDwudmnPMjCDdCM8hRMBXZGK14qkWeWcN6ZBt/auHfg==",
    "iv": "x8x7UUASCUWNKE5H",
    "tlen": 128,
    "scheme": "aes",
    "usesKeystoreSuffix": true,
    "keystoreAlias": "key_v1",
    "requireAuthentication": false
  }
</string>
| Field                   | Meaning                                                               |
| ----------------------- | --------------------------------------------------------------------- |
| `ct`                    | Ciphertext: the encrypted token value                                 |
| `iv`                    | Initialization Vector used by encryption                              |
| `tlen`                  | Authentication tag length                                             |
| `scheme`                | AES encryption scheme                                                 |
| `usesKeystoreSuffix`    | Uses the Android Keystore-backed key mechanism                        |
| `keystoreAlias`         | Alias identifying the encryption key                                  |
| `requireAuthentication` | Does not require user authentication each time the token is retrieved | 
What you've proved:
--------------------
- AsyncStorage database exposes your token in plaintext.
- SecureStore preferences contain encrypted ciphertext instead.
- Both values are saved within your Android app's private storage.
- SecureStore uses an Android Keystore-backed key to protect the encryption.
*/}


// keerthana@Keerthanas-MacBook-Air frontend % adb shell run-as com.anonymous.frontend ls databases
// RKStorage
// RKStorage-journal
// updates.db
// updates.db-shm
// updates.db-wal
// keerthana@Keerthanas-MacBook-Air frontend % adb exec-out run-as com.anonymous.frontend cat databases/RKStorage > ~/Desktop/RKStorage
// keerthana@Keerthanas-MacBook-Air frontend % sqlite3 ~/Desktop/RKStorage
// SQLite version 3.54.0 2026-04-09 12:25:13
// Enter ".help" for usage hints.
// SQLite-3.54 RKStorage-> .tables
// android_metadata     catalystLocalStorage
// SQLite-3.54 RKStorage-> SELECT key, value FROM catalystLocalStorage WHERE key='security_poc_token';
// ╭────────────────────┬─────────────────────────────╮
// │        key         │            value            │
// ╞════════════════════╪═════════════════════════════╡
// │ security_poc_token │ DEMO_SECRET_TOKEN_987654321 │
// ╰────────────────────┴─────────────────────────────╯
// SQLite-3.54 RKStorage-> 

// =================
// What this proves
// =================
// - AsyncStorage: app-private database, token readable in stored database contents.
// - SecureStore: app-private preferences file, token encrypted in stored contents.
// - Both: your app can retrieve the original value through their APIs.
// - Android Keystore: cryptographic key material is protected by the Android OS rather than stored alongside the encrypted value as plaintext.

