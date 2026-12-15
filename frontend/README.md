# POC 1: Student Management App

Technology:

- Frontend: React Native (Expo)
- Backend: Node.js + Express
- Concepts: Components, Props, useState, TextInput, Buttons, FlatList, Styling and Flexbox.

## 1. What we are going to build

Farhaan Shaikh - Mobile app and web developer

Features:

- Display student details.
- Add a new student.
- Update student information.
- Delete a student.
- Display student data dynamically.
- Connect React Native with a simple Node.js backend.

For now, the frontend will use local state for student operations. We'll connect the backend in a later step so you can understand each concept separately.

## 2. Project structure

Create a folder named `StudentManagementPOC`:

text

```text
StudentManagementPOC/
│
├── backend/
│   ├── server.js
│   └── package.json
│
└── frontend/
    ├── App.js
    ├── app.json
    ├── package.json
    └── assets/
```

## 3. Frontend – React Native

Create the Expo project:

bash

```bash
npx create-expo-app@latest frontend
cd frontend
npx expo start
```

Replace the contents of `App.js` with the following code.

### App.js

jsx

```jsx

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Button,
  FlatList,
  ScrollView,
  Image,
  StyleSheet
} from 'react-native';

// Child component using Props
function StudentCard({ student }) {
  return (
    <View style={styles.card}>
      <Text style={styles.name}>{student.name}</Text>
      <Text>Age: {student.age}</Text>
      <Text>Course: {student.course}</Text>
    </View>
  );
}

// Main functional component
export default function App() {

  // State management
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [course, setCourse] = useState('');

  const [students, setStudents] = useState([
    { id: '1', name: 'Arun', age: '21', course: 'React Native' },
    { id: '2', name: 'Kumar', age: '22', course: 'Node.js' },
    { id: '3', name: 'Priya', age: '20', course: 'JavaScript' }
  ]);

  // Button interaction and dynamic data
  const addStudent = () => {
    if (!name.trim() || !age.trim() || !course.trim()) {
      return;
    }

    const newStudent = {
      id: Date.now().toString(),
      name,
      age,
      course
    };

    setStudents([...students, newStudent]);

    setName('');
    setAge('');
    setCourse('');
  };

  return (
    <ScrollView style={styles.container}>

      <Text style={styles.heading}>
        Student Management App
      </Text>

      <Image
        source={{
          uri: 'https://reactnative.dev/img/tiny_logo.png'
        }}
        style={styles.image}
      />

      <Text style={styles.subheading}>
        Add Student Details
      </Text>

      <TextInput
        style={styles.input}
        placeholder="Enter student name"
        value={name}
        onChangeText={setName}
      />

      <TextInput
        style={styles.input}
        placeholder="Enter age"
        value={age}
        onChangeText={setAge}
        keyboardType="numeric"
      />

      <TextInput
        style={styles.input}
        placeholder="Enter course"
        value={course}
        onChangeText={setCourse}
      />

      <Button
        title="Add Student"
        onPress={addStudent}
      />

      <Text style={styles.subheading}>
        Student List ({students.length})
      </Text>

      <FlatList
        data={students}
        keyExtractor={(item) => item.id}
        scrollEnabled={false}
        renderItem={({ item }) => (
          <StudentCard student={item} />
        )}
      />

    </ScrollView>
  );
}

// React Native Styling and Flexbox
const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#f5f5f5'
  },
  heading: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginVertical: 20
  },
  subheading: {
    fontSize: 18,
    fontWeight: 'bold',
    marginVertical: 15
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 12,
    marginBottom: 12,
    borderRadius: 8,
    backgroundColor: 'white'
  },
  image: {
    width: 60,
    height: 60,
    alignSelf: 'center'
  },
  card: {
    backgroundColor: 'white',
    padding: 15,
    marginVertical: 6,
    borderRadius: 8
  },
  name: {
    fontSize: 18,
    fontWeight: 'bold'
  }
});
```

## 4. Backend – Node.js

We will prepare a simple Node.js server. It will not be connected to the frontend yet.

Inside the `backend` folder, run:

bash

```bash
npm init -y
npm install express
```

Create `server.js`:

javascript

```javascript

const express = require('express');

const app = express();

app.use(express.json());

app.get('/', (req, res) => {
  res.send('Student Management Backend Running');
});

app.get('/students', (req, res) => {
  res.json([
    {
      id: 1,
      name: 'Arun',
      age: 21,
      course: 'React Native'
    },
    {
      id: 2,
      name: 'Kumar',
      age: 22,
      course: 'Node.js'
    }
  ]);
});

const PORT = 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
```

Run the backend:

bash

```bash
node server.js
```

Open `http://localhost:3000` in your browser to check the server message.

## 5. Concepts covered in this POC

| What you learned | Where used |
| --- | --- |
| Functional Components | App, StudentCard |
| Props | StudentCard |
| useState | Student details and list |
| View | Layout |
| Text | Display information |
| Image | Logo |
| TextInput | Student form |
| Button | Add Student |
| ScrollView | Screen scrolling |
| FlatList | Student listing |
| Dynamic Data | Adding students |
| Flexbox | Layout styling |
| StyleSheet | CSS-like styling |
| Expo | Running application |

## 6. Expo configuration revision

You should also remember these files:

- `App.js` – Main application component.
- `index.js` – Application entry point.
- `app.json` – Expo application configuration, name, icon, splash screen, etc.
- `package.json` – Project dependencies, scripts and package information.
- `node_modules` – Installed project dependencies.

Useful commands:

bash

```bash
npx expo start
npx expo start -c
npm install
npm list
node server.js
```

----

### JPG To PNG converter:
keerthana@Keerthanas-MacBook-Air frontend % npx --yes sharp-cli -i ./assets/images/logo.jpg -o ./assets/images/logo.png resize 1024 1024

/Users/keerthana/Desktop/learn_react_native/frontend/assets/images/logo.png
keerthana@Keerthanas-MacBook-Air frontend % file ./assets/images/logo.png

./assets/images/logo.png: PNG image data, 1024 x 1024, 8-bit/colorRGB, non-interlaced
keerthana@Keerthanas-MacBook-Air frontend % 

-----

#### Get IP to run the back end code in mobile too:
ipconfig getifaddr en0


------

###### Sentry setup:
keerthana@Mac-634 frontend % npx @sentry/wizard@latest -i reactNative

┌   Sentry React Native Wizard 
│
◇   ────────────────────────────────────────────────────────────────────────────────────────────────╮
│                                 │
│  The Sentry React Native Wizard will help you set up Sentry for your application.                 │
│  Thank you for using Sentry :)                                 │
│                                 │
│  Version: 9.1.0                                 │
│                                 │
│  This wizard sends telemetry data and crash reports to Sentry. This helps us improve the Wizard.  │
│  You can turn this off at any time by running sentry-wizard --disable-telemetry.                  │
│                                 │
├───────────────────────────────────────────────────────────────────────────────────────────────────╯
│
▲  You have uncommitted or untracked files in your repo:
│  
│  - frontend/package-lock.json
│  - frontend/package.json
│  - frontend/src/app/_layout.tsx
│  - frontend/src/app/config/
│  
│  The wizard will create and update files.
│
◇  Do you want to continue anyway?
│  Yes
│
◇  The @sentry/react-native package is already installed. Do you
want to update it to the latest version?
│  Yes
│
◇  Updated @sentry/react-native with NPM.
│
◇  Are you using Sentry SaaS or self-hosted Sentry?
│  Sentry SaaS (sentry.io)
│
◇  Do you already have a Sentry account?
│  No
│
●  If the browser window didn't open automatically, please open the following link to sign into Sentry:
│  
│  https://sentry.io/account/settings/wizard/mzphpvwhpxhpaqx33rday9yptx6x1d3xqjkl1ppju136k5sevi9vf0aszv6ejx5y/?signup=1&project_platform=react-native
│
◇  Login timed out. No worries - it happens to the best of us.
│
└  Please restart the Wizard and log in to complete the setup.
keerthana@Mac-634 frontend % npx @sentry/wizard@latest -i reactNative --saas --org personal-lst --project react-native

┌   Sentry React Native Wizard 
│
◇   ────────────────────────────────────────────────────────────────────────────────────────────────╮
│                                 │
│  The Sentry React Native Wizard will help you set up Sentry for your application.                 │
│  Thank you for using Sentry :)                                 │
│                                 │
│  Version: 9.1.0                                 │
│                                 │
│  This wizard sends telemetry data and crash reports to Sentry. This helps us improve the Wizard.  │
│  You can turn this off at any time by running sentry-wizard --disable-telemetry.                  │
│                                 │
├───────────────────────────────────────────────────────────────────────────────────────────────────╯
│
▲  You have uncommitted or untracked files in your repo:
│  
│  - frontend/package-lock.json
│  - frontend/package.json
│  - frontend/src/app/_layout.tsx
│  - frontend/src/app/config/
│  
│  The wizard will create and update files.
│
◇  Do you want to continue anyway?
│  Yes
│
◇  The @sentry/react-native package is already installed. Do you
want to update it to the latest version?
│  Yes
│
◇  Updated @sentry/react-native with NPM.
│
●  If the browser window didn't open automatically, please open the following link to log into Sentry:
│  
│  https://sentry.io/account/settings/wizard/aafztwvjmsxwgqoudl23aahq01x59fx55sv3tqs6u564m9jz9i4n3sj6xozfav5n/?org_slug=personal-lst&project_slug=react-native&project_platform=react-native
│
◇  Login complete.
│
◇  Selected project personal-lst/react-native
│
◇  Do you want to enable Logs? Structured logs allow you to send,
view and query logs and parameters sent from your applications (See
https://docs.sentry.io/platforms/react-native/logs/)
│  Yes
│
●  Logs will be enabled with default settings. You can send logs using the Sentry.logger APIs.
│
◇  Do you want to enable Session Replay to help debug issues? (See
https://docs.sentry.io/platforms/react-native/session-replay/)
│  Yes
│
●  Session Replay will be enabled with default settings (replaysSessionSampleRate: 0.1, replaysOnErrorSampleRate: 1).
│
│  By default, all text content, images, and webviews will be masked for privacy. You can customize this in your code later.
│
◇  Do you want to enable the User Feedback Widget to collect
feedback from your users? (See
https://docs.sentry.io/platforms/react-native/user-feedback/)
│  Yes
│
●  The User Feedback Widget will be enabled with default settings.You can show the widget by calling Sentry.showFeedbackWidget() in your code.
│
▲  Could not find main App file. Place the following code snippet close to the Apps Root component.
│
◇  Add the following code to your App.js or _layout.tsx file: (This ensures the Sentry SDK is ready to capture errors.)

import * as Sentry from '@sentry/react-native';

Sentry.init({
  dsn: 'https://382f841f341f3c09b3ec0267aed3dcfc@o4512456913715200.ingest.us.sentry.io/4512456913911808',

  // Adds more context data to events (IP address, cookies, user, etc.)
  // For more information, visit: https://docs.sentry.io/platforms/react-native/data-management/data-collected/
  sendDefaultPii: true,

  // Enable Logs
  enableLogs: true,

  // Configure Session Replay
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1,
  integrations: [Sentry.mobileReplayIntegration(), Sentry.feedbackIntegration()],

  // uncomment the line below to enable Spotlight (https://spotlightjs.com)
  // spotlight: __DEV__,
});

│
◇  Did you apply the snippet above?
│  Yes, continue!
│
▲  Could not find main App file. Please wrap your App's Root component.
│
◇  Add the following code to your App.js or _layout.tsx file:

import * as Sentry from '@sentry/react-native';

export default Sentry.wrap(App);

│
◇  Did you apply the snippet above?
│  Yes, continue!
│
◆  Added Sentry Expo plugin to app.config.json.
│
◆  Added .env.local to .gitignore.
│
◆  Written .env.local.
│
◆  Created metro.config.js with Sentry configuration.
│
◆  Added auth token to android/sentry.properties for you to test uploading source maps and iOS debug files locally.
│
◆  Added default org and project to android/sentry.properties for you to test uploading source maps and iOS debug files locally.
│
◆  Added default url to android/sentry.properties for you to test uploading source maps and iOS debug files locally.
│
◆  Created android/sentry.properties.
│
▲  DO NOT commit auth token to your repository!
│
◆  Added Sentry RN Gradle Plugin to app/build.gradle.
│
◆  Android app/build.gradle saved.
│
◇  Optionally add a project-scoped MCP server configuration for the
Sentry MCP?
│  No
│
◇  To make sure everything is set up correctly, put the following code snippet into your application.
│  The snippet will create a button that, when tapped, sends a test event to Sentry.
│  
│  After that check your project issues:
│  
│  https://personal-lst.sentry.io/issues/?project=4512456913911808

<Button title='Try!' onPress={ () => { Sentry.captureException(newError('First error')) }}/>

│
◇  Have you successfully sent a test event?
│  Yes
│
└  Everything is set up!

   If you encounter any issues, let us know here: https://github.com/getsentry/sentry-react-native/issues

keerthana@Mac-634 frontend % 


https://expo.dev/login?client_id=eas-cli&redirect_uri=http://localhost:59232/auth/callback&response_type=code&code_challenge=x8k7kLkkBbQWMZ8lu5PpkdvPCgMnCjpy3cJPjepCYCw&code_challenge_method=S256&state=n4HD13tYVF48137WK7n04sq7Lws_KGJv7bml5sM5haQ


Application
eas-cli
Redirects to
localhost:59232


###### Symblic Link:
keerthana@Keerthanas-MacBook-Air frontend % mkdir symlink-demo
cd symlink-demo
keerthana@Keerthanas-MacBook-Air symlink-demo % mkdir original
echo "Hello from original file" > original/message.txt
keerthana@Keerthanas-MacBook-Air symlink-demo % ln -s original shared
keerthana@Keerthanas-MacBook-Air symlink-demo % ls -l
total 0
drwxr-xr-x@ 3 keerthana  staff  96 Nov 27 17:00 original
lrwxr-xr-x@ 1 keerthana  staff   8 Nov 27 17:00 shared -> original
keerthana@Keerthanas-MacBook-Air symlink-demo % cat shared/message.txt
Hello from original file
keerthana@Keerthanas-MacBook-Air symlink-demo % echo "Updated through symbolic link" >> shared/message.txt
keerthana@Keerthanas-MacBook-Air symlink-demo % cat original/message.txt
Hello from original file
Updated through symbolic link
keerthana@Keerthanas-MacBook-Air symlink-demo % rm shared
keerthana@Keerthanas-MacBook-Air symlink-demo % ls -l
readlink shared
total 0
drwxr-xr-x@ 3 keerthana  staff  96 Nov 27 17:00 original
keerthana@Keerthanas-MacBook-Air symlink-demo % 

What happened in your demo?
1. mkdir original – Created the actual folder.
2. message.txt – Created a file inside the original folder.
3. ln -s original shared – Created a symbolic link named shared pointing to original.
4. cat shared/message.txt – Read the original file through the link.
5. echo ... >> shared/message.txt – Modified the original file through the link.
6. cat original/message.txt – Confirmed that the original file was modified.


# To run the html code and to test the another participant in IOS:
keerthana@Mac-506 frontend % open -a "Google Chrome" ~/Desktop/webrtc-test.html

## Code:
<!DOCTYPE html>
<html>

<head>
  <meta charset="utf-8" />
  <title>WebRTC Chrome Peer</title>
  <script src="https://cdn.socket.io/4.7.5/socket.io.min.js"></script>
  <style>
    body {
      font-family: -apple-system, sans-serif;
      padding: 20px;
      max-width: 960px;
      margin: auto;
    }

    video {
      width: 320px;
      height: 220px;
      background: #111;
      border-radius: 8px;
      object-fit: cover;
    }

    button {
      padding: 10px 16px;
      margin: 4px;
      background: #2563eb;
      color: #fff;
      border: 0;
      border-radius: 6px;
      cursor: pointer;
      font-weight: bold;
    }

    button.share {
      background: #16a34a;
    }

    button.stop {
      background: #dc2626;
    }

    button.muted {
      background: #d97706;
    }

    .row {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 12px;
    }

    #stageContainer {
      display: none;
      margin-top: 16px;
      padding: 12px;
      background: #111;
      border: 3px solid #16a34a;
      border-radius: 12px;
    }

    #stageBadge {
      display: inline-block;
      background: #16a34a;
      color: #fff;
      font-weight: bold;
      font-size: 13px;
      padding: 4px 10px;
      border-radius: 6px;
      margin-bottom: 8px;
    }

    #stageVideo {
      width: 100%;
      height: 420px;
      object-fit: contain;
      background: #000;
      border-radius: 8px;
    }
  </style>
</head>

<body>
  <h2>Chrome WebRTC Test Peer</h2>
  <input id="room" value="student101" style="padding:8px; border-radius:6px; border:1px solid #ccc;" />
  <button onclick="startAndJoin()">1. Start Camera & Join Room</button>
  <button id="muteBtn" onclick="toggleMute()">Mute Mic</button>
  <button id="shareBtn" class="share" onclick="shareScreen()">2. Share Mac Screen</button>
  <button id="stopShareBtn" class="stop" onclick="stopScreenShare()" style="display:none;">Stop Screen Share</button>
  <p id="status">Idle</p>

  <!-- TOP PRESENTATION STAGE -->
  <div id="stageContainer">
    <div id="stageBadge">Presenting</div>
    <video id="stageVideo" autoplay playsinline></video>
  </div>

  <div class="row" id="videos">
    <div>
      <div><b>Chrome Local</b></div><video id="localVideo" autoplay muted playsinline></video>
    </div>
  </div>

  <script>
    const SERVER_URL = 'http://10.55.66.108:3000';
    const ICE_SERVERS = {
      iceServers: [
        { urls: 'stun:stun.relay.metered.ca:80' },
        { urls: 'turn:global.relay.metered.ca:80', username: '904cebf17d80e780bc600173', credential: '5PB3Vsh7KAUy2IEi' },
        { urls: 'turn:global.relay.metered.ca:443', username: '904cebf17d80e780bc600173', credential: '5PB3Vsh7KAUy2IEi' }
      ]
    };

    let socket, localStream, screenStream;
    let localScreenStream = null;
    let isMuted = false;
    let presentingUserId = null;

    const peers = new Map();
    const queues = new Map();
    const screenSenderMap = new Map();
    // Map<userId, Array<{ trackId: string, stream: MediaStream }>>
    const userStreams = new Map();

    function removeUserTrack(userId, trackId) {
      const updated = (userStreams.get(userId) || []).filter(item => item.trackId !== trackId);
      if (updated.length > 0) {
        userStreams.set(userId, updated);
      } else {
        userStreams.delete(userId);
      }
      renderStreams();
    }

    function renderStreams() {
      const stageContainer = document.getElementById('stageContainer');
      const stageBadge = document.getElementById('stageBadge');
      const stageVideo = document.getElementById('stageVideo');
      const videosRow = document.getElementById('videos');

      Array.from(videosRow.querySelectorAll('[data-remote="true"]')).forEach(el => el.remove());

      let stageEntry = null;
      let stageStream = null;
      let badgeText = '';

      if (localScreenStream) {
        stageStream = localScreenStream;
        badgeText = 'You are presenting';
      } else if (presentingUserId && userStreams.has(presentingUserId)) {
        const list = userStreams.get(presentingUserId);
        // Only treat the 2nd+ track as the screen share if 2 tracks exist; otherwise use the 1st
        stageEntry = list.length > 1 ? list[list.length - 1] : list[0];
        stageStream = stageEntry ? stageEntry.stream : null;
        badgeText = `${presentingUserId} is presenting`;
      }

      if (stageStream) {
        stageContainer.style.display = 'block';
        stageBadge.innerText = badgeText;
        if (stageVideo.srcObject !== stageStream) {
          stageVideo.srcObject = stageStream;
        }
      } else {
        stageContainer.style.display = 'none';
        stageVideo.srcObject = null;
      }

      for (const [userId, entries] of userStreams.entries()) {
        // Keep only the primary camera track (index 0) in the participant row
        const cameraEntry = entries[0];
        if (!cameraEntry) continue;
        if (stageEntry && cameraEntry.trackId === stageEntry.trackId) continue;

        const wrap = document.createElement('div');
        wrap.dataset.remote = 'true';
        wrap.innerHTML = `<div><b>${userId} (Camera)</b></div>`;

        const vid = document.createElement('video');
        vid.autoplay = true;
        vid.playsInline = true;
        vid.srcObject = cameraEntry.stream;
        wrap.appendChild(vid);
        videosRow.appendChild(wrap);
      }
    }

    function createPeer(userId, roomId) {
      if (peers.has(userId)) return peers.get(userId);
      const pc = new RTCPeerConnection(ICE_SERVERS);
      localStream.getTracks().forEach(t => pc.addTrack(t, localStream));

      pc.onicecandidate = e => {
        if (e.candidate) socket.emit('ice-candidate', { roomId, targetId: userId, candidate: e.candidate });
      };

      pc.ontrack = e => {
        const track = e.track;
        if (track.kind !== 'video') return;

        const existing = userStreams.get(userId) || [];
        if (!existing.some(item => item.trackId === track.id)) {
          const singleTrackStream = new MediaStream([track]);
          existing.push({ trackId: track.id, stream: singleTrackStream });
          userStreams.set(userId, existing);
        }

        // WebRTC removeTrack() fires onmute and stream.onremovetrack (NOT onended)
        track.onmute = () => removeUserTrack(userId, track.id);
        track.onended = () => removeUserTrack(userId, track.id);
        if (e.streams && e.streams[0]) {
          e.streams[0].onremovetrack = ev => {
            if (ev.track.id === track.id) removeUserTrack(userId, track.id);
          };
        }

        renderStreams();
      };

      peers.set(userId, pc);
      queues.set(userId, []);
      return pc;
    }

    async function startAndJoin() {
      const roomId = document.getElementById('room').value.trim();
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      document.getElementById('localVideo').srcObject = localStream;

      socket = io(SERVER_URL);
      socket.on('connect', () => {
        document.getElementById('status').innerText = 'Connected: ' + socket.id;
        socket.emit('join-room', roomId);
      });

      socket.on('screen-share-status', ({ userId, sharing }) => {
        if (sharing) {
          presentingUserId = userId;
        } else if (presentingUserId === userId) {
          presentingUserId = null;
          // Trim any leftover secondary screen track so only the primary camera remains
          const list = userStreams.get(userId) || [];
          if (list.length > 1) {
            userStreams.set(userId, [list[0]]);
          }
        }
        renderStreams();
      });

      socket.on('existing-users', async users => {
        for (const userId of users) {
          const pc = createPeer(userId, roomId);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('offer', { roomId, targetId: userId, offer: pc.localDescription });
        }
      });

      socket.on('offer', async ({ from, offer }) => {
        const pc = createPeer(from, roomId);
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        for (const c of (queues.get(from) || [])) await pc.addIceCandidate(new RTCIceCandidate(c));
        queues.set(from, []);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('answer', { roomId, targetId: from, answer: pc.localDescription });
      });

      socket.on('answer', async ({ from, answer }) => {
        const pc = peers.get(from);
        if (!pc) return;
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
        for (const c of (queues.get(from) || [])) await pc.addIceCandidate(new RTCIceCandidate(c));
        queues.set(from, []);
      });

      socket.on('ice-candidate', async ({ from, candidate }) => {
        const pc = peers.get(from);
        if (!pc || !pc.remoteDescription) {
          queues.set(from, [...(queues.get(from) || []), candidate]);
          return;
        }
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      });

      socket.on('user-left', userId => {
        const pc = peers.get(userId);
        if (pc) pc.close();
        peers.delete(userId);
        queues.delete(userId);
        userStreams.delete(userId);
        if (presentingUserId === userId) presentingUserId = null;
        renderStreams();
      });
    }

    function toggleMute() {
      if (!localStream) return;
      const audioTrack = localStream.getAudioTracks()[0];
      if (!audioTrack) return;

      isMuted = !isMuted;
      audioTrack.enabled = !isMuted;

      const btn = document.getElementById('muteBtn');
      btn.innerText = isMuted ? 'Unmute Mic' : 'Mute Mic';
      btn.classList.toggle('muted', isMuted);
    }

    async function renegotiate(userId, pc) {
      const roomId = document.getElementById('room').value.trim();
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('offer', { roomId, targetId: userId, offer: pc.localDescription });
    }

    async function shareScreen() {
      const roomId = document.getElementById('room').value.trim();
      screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      localScreenStream = screenStream;
      const screenTrack = screenStream.getVideoTracks()[0];

      screenSenderMap.clear();
      for (const [userId, pc] of peers.entries()) {
        const sender = pc.addTrack(screenTrack, screenStream);
        screenSenderMap.set(userId, sender);
        await renegotiate(userId, pc);
      }

      document.getElementById('shareBtn').style.display = 'none';
      document.getElementById('stopShareBtn').style.display = 'inline-block';
      socket?.emit('screen-share', { roomId, sharing: true });
      renderStreams();

      screenTrack.onended = () => stopScreenShare();
    }

    async function stopScreenShare() {
      if (!screenStream) return;
      const roomId = document.getElementById('room').value.trim();

      screenStream.getTracks().forEach(t => t.stop());
      screenStream = null;
      localScreenStream = null;

      for (const [userId, pc] of peers.entries()) {
        const sender = screenSenderMap.get(userId);
        if (sender) {
          pc.removeTrack(sender);
          await renegotiate(userId, pc);
        }
      }
      screenSenderMap.clear();

      document.getElementById('stopShareBtn').style.display = 'none';
      document.getElementById('shareBtn').style.display = 'inline-block';
      socket?.emit('screen-share', { roomId, sharing: false });
      renderStreams();
    }
  </script>
</body>

</html>

* Created webrtc-test.html as a lightweight second participant so you can test your iOS group call and screen sharing without needing a second physical phone.

It works by using Chrome's built-in camera/screen APIs (getUserMedia / getDisplayMedia) and Socket.IO to connect to your Node.js signaling server, establishing a direct peer-to-peer WebRTC tunnel with your iOS app to exchange live camera and screen streams simultaneously.

## IOS ScreenShot Command:
keerthana@Keerthanas-MacBook-Air frontend % xcrun simctl io booted screenshot ~/Desktop/simulator-shot.png

### Android Command:
keerthana@Mac-745 frontend % npx eas-cli build -p android --profile preview

* Local Apk get command:
keerthana@Mac-745 frontend % eas build --platform android --profile preview --local

* Expo Apk get command:
keerthana@Mac-745 frontend % eas build --platform android --profile preview

* Screenshot Command:
keerthana@Mac-745 frontend % adb -s emulator-5554 shell input keyevent 120
 - Before this give **keerthana@Mac-745 frontend % adb devices** to get the emulator what is running

#### Ngrok commands:
keerthana@Mac-745 frontend % curl -i "https://steersman-proven-vacancy.ngrok-free.dev/socket.io/?EIO=4&transport=polling"
keerthana@Mac-745 frontend % adb shell ping -c 2 steersman-proven-vacancy.ngrok-free.dev

* Server side run command:
keerthana@Mac-745 frontend % ngrok http 3000  

##### General Run command:
npx expo run:android
npx expo run:ios
npx expo run:ios --no-build-cache
npx expo run:android --no-build

* Redbuild Android:
cd android && ./gradlew clean && cd ..
npx expo run:android
