
import React, { useEffect, useRef, useState } from 'react';
import {
    View,
    Text,
    TextInput,
    Pressable,
    StyleSheet,
    ScrollView,
    PermissionsAndroid,
    Platform,
} from 'react-native';
import {
    RTCView,
    mediaDevices,
    RTCPeerConnection,
    RTCIceCandidate,
    RTCSessionDescription,
} from 'react-native-webrtc';

import { io, Socket } from 'socket.io-client';

import WebrtcCallRecorder from 'react-native-webrtc-call-recorder';

import * as FileSystem from 'expo-file-system/legacy';

// import RecordScreen, {
//     RecordingResult,
// } from 'react-native-record-screen-extended';

const SERVER_URL = 'https://steersman-proven-vacancy.ngrok-free.dev';

const ICE_SERVERS = {
    iceServers: [
        {
            urls: "stun:stun.relay.metered.ca:80",
        },
        {
            urls: "turn:global.relay.metered.ca:80",
            username: "904cebf17d80e780bc600173",
            credential: "5PB3Vsh7KAUy2IEi",
        },
        {
            urls: "turn:global.relay.metered.ca:80?transport=tcp",
            username: "904cebf17d80e780bc600173",
            credential: "5PB3Vsh7KAUy2IEi",
        },
        {
            urls: "turn:global.relay.metered.ca:443",
            username: "904cebf17d80e780bc600173",
            credential: "5PB3Vsh7KAUy2IEi",
        },
        {
            urls: "turns:global.relay.metered.ca:443?transport=tcp",
            username: "904cebf17d80e780bc600173",
            credential: "5PB3Vsh7KAUy2IEi",
        },
    ],
};

export default function WebRTCDemo() {
    const [roomId, setRoomId] = useState('student101');
    const [localStream, setLocalStream] = useState<any>(null);
    const [remoteStreams, setRemoteStreams] = useState<any[]>([]);
    const [status, setStatus] = useState('Not connected');
    const [isMuted, setIsMuted] = useState(false);
    const [debugLogs, setDebugLogs] = useState<string[]>([]);

    const socketRef = useRef<Socket | null>(null);
    const localStreamRef = useRef<any>(null);

    const [isCameraOff, setIsCameraOff] = useState(false);
    const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

    const [chatInput, setChatInput] = useState('');
    const [chatMessages, setChatMessages] = useState<any[]>([]);
    const [raisedHands, setRaisedHands] = useState<string[]>([]);

    const [isRecording, setIsRecording] = useState(false);
    const [recordingPath, setRecordingPath] = useState<any>('');
    const [recordingDuration, setRecordingDuration] = useState(0);
    const recordingTimerRef = useRef<any>(null);

    const [isVideoRecording, setIsVideoRecording] = useState(false);

    const [videoRecordingPath, setVideoRecordingPath] = useState('');

    // One peer connection and candidate queue per remote user
    const peerConnections = useRef<Map<string, any>>(new Map());
    const candidateQueues = useRef<Map<string, any[]>>(new Map());

    const addLog = (message: string) => {
        const log = `${new Date().toLocaleTimeString()} - ${message}`;
        console.log(log);
        setDebugLogs(prev => [...prev.slice(-49), log]);
    };

    const requestAVPermissions = async () => {
        if (Platform.OS !== 'android') return true;

        try {
            // Check camera permission
            let cameraGranted = await PermissionsAndroid.check(
                PermissionsAndroid.PERMISSIONS.CAMERA
            );

            if (!cameraGranted) {
                const cameraResult = await PermissionsAndroid.request(
                    PermissionsAndroid.PERMISSIONS.CAMERA,
                    {
                        title: 'Camera Permission',
                        message: 'Camera access is required for WebRTC video calls.',
                        buttonPositive: 'Allow',
                        buttonNegative: 'Deny',
                    }
                );

                cameraGranted =
                    cameraResult === PermissionsAndroid.RESULTS.GRANTED;

                addLog(`Camera permission result: ${cameraResult}`);
            }

            // Check microphone permission
            let microphoneGranted = await PermissionsAndroid.check(
                PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
            );

            if (!microphoneGranted) {
                addLog('Requesting microphone permission...');

                const microphoneResult = await PermissionsAndroid.request(
                    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
                    {
                        title: 'Microphone Permission',
                        message: 'Microphone access is required for WebRTC audio calls.',
                        buttonPositive: 'Allow',
                        buttonNegative: 'Deny',
                    }
                );

                microphoneGranted =
                    microphoneResult === PermissionsAndroid.RESULTS.GRANTED;

                addLog(`Microphone permission result: ${microphoneResult}`);
            }

            addLog(`Final camera permission: ${cameraGranted}`);
            addLog(`Final microphone permission: ${microphoneGranted}`);

            return cameraGranted && microphoneGranted;

        } catch (error) {
            addLog(`Permission error: ${String(error)}`);
            return false;
        }
    };



    // 1. Start camera and microphone
    const startCamera = async () => {
        try {
            const granted = await requestAVPermissions();

            if (!granted) {
                setStatus('Camera and microphone permissions are required');
                return;
            }

            const stream = await mediaDevices.getUserMedia({
                audio: true,
                video: { facingMode: 'user' },
            });

            addLog(`Audio tracks: ${stream.getAudioTracks().length}`);
            addLog(`Video tracks: ${stream.getVideoTracks().length}`);

            localStreamRef.current = stream;
            setLocalStream(stream);
            setStatus('Camera and microphone ready');
        } catch (error) {
            addLog(`Camera error: ${String(error)}`);
        }
    };

    // Remove one participant's connection and stream
    const removePeer = (userId: string) => {
        const peer = peerConnections.current.get(userId);

        if (peer) {
            peer.onicecandidate = null;
            peer.ontrack = null;
            peer.close();
        }

        peerConnections.current.delete(userId);
        candidateQueues.current.delete(userId);

        setRemoteStreams(prev =>
            prev.filter(item => item.userId !== userId)
        );

        addLog(`Removed participant: ${userId}`);
    };

    // Create a separate connection for each participant
    const createPeerConnection = (userId: string) => {
        const existing = peerConnections.current.get(userId);

        if (existing) return existing;

        const peer = new RTCPeerConnection(ICE_SERVERS);

        peer.oniceconnectionstatechange = () => {
            addLog(`${userId} ICE: ${peer.iceConnectionState}`);
        };

        peer.onconnectionstatechange = () => {
            addLog(`${userId} connection: ${peer.connectionState}`);

            if (
                peer.connectionState === 'failed' ||
                peer.connectionState === 'closed'
            ) {
                removePeer(userId);
            }
        };

        peer.onicecandidate = (event: any) => {
            if (event.candidate) {
                socketRef.current?.emit('ice-candidate', {
                    roomId,
                    targetId: userId,
                    candidate: event.candidate.toJSON(),
                });
            }
        };

        peer.ontrack = (event: any) => {
            const stream = event.streams?.[0];

            if (!stream) return;

            setRemoteStreams(prev => {
                const exists = prev.some(item => item.userId === userId);

                if (exists) {
                    return prev.map(item =>
                        item.userId === userId
                            ? { userId, stream }
                            : item
                    );
                }

                return [...prev, { userId, stream }];
            });

            addLog(`Remote stream received from ${userId}`);
        };

        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((track: any) => {
                peer.addTrack(track, localStreamRef.current);
            });
        }

        peerConnections.current.set(userId, peer);
        if (!candidateQueues.current.has(userId)) {
            candidateQueues.current.set(userId, []);
        }

        return peer;
    };

    // Add ICE candidates received before remote description
    const processQueuedCandidates = async (userId: string, peer: any) => {
        const queue = candidateQueues.current.get(userId) || [];

        for (const candidate of queue) {
            await peer.addIceCandidate(new RTCIceCandidate(candidate));
        }

        candidateQueues.current.set(userId, []);
    };

    // Create offer to one existing participant
    const createOffer = async (userId: string) => {
        try {
            const peer = createPeerConnection(userId);

            const offer = await peer.createOffer();
            await peer.setLocalDescription(offer);

            socketRef.current?.emit('offer', {
                roomId,
                targetId: userId,
                offer: peer.localDescription,
            });

            addLog(`Offer sent to ${userId}`);
        } catch (error) {
            addLog(`Offer error for ${userId}: ${String(error)}`);
        }
    };

    // Connect to signaling server and join room
    const joinRoom = () => {
        if (!localStreamRef.current) {
            setStatus('Start camera first');
            return;
        }

        if (!roomId.trim()) {
            setStatus('Enter a room ID');
            return;
        }

        if (socketRef.current) return;

        const socket = io(SERVER_URL, {
            transports: ['websocket'],
        });

        socketRef.current = socket;

        socket.on('connect', () => {
            addLog(`Socket connected: ${socket.id}`);
            socket.emit('join-room', roomId);
            setStatus(`Joining room: ${roomId}`);
        });

        // Receive group chat messages
        socket.on('chat-message', (data: any) => {
            setChatMessages(prev => [
                ...prev.slice(-99),
                data,
            ]);

            addLog(`New chat message from ${data.userId}`);
        });

        // Receive participants' hand status
        socket.on('hand-status', ({ userId, raised }: any) => {
            setRaisedHands(prev => {
                if (raised) {
                    return prev.includes(userId)
                        ? prev
                        : [...prev, userId];
                }

                return prev.filter(id => id !== userId);
            });

            addLog(
                raised
                    ? `${userId} raised their hand`
                    : `${userId} lowered their hand`
            );
        });

        // New participant receives the existing participant IDs
        socket.on('existing-users', async (users: string[]) => {
            addLog(`Existing participants: ${users.length}`);

            for (const userId of users) {
                await createOffer(userId);
            }
        });

        // Existing participants learn that someone joined
        socket.on('user-joined', (userId: string) => {
            addLog(`New participant joined: ${userId}`);
            // The new participant creates offers to existing users.
        });

        // Receive an offer from a specific participant
        socket.on('offer', async ({ from, offer }: any) => {
            try {
                addLog(`Offer received from ${from}`);

                const peer = createPeerConnection(from);

                await peer.setRemoteDescription(
                    new RTCSessionDescription(offer)
                );

                await processQueuedCandidates(from, peer);

                const answer = await peer.createAnswer();
                await peer.setLocalDescription(answer);

                socket.emit('answer', {
                    roomId,
                    targetId: from,
                    answer: peer.localDescription,
                });

                addLog(`Answer sent to ${from}`);
            } catch (error) {
                addLog(`Answer error: ${String(error)}`);
            }
        });

        // Receive an answer for the offer we sent
        socket.on('answer', async ({ from, answer }: any) => {
            try {
                const peer = peerConnections.current.get(from);

                if (!peer) {
                    addLog(`No peer connection found for ${from}`);
                    return;
                }

                await peer.setRemoteDescription(
                    new RTCSessionDescription(answer)
                );

                await processQueuedCandidates(from, peer);

                addLog(`Answer received from ${from}`);
            } catch (error) {
                addLog(`Answer processing error: ${String(error)}`);
            }
        });

        // Receive ICE candidate from a specific participant
        socket.on('ice-candidate', async ({ from, candidate }: any) => {
            try {
                const peer = peerConnections.current.get(from);

                if (!peer || !peer.remoteDescription) {
                    const queue = candidateQueues.current.get(from) || [];
                    queue.push(candidate);
                    candidateQueues.current.set(from, queue);
                    return;
                }

                await peer.addIceCandidate(
                    new RTCIceCandidate(candidate)
                );
            } catch (error) {
                addLog(`ICE error from ${from}: ${String(error)}`);
            }
        });

        socket.on('user-left', (userId: string) => {
            removePeer(userId);
            addLog(`Participant left: ${userId}`);
        });

        socket.on('connect_error', (error) => {
            addLog(`Socket error: ${error.message}`);
            setStatus('Signaling connection failed');
        });
    };

    const toggleMute = () => {
        const track = localStreamRef.current?.getAudioTracks()[0];

        if (track) {
            track.enabled = !track.enabled;
            setIsMuted(!track.enabled);
        }
    };

    const toggleCamera = () => {
        const track = localStreamRef.current?.getVideoTracks()[0];

        if (track) {
            track.enabled = !track.enabled;
            setIsCameraOff(!track.enabled);

            addLog(`Camera ${track.enabled ? 'ON' : 'OFF'}`);
        }
    };

    // Send a group chat message
    const sendChatMessage = () => {
        const message = chatInput.trim();
        const socket = socketRef.current;

        if (!message) return;

        if (!socket?.connected) {
            addLog('Join the room before sending messages');
            return;
        }

        socket.emit('chat-message', {
            roomId,
            message,
        });

        setChatInput('');
    };

    // Raise or lower your hand
    const toggleRaiseHand = () => {
        const socket = socketRef.current;

        if (!socket?.connected || !socket.id) {
            addLog('Join the room before raising your hand');
            return;
        }

        const currentlyRaised = raisedHands.includes(socket.id);
        const raised = !currentlyRaised;

        socket.emit('raise-hand', {
            roomId,
            raised,
        });

        setRaisedHands(prev =>
            raised
                ? [...prev, socket.id!]
                : prev.filter(id => id !== socket.id)
        );

        addLog(raised ? 'You raised your hand' : 'You lowered your hand');
    };

    const switchCamera = () => {
        const track = localStreamRef.current?.getVideoTracks()[0];

        if (track) {
            (track as any)._switchCamera();
        }
    };

    // Start recording
    const startRecording = async () => {
        try {
            // 1. Register local audio track
            const localAudioTrack = localStreamRef.current?.getAudioTracks()[0];
            if (localAudioTrack) {
                await WebrtcCallRecorder.registerAudioTrack(localAudioTrack.id, true);
            }

            // 2. Register all remote participant audio tracks
            // Note: Here we iterate through remoteStreams, but the recorder's API may need you to ensure tracks have been added to the stream.
            // If the library does not automatically handle multiple remote tracks, you may need to call registerAudioTrack for each remote stream.
            // For simplicity, let's assume it supports mixing. If not, you may need to select one primary remote participant to record.
            for (const item of remoteStreams) {
                const remoteAudioTrack = item.stream.getAudioTracks()[0];
                if (remoteAudioTrack) {
                    await WebrtcCallRecorder.registerAudioTrack(remoteAudioTrack.id, false);
                }
            }

            // 3. Start recording (default is wav format, suitable for subsequent processing)
            await WebrtcCallRecorder.startRecording({
                mix: true, // Mix local and remote
                format: 'wav', // Or 'aac'
            });

            setIsRecording(true);
            setRecordingPath('');
            setRecordingDuration(0);
            // Start timer
            recordingTimerRef.current = setInterval(() => {
                setRecordingDuration(prev => prev + 1);
            }, 1000);
            addLog('Recording started');
        } catch (error) {
            addLog(`Start recording error: ${String(error)}`);
        }
    };

    // Stop recording
    const stopRecording = async () => {
        try {
            const result = await WebrtcCallRecorder.stopRecording();
            setIsRecording(false);
            if (recordingTimerRef.current) {
                clearInterval(recordingTimerRef.current);
                recordingTimerRef.current = null;
            }
            console.log('Recording result:', result);

            if (!result?.path) {
                throw new Error('Recording file path not returned');
            }

            const sourceUri = result.path.startsWith('file://')
                ? result.path
                : `file://${result.path}`;

            // Ask the user to select the Downloads folder
            const permission =
                await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();

            if (!permission.granted) {
                addLog('Downloads folder permission denied');
                return;
            }

            const fileName = `WebRTC_Meeting_${Date.now()}.wav`;

            // Create WAV file in selected Downloads folder
            const destinationUri =
                await FileSystem.StorageAccessFramework.createFileAsync(
                    permission.directoryUri,
                    fileName,
                    'audio/wav'
                );

            // Read recording and copy it
            const base64 = await FileSystem.readAsStringAsync(sourceUri, {
                encoding: FileSystem.EncodingType.Base64,
            });

            await FileSystem.writeAsStringAsync(destinationUri, base64, {
                encoding: FileSystem.EncodingType.Base64,
            });

            setRecordingPath(destinationUri);

            addLog(`Recording saved: ${fileName}`);
            console.log('Saved recording:', destinationUri);
        } catch (error) {
            addLog(`Stop recording error: ${String(error)}`);
        }
    };


    const startVideoRecording = async () => {
        if (!localStreamRef.current) {
            addLog('Start camera first');
            return;
        }

        try {
            const videoTrack = localStreamRef.current.getVideoTracks()[0];

            if (!videoTrack || videoTrack.readyState !== 'live') {
                throw new Error('No active video track');
            }

            setVideoRecordingPath('');

            const options = {
                fps: 15,
                bitrate: 2000000,
                mic: false, // Your existing audio recorder remains separate
            };

            // const result =
            //     Platform.OS === 'android' && Platform.Version >= 34
            //         ? await RecordScreen.startRecordingEntireScreen(options)
            //         : await RecordScreen.startRecording(options);

            // if (result === RecordingResult.PermissionError) {
            //     throw new Error('Screen recording permission denied');
            // }

            setIsVideoRecording(true);
            addLog('Screen video recording started');
        } catch (error) {
            setIsVideoRecording(false);
            addLog(`Video recording start error: ${String(error)}`);
        }
    };

    const stopVideoRecording = async () => {
        try {
            if (!isVideoRecording) {
                addLog('No active video recording');
                return;
            }

            // const result: any = await RecordScreen.stopRecording();

            // setIsVideoRecording(false);

            // const outputURL = result?.result?.outputURL;

            // if (!outputURL) {
            //     throw new Error('Recording file path not returned');
            // }

            // const sourceUri = outputURL.startsWith('file://')
            //     ? outputURL
            //     : `file://${outputURL}`;

            // const permission =
            //     await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();

            // if (!permission.granted) {
            //     setVideoRecordingPath(sourceUri);
            //     addLog(`Downloads permission denied. Video remains at: ${sourceUri}`);
            //     return;
            // }

            // const fileName = `WebRTC_Meeting_${Date.now()}.mp4`;

            // const destinationUri =
            //     await FileSystem.StorageAccessFramework.createFileAsync(
            //         permission.directoryUri,
            //         fileName,
            //         'video/mp4'
            //     );

            // const base64 = await FileSystem.readAsStringAsync(sourceUri, {
            //     encoding: FileSystem.EncodingType.Base64,
            // });

            // await FileSystem.writeAsStringAsync(destinationUri, base64, {
            //     encoding: FileSystem.EncodingType.Base64,
            // });

            // setVideoRecordingPath(destinationUri);
            // addLog(`MP4 saved successfully: ${fileName}`);
        } catch (error) {
            setIsVideoRecording(false);
            addLog(`Video recording stop error: ${String(error)}`);
            console.error(error);
        }
    };

    // Format duration
    const formatDuration = (seconds: any) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };


    const endCall = () => {
        if (isRecording) {
            stopRecording(); // Attempt to stop recording
        }

        socketRef.current?.emit('leave-room');
        socketRef.current?.disconnect();
        socketRef.current = null;

        peerConnections.current.forEach(peer => peer.close());
        peerConnections.current.clear();
        candidateQueues.current.clear();

        localStreamRef.current?.getTracks().forEach(
            (track: any) => track.stop()
        );

        localStreamRef.current = null;

        setLocalStream(null);
        setRemoteStreams([]);
        setIsMuted(false);
        setStatus('Call ended');
        setSelectedUserId(null);
        setIsCameraOff(false);
        setChatMessages([]);
        setRaisedHands([]);
        setChatInput('');
        addLog('Call ended and all connections closed');
    };

    useEffect(() => {
        return () => {
            socketRef.current?.disconnect();

            peerConnections.current.forEach(peer => peer.close());
            peerConnections.current.clear();

            localStreamRef.current?.getTracks().forEach(
                (track: any) => track.stop()
            );
        };
    }, []);

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.heading}>WebRTC Group Call</Text>
            <Text style={styles.status}>{status}</Text>

            <TextInput
                style={styles.input}
                value={roomId}
                onChangeText={setRoomId}
                placeholder="Enter Room ID"
            />

                <Text style={styles.label}>My Camera</Text>

                <View style={styles.videoContainer}>
                    {localStream ? (
                        <RTCView
                            streamURL={localStream.toURL()}
                            style={styles.video}
                            objectFit="cover"
                            mirror
                        />
                    ) : (
                        <Text style={styles.placeholder}>
                            Camera not started
                        </Text>
                    )}
                </View>

                <Text style={styles.label}>
                    Remote Participants ({remoteStreams.length})
                </Text>

                {/* Selected participant - large video */}
                {selectedUserId && remoteStreams.some(
                    item => item.userId === selectedUserId
                ) && (
                        <View style={styles.selectedVideoContainer}>
                            <RTCView
                                streamURL={
                                    remoteStreams.find(
                                        item => item.userId === selectedUserId
                                    ).stream.toURL()
                                }
                                style={styles.video}
                                objectFit="cover"
                            />

                            <Text style={styles.participantName}>
                                {selectedUserId}
                            </Text>

                            <Pressable
                                style={styles.backToGridButton}
                                onPress={() => setSelectedUserId(null)}
                            >
                                <Text style={styles.buttonText}>Back to Grid</Text>
                            </Pressable>
                        </View>
                    )}

                {/* Other participants */}
                <View style={styles.remoteGrid}>
                    {remoteStreams
                        .filter(item => item.userId !== selectedUserId)
                        .map(item => (
                            <Pressable
                                key={item.userId}
                                style={styles.remoteCard}
                                onPress={() => setSelectedUserId(item.userId)}
                            >
                                <RTCView
                                    streamURL={item.stream.toURL()}
                                    style={styles.video}
                                    objectFit="cover"
                                />

                                <Text style={styles.participantName}>
                                    {item.userId}
                                </Text>

                                <Text style={styles.selectHint}>
                                    Tap to enlarge
                                </Text>
                            </Pressable>
                        ))}
                </View>

                {remoteStreams.length === 0 && (
                    <Text style={styles.placeholder}>
                        Waiting for participants...
                    </Text>
                )}
            {/* Raise Hand */}
            <Pressable
                style={[
                    styles.button,
                    raisedHands.includes(socketRef.current?.id || '')
                        ? styles.handRaisedButton
                        : null,
                ]}
                onPress={toggleRaiseHand}
            >
                <Text style={styles.buttonText}>
                    {raisedHands.includes(socketRef.current?.id || '')
                        ? '✋ Lower Hand'
                        : '✋ Raise Hand'}
                </Text>
            </Pressable>

            <Text style={styles.label}>
                Raised Hands ({raisedHands.length})
            </Text>

            {raisedHands.map(userId => (
                <Text key={userId} style={styles.handText}>
                    ✋ {userId}
                </Text>
            ))}

            {/* Group Chat */}
            <Text style={styles.label}>Group Chat</Text>

            <View style={styles.chatContainer}>
                <ScrollView style={styles.chatMessages}>
                    {chatMessages.map((item, index) => (
                        <View key={item.id || index} style={styles.messageCard}>
                            <Text style={styles.messageSender}>
                                {item.userId === socketRef.current?.id
                                    ? 'You'
                                    : item.userId}
                            </Text>

                            <Text style={styles.messageText}>
                                {item.message}
                            </Text>

                            <Text style={styles.messageTime}>
                                {item.time
                                    ? new Date(item.time).toLocaleTimeString()
                                    : ''}
                            </Text>
                        </View>
                    ))}

                    {chatMessages.length === 0 && (
                        <Text style={styles.placeholder}>
                            No messages yet
                        </Text>
                    )}
                </ScrollView>

                <View style={styles.chatInputRow}>
                    <TextInput
                        style={styles.chatInput}
                        value={chatInput}
                        onChangeText={setChatInput}
                        placeholder="Type a message..."
                        multiline
                    />

                    <Pressable
                        style={styles.sendButton}
                        onPress={sendChatMessage}
                    >
                        <Text style={styles.buttonText}>Send</Text>
                    </Pressable>
                </View>
            </View>

            <Pressable style={styles.button} onPress={startCamera}>
                <Text style={styles.buttonText}>Start Camera</Text>
            </Pressable>

            <Pressable style={styles.button} onPress={joinRoom}>
                <Text style={styles.buttonText}>Join Room</Text>
            </Pressable>

            <Pressable
                style={styles.button}
                onPress={toggleCamera}
                disabled={!localStream}
            >
                <Text style={styles.buttonText}>
                    {isCameraOff ? 'Turn Camera ON' : 'Turn Camera OFF'}
                </Text>
            </Pressable>

            <Pressable style={styles.button} onPress={toggleMute}>
                <Text style={styles.buttonText}>
                    {isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
                </Text>
            </Pressable>

            <Pressable style={styles.button} onPress={switchCamera}>
                <Text style={styles.buttonText}>Switch Camera</Text>
            </Pressable>

            {/* Recording Control */}
            <View style={styles.recordingContainer}>
                <Pressable
                    style={[
                        styles.button,
                        isRecording ? styles.stopRecordingButton : styles.startRecordingButton,
                        isRecording && styles.recordingActiveGlow,
                    ]}
                    onPress={isRecording ? stopRecording : startRecording}
                    disabled={!localStream}
                >
                    <Text style={styles.buttonText}>
                        {isRecording ? `⏹ Stop Recording (${formatDuration(recordingDuration)})` : '⏺ Start Recording'}
                    </Text>
                </Pressable>

                {recordingPath ? (
                    <Text style={styles.recordingPathText} numberOfLines={1} ellipsizeMode="middle">
                        Saved: {recordingPath}
                    </Text>
                ) : null}
            </View>
            {videoRecordingPath ? (
                <Text style={styles.recordingPathText}>
                    Saved video: {videoRecordingPath}
                </Text>
            ) : null}

            <Pressable
                style={[styles.button, isVideoRecording ? styles.stopRecordingButton : styles.startRecordingButton]}
                onPress={isVideoRecording ? stopVideoRecording : startVideoRecording}
                disabled={!localStream}
            >
                <Text style={styles.buttonText}>
                    {isVideoRecording ? '⏹ Stop Video Record' : '⏺ Start Video Record'}
                </Text>
            </Pressable>

            <Pressable
                style={[styles.button, styles.endButton]}
                onPress={endCall}
            >
                <Text style={styles.buttonText}>End Call</Text>
            </Pressable>

            <Text style={styles.label}>WebRTC Debug Logs</Text>

            {debugLogs.map((log, index) => (
                <Text key={index} style={styles.logText}>
                    {log}
                </Text>
            ))}

            <Pressable onPress={() => setDebugLogs([])}>
                <Text style={styles.buttonText}>Clear Logs</Text>
            </Pressable>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        padding: 20,
        gap: 12,
        backgroundColor: '#fff',
    },
    heading: {
        fontSize: 24,
        fontWeight: 'bold',
        textAlign: 'center',
    },
    status: {
        textAlign: 'center',
        color: '#2563eb',
        marginVertical: 8,
    },
    input: {
        borderWidth: 1,
        borderColor: '#ccc',
        padding: 12,
        borderRadius: 8,
    },
    label: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    videoContainer: {
        height: 220,
        backgroundColor: '#222',
        borderRadius: 10,
        overflow: 'hidden',
        justifyContent: 'center',
        alignItems: 'center',
    },
    remoteGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    remoteCard: {
        width: '48%',
        height: 180,
        backgroundColor: '#222',
        borderRadius: 10,
        overflow: 'hidden',
    },
    video: {
        width: '100%',
        height: '100%',
    },
    participantName: {
        position: 'absolute',
        bottom: 5,
        left: 5,
        color: '#fff',
        backgroundColor: '#0009',
        padding: 4,
    },
    placeholder: {
        color: '#888',
        textAlign: 'center',
    },
    logText: {
        color: '#111',
        fontSize: 12,
        marginBottom: 5,
    },
    button: {
        backgroundColor: '#2563eb',
        padding: 14,
        borderRadius: 8,
        alignItems: 'center',
    },
    endButton: {
        backgroundColor: '#dc2626',
    },
    buttonText: {
        color: '#fff',
        fontWeight: 'bold',
    },
    selectedVideoContainer: {
        height: 300,
        backgroundColor: '#222',
        borderRadius: 10,
        overflow: 'hidden',
        position: 'relative',
    },

    backToGridButton: {
        position: 'absolute',
        top: 10,
        right: 10,
        backgroundColor: '#2563eb',
        padding: 8,
        borderRadius: 6,
    },

    selectHint: {
        position: 'absolute',
        bottom: 5,
        right: 5,
        color: '#fff',
        backgroundColor: '#0009',
        padding: 4,
        fontSize: 11,
    },
    handRaisedButton: {
        backgroundColor: '#d97706',
    },

    handText: {
        color: '#d97706',
        fontWeight: 'bold',
        padding: 5,
    },

    chatContainer: {
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 10,
        padding: 10,
        minHeight: 250,
    },

    chatMessages: {
        maxHeight: 220,
    },

    messageCard: {
        backgroundColor: '#f1f5f9',
        padding: 10,
        borderRadius: 8,
        marginBottom: 8,
    },

    messageSender: {
        fontWeight: 'bold',
        color: '#2563eb',
    },

    messageText: {
        color: '#111',
        marginTop: 4,
    },

    messageTime: {
        color: '#777',
        fontSize: 10,
        textAlign: 'right',
    },

    chatInputRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 10,
    },

    chatInput: {
        flex: 1,
        borderWidth: 1,
        borderColor: '#ccc',
        borderRadius: 8,
        padding: 10,
        maxHeight: 90,
    },

    sendButton: {
        backgroundColor: '#2563eb',
        padding: 12,
        borderRadius: 8,
    },

    recordingContainer: {
        gap: 8,
        marginVertical: 4,
    },
    startRecordingButton: {
        backgroundColor: '#dc2626', // red = record
    },
    stopRecordingButton: {
        backgroundColor: '#111827', // dark = stop
    },
    recordingPathText: {
        color: '#374151',
        fontSize: 12,
        textAlign: 'center',
        paddingHorizontal: 8,
    },
    recordingActiveGlow: {
        borderWidth: 2,
        borderColor: '#fca5a5',
    },
});

