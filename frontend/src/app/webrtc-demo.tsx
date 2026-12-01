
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

// CHANGE THIS to your Mac's LAN IP address.
// Example: http://192.168.1.10:3000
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
    const [remoteStream, setRemoteStream] = useState<any>(null);
    const [status, setStatus] = useState('Not connected');
    const [isMuted, setIsMuted] = useState(false);

    const socketRef = useRef<Socket | null>(null);
    const peerRef = useRef<any>(null);
    const localStreamRef = useRef<any>(null);
    const candidateQueue = useRef<any[]>([]);
    const [debugLogs, setDebugLogs] = useState<string[]>([]);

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
            addLog(`Media permission/capture error: ${String(error)}`);
            setStatus('Unable to access camera or microphone');
        }
    };

    // 2. Create peer connection
    const createPeerConnection = () => {
        if (peerRef.current) {
            return peerRef.current;
        }

        const peer = new RTCPeerConnection(ICE_SERVERS);

        peer.oniceconnectionstatechange = () => {
            addLog(`ICE STATE: ${peer.iceConnectionState}`);
        };

        peer.onicegatheringstatechange = () => {
            addLog(`ICE GATHERING STATE: ${peer.iceGatheringState}`);
        };

        peer.onicecandidate = (event: any) => {
            if (event.candidate) {
                addLog(`LOCAL ICE CANDIDATE: ${event.candidate.candidate}`);

                socketRef.current?.emit('ice-candidate', {
                    roomId,
                    candidate: event.candidate.toJSON(),
                });
            }
        };

        peer.ontrack = (event: any) => {
            addLog(`REMOTE TRACK RECEIVED: ${event.track.kind} - ${event.track.readyState}`);
            if (event.streams && event.streams[0]) {
                setRemoteStream(event.streams[0]);
            }
        };

        // Connection status
        peer.onconnectionstatechange = () => {
            addLog(`PEER STATE: ${peer.connectionState}`);
            setStatus(`Connection: ${peer.connectionState}`);
        };

        // Add local audio and video tracks
        if (localStreamRef.current) {
            localStreamRef.current.getTracks().forEach((track: any) => {
                peer.addTrack(track, localStreamRef.current);
            });
        }

        peerRef.current = peer;

        return peer;
    };

    // Process candidates received before remote description
    const processQueuedCandidates = async (peer: any) => {
        addLog(`Processing ${candidateQueue.current.length} queued ICE candidates`);
        for (const candidate of candidateQueue.current) {
            await peer.addIceCandidate(
                new RTCIceCandidate(candidate)
            );
        }

        candidateQueue.current = [];
    };

    // 3. Join room and connect signaling
    const joinRoom = () => {
        if (!localStreamRef.current) {
            setStatus('Start camera first');
            return;
        }

        if (!roomId.trim()) {
            setStatus('Enter a room ID');
            return;
        }

        if (socketRef.current?.connected) {
            return;
        }

        const socket = io(SERVER_URL, {
            transports: ['websocket'],
        });

        socketRef.current = socket;

        socket.on('connect', () => {
            addLog(`Socket connected: ${socket.id}`);

            setStatus('Joined room: ' + roomId);

            socket.emit('join-room', roomId);
        });

        // 4. Existing user creates the offer
        socket.on('user-joined', async () => {
            try {
                const peer = createPeerConnection();

                const offer = await peer.createOffer();

                await peer.setLocalDescription(offer);

                socket.emit('offer', {
                    roomId,
                    offer: peer.localDescription,
                });

                setStatus('Call offer sent');
            } catch (error) {
                addLog(`Offer error: ${String(error)}`);
                setStatus('Unable to create offer');
            }
        });

        // 5. New user receives offer and creates answer
        socket.on('offer', async (offer: any) => {
            try {
                const peer = createPeerConnection();

                await peer.setRemoteDescription(
                    new RTCSessionDescription(offer)
                );

                await processQueuedCandidates(peer);

                const answer = await peer.createAnswer();

                await peer.setLocalDescription(answer);

                socket.emit('answer', {
                    roomId,
                    answer: peer.localDescription,
                });

                setStatus('Answer sent');
            } catch (error) {
                addLog(`Answer error: ${String(error)}`);
                setStatus('Unable to answer call');
            }
        });

        // 6. Offer creator receives answer
        socket.on('answer', async (answer: any) => {
            try {
                const peer = peerRef.current;

                if (!peer) return;

                await peer.setRemoteDescription(
                    new RTCSessionDescription(answer)
                );

                await processQueuedCandidates(peer);

                setStatus('Remote answer received');
            } catch (error) {
                addLog('Answer processing error:');
            }
        });

        // 7. Exchange ICE candidates
        socket.on('ice-candidate', async (candidate: any) => {
            try {
                addLog('REMOTE ICE CANDIDATE RECEIVED');
                const peer = peerRef.current;

                if (!peer || !peer.remoteDescription) {
                    candidateQueue.current.push(candidate);
                    return;
                }

                await peer.addIceCandidate(
                    new RTCIceCandidate(candidate)
                );
            } catch (error) {
                addLog(`ICE candidate error: ${String(error)}`);
            }
        });

        socket.on('user-left', () => {
            setRemoteStream(null);
            setStatus('Other user left the room');
            peerRef.current?.close();
            peerRef.current = null;
            candidateQueue.current = [];
        });

        socket.on('connect_error', (error) => {
            addLog(`Socket error: ${error.message}`);
            setStatus('Signaling connection failed');
        });
    };

    // 8. Mute/unmute microphone
    const toggleMute = () => {
        const audioTrack =
            localStreamRef.current?.getAudioTracks()[0];

        if (audioTrack) {
            audioTrack.enabled = !audioTrack.enabled;
            setIsMuted(!audioTrack.enabled);
        }
    };

    // 9. Switch front/rear camera
    const switchCamera = () => {
        const videoTrack =
            localStreamRef.current?.getVideoTracks()[0];

        if (videoTrack) {
            (videoTrack as any)._switchCamera();
        }
    };

    // 10. End call and release resources
    const endCall = () => {
        socketRef.current?.emit('leave-room', roomId);
        socketRef.current?.disconnect();
        socketRef.current = null;

        peerRef.current?.close();
        peerRef.current = null;

        localStreamRef.current?.getTracks().forEach(
            (track: any) => track.stop()
        );

        localStreamRef.current = null;

        setLocalStream(null);
        setRemoteStream(null);
        setIsMuted(false);

        candidateQueue.current = [];

        setStatus('Call ended');
    };

    useEffect(() => {
        return () => {
            socketRef.current?.disconnect();
            peerRef.current?.close();

            localStreamRef.current?.getTracks().forEach(
                (track: any) => track.stop()
            );
        };
    }, []);

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.heading}>WebRTC Video Call</Text>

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

            <Text style={styles.label}>Remote User</Text>

            <View style={styles.videoContainer}>
                {remoteStream ? (
                    <RTCView
                        streamURL={remoteStream.toURL()}
                        style={styles.video}
                        objectFit="cover"
                    />
                ) : (
                    <Text style={styles.placeholder}>
                        Waiting for another user...
                    </Text>
                )}
            </View>

            <Pressable style={styles.button} onPress={startCamera}>
                <Text style={styles.buttonText}>Start Camera</Text>
            </Pressable>

            <Pressable style={styles.button} onPress={joinRoom}>
                <Text style={styles.buttonText}>Join Room</Text>
            </Pressable>

            <Pressable style={styles.button} onPress={toggleMute}>
                <Text style={styles.buttonText}>
                    {isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
                </Text>
            </Pressable>

            <Pressable style={styles.button} onPress={switchCamera}>
                <Text style={styles.buttonText}>Switch Camera</Text>
            </Pressable>

            <Pressable
                style={[styles.button, styles.endButton]}
                onPress={endCall}
            >
                <Text style={styles.buttonText}>End Call</Text>
            </Pressable>
            <Text style={styles.label}>WebRTC Debug Logs</Text>

            {debugLogs.map((log, index) => (
                <Text
                    key={index}
                    style={{ color: '#111', fontSize: 12, marginBottom: 5 }}
                >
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
    video: {
        width: '100%',
        height: '100%',
    },
    placeholder: {
        color: '#fff',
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
});
