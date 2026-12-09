import React, { useEffect, useRef, useState } from 'react';
import {
    View,
    Text,
    TextInput,
    Pressable,
    StyleSheet,
    ScrollView,
    Platform,
    NativeModules,
    NativeEventEmitter,
    Share,
} from 'react-native';
import {
    RTCView,
    mediaDevices,
    RTCPeerConnection,
    RTCIceCandidate,
    RTCSessionDescription,
} from 'react-native-webrtc';

import { io, Socket } from 'socket.io-client';

interface NativeAudioRecorderInterface {
    startRecording(options?: {
        path?: string;
        sampleRate?: number;
    }): Promise<{ path: string }>;
    stopRecording(): Promise<{
        path: string;
        sizeBytes: number;
        durationMs: number;
        sampleRate: number;
    }>;
    isRecording(): Promise<boolean>;
}

interface FullScreenRecorderInterface {
    startRecording(): Promise<{ path: string }>;
    stopRecording(): Promise<{ path: string; durationMs: number }>;
    isRecording(): Promise<boolean>;
}

interface ScreenSecurityInterface {
    enableSecureScreen(): void;
    disableSecureScreen(): void;
    isSecureScreenEnabled(): Promise<boolean>;
    isScreenCaptured(): Promise<boolean>;
    addListener(eventName: string): void;
    removeListeners(count: number): void;
}

interface ScreenShareStatus {
    isSimulator: boolean;
    hasAppGroup: boolean;
    hasExtension: boolean;
    appGroupIdentifier: string;
    extensionBundleIdentifier: string;
}

interface ScreenShareNativeInterface {
    enableScreenShareService(): Promise<boolean>;
    getScreenShareStatus(): Promise<ScreenShareStatus>;
    showScreenSharePicker(): Promise<boolean>;
}

const NativeAudioRecorder: NativeAudioRecorderInterface | undefined =
    NativeModules.NativeAudioRecorder;

const FullScreenRecorder: FullScreenRecorderInterface | undefined =
    NativeModules.FullScreenRecorder;

const ScreenSecurity: ScreenSecurityInterface | undefined =
    NativeModules.ScreenSecurity;

const ScreenShare: ScreenShareNativeInterface | undefined =
    NativeModules.ScreenShare;

const SERVER_URL = 'http://10.55.66.108:3000';
// const SERVER_URL = 'https://steersman-proven-vacancy.ngrok-free.dev';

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

export default function WebRTCNativeRecorderIOSDemo() {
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
    const [videoRecordingDuration, setVideoRecordingDuration] = useState(0);
    const videoRecordingTimerRef = useRef<any>(null);

    const [screenSharingUserId, setScreenSharingUserId] = useState<string | null>(null);
    const [isScreenSharing, setIsScreenSharing] = useState(false);
    const [isSecureScreen, setIsSecureScreen] = useState(false);
    const [securityBanner, setSecurityBanner] = useState<string | null>(null);
    const screenStreamRef = useRef<any>(null);
    const originalVideoTracksRef = useRef<any>(new Map());

    // One peer connection and candidate queue per remote user
    const peerConnections = useRef<any>(new Map());
    const candidateQueues = useRef<any>(new Map());

    const addLog = (message: string) => {
        const log = `${new Date().toLocaleTimeString()} - ${message}`;
        console.log(log);
        setDebugLogs(prev => [...prev.slice(-49), log]);
    };

    // iOS permissions are requested automatically by AVFoundation / WebRTC via Info.plist descriptions
    const requestAVPermissions = async () => {
        return true;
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
            const track = event.track;
            if (!track || track.kind !== 'video') return;

            const trackId = track.id;
            const streamKey = `${userId}-${trackId}`;
            const MediaStreamCtor = (globalThis as any).MediaStream;
            const dedicatedStream = MediaStreamCtor
                ? new MediaStreamCtor([track])
                : event.streams?.[0];

            if (!dedicatedStream) return;

            setRemoteStreams(prev => {
                const exists = prev.some(item => item.key === streamKey);
                if (exists) {
                    return prev.map(item =>
                        item.key === streamKey ? { key: streamKey, userId, stream: dedicatedStream } : item
                    );
                }
                return [...prev, { key: streamKey, userId, stream: dedicatedStream }];
            });

            const removeThisTrack = () => {
                setRemoteStreams(prev => prev.filter(item => item.key !== streamKey));
            };
            track.onmute = removeThisTrack;
            track.onended = removeThisTrack;
            if (event.streams?.[0]) {
                event.streams[0].onremovetrack = (ev: any) => {
                    if (!ev?.track || ev.track.id === trackId) {
                        removeThisTrack();
                    }
                };
            }

            addLog(`Remote video track received from ${userId} (${trackId})`);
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
            addLog('Cannot join: Start camera first');
            return;
        }

        if (!roomId.trim()) {
            setStatus('Enter a room ID');
            return;
        }

        if (socketRef.current?.connected) {
            addLog('Already connected to room');
            return;
        }

        // Clean up any stale/timed-out socket before retrying
        if (socketRef.current) {
            socketRef.current.disconnect();
            socketRef.current = null;
        }

        setStatus(`Connecting to ${SERVER_URL}...`);
        addLog(`Connecting to signaling server: ${SERVER_URL}`);

        const socket = io(SERVER_URL, {
            transports: ['polling', 'websocket'],
            extraHeaders: {
                'ngrok-skip-browser-warning': 'true',
            },
            timeout: 10000,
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

        socket.on('screen-share-status', ({ userId, sharing }: { userId: string; sharing: boolean }) => {
            setScreenSharingUserId(prev => {
                if (sharing) return userId;
                return prev === userId ? null : prev;
            });
            if (!sharing) {
                setRemoteStreams(prev => {
                    const userEntries = prev.filter(item => item.userId === userId);
                    if (userEntries.length <= 1) return prev;
                    const primaryKey = userEntries[0].key;
                    return prev.filter(item => item.userId !== userId || item.key === primaryKey);
                });
            }
            addLog(sharing ? `${userId} started screen sharing` : `${userId} stopped screen sharing`);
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
            setScreenSharingUserId(prev => (prev === userId ? null : prev));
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

    // Start native iOS Swift audio recording (AVAudioRecorder -> WAV)
    const startRecording = async () => {
        try {
            if (Platform.OS !== 'ios') {
                addLog('Native Swift audio recorder screen is intended for iOS');
                return;
            }

            if (!NativeAudioRecorder) {
                addLog('NativeAudioRecorder native module is unavailable; rebuild iOS app');
                return;
            }

            const started = await NativeAudioRecorder.startRecording({
                sampleRate: 44100,
            });

            setIsRecording(true);
            setRecordingPath('');
            setRecordingDuration(0);
            if (recordingTimerRef.current) {
                clearInterval(recordingTimerRef.current);
            }
            recordingTimerRef.current = setInterval(() => {
                setRecordingDuration(prev => prev + 1);
            }, 1000);
            addLog(`iOS native audio recording started (${started?.path ?? 'Documents'})`);
        } catch (error) {
            addLog(`Start recording error: ${String(error)}`);
        }
    };

    // Stop native iOS Swift audio recording and open share sheet to save WAV
    const stopRecording = async () => {
        try {
            if (!NativeAudioRecorder) {
                addLog('NativeAudioRecorder native module is unavailable');
                return;
            }

            const result = await NativeAudioRecorder.stopRecording();
            setIsRecording(false);
            if (recordingTimerRef.current) {
                clearInterval(recordingTimerRef.current);
                recordingTimerRef.current = null;
            }
            console.log('iOS native recording result:', result);

            if (!result?.path) {
                throw new Error('Recording file path not returned');
            }

            const sourceUri = result.path.startsWith('file://')
                ? result.path
                : `file://${result.path}`;

            setRecordingPath(sourceUri);
            addLog(
                `iOS WAV saved: ${Math.round((result.sizeBytes ?? 0) / 1024)} KB (${Math.round((result.durationMs ?? 0) / 1000)}s)`
            );

            await Share.share({
                url: sourceUri,
                title: `WebRTC_Native_${Date.now()}.wav`,
            });
        } catch (error) {
            setIsRecording(false);
            if (recordingTimerRef.current) {
                clearInterval(recordingTimerRef.current);
                recordingTimerRef.current = null;
            }
            addLog(`Stop recording error: ${String(error)}`);
        }
    };

    // Start native iOS ReplayKit + AVAssetWriter screen video recording
    const startVideoRecording = async () => {
        try {
            if (Platform.OS !== 'ios') {
                addLog('iOS ReplayKit screen recorder is intended for iOS');
                return;
            }

            if (!FullScreenRecorder) {
                addLog('FullScreenRecorder native module is unavailable; rebuild iOS app');
                return;
            }

            setVideoRecordingPath('');
            setVideoRecordingDuration(0);

            await FullScreenRecorder.startRecording();

            setIsVideoRecording(true);
            if (videoRecordingTimerRef.current) {
                clearInterval(videoRecordingTimerRef.current);
            }
            videoRecordingTimerRef.current = setInterval(() => {
                setVideoRecordingDuration(prev => prev + 1);
            }, 1000);

            addLog('iOS ReplayKit MP4 recording started');
        } catch (error) {
            setIsVideoRecording(false);
            addLog(`Video recording start error: ${String(error)}`);
        }
    };

    // Stop native iOS ReplayKit recording and share/save MP4
    const stopVideoRecording = async () => {
        try {
            if (!isVideoRecording || !FullScreenRecorder) {
                addLog('No active video recording');
                return;
            }

            const result = await FullScreenRecorder.stopRecording();

            setIsVideoRecording(false);
            if (videoRecordingTimerRef.current) {
                clearInterval(videoRecordingTimerRef.current);
                videoRecordingTimerRef.current = null;
            }

            if (!result?.path) {
                throw new Error('Recording file path not returned');
            }

            const sourceUri = result.path.startsWith('file://')
                ? result.path
                : `file://${result.path}`;

            setVideoRecordingPath(sourceUri);
            addLog(`iOS screen MP4 saved (${Math.round((result.durationMs ?? 0) / 1000)}s)`);

            await Share.share({
                url: sourceUri,
                title: `WebRTC_Meeting_${Date.now()}.mp4`,
            });
        } catch (error) {
            setIsVideoRecording(false);
            if (videoRecordingTimerRef.current) {
                clearInterval(videoRecordingTimerRef.current);
                videoRecordingTimerRef.current = null;
            }
            addLog(`Video recording stop error: ${String(error)}`);
        }
    };

    const startScreenSharing = async () => {
        try {
            if (!localStreamRef.current) {
                addLog('Start camera first');
                return;
            }

            if (!socketRef.current?.connected || !socketRef.current.id) {
                addLog('Connect to the room before sharing your screen');
                return;
            }

            let screenStream: any = null;

            if (Platform.OS === 'ios' && ScreenShare) {
                await ScreenShare.enableScreenShareService();
                const shareStatus = await ScreenShare.getScreenShareStatus();

                if (shareStatus.isSimulator) {
                    addLog('iOS Simulator: creating second video track for screen share');
                    // screenStream = await mediaDevices.getUserMedia({
                    //     audio: false,
                    //     video: { facingMode: 'environment' },
                    // });
                    screenStream = localStreamRef.current;
                } else if (!shareStatus.hasAppGroup || !shareStatus.hasExtension) {
                    addLog(
                        'iOS Broadcast Extension not configured: add RTCAppGroupIdentifier and RTCScreenSharingExtension in Info.plist + Xcode Broadcast Upload Extension target.'
                    );
                    return;
                }
            }

            if (!screenStream) {
                const screenConstraints = {
                    video: {
                        width: 1280,
                        height: 720,
                        frameRate: 15,
                    },
                    audio: false,
                } as any;

                screenStream = await mediaDevices.getDisplayMedia(screenConstraints);
                if (Platform.OS === 'ios' && ScreenShare) {
                    await ScreenShare.showScreenSharePicker();
                }
            }

            const rawTrack = screenStream.getVideoTracks()[0];
            if (!rawTrack) {
                throw new Error('Screen video track not available');
            }

            originalVideoTracksRef.current.clear();

            for (const [userId, peer] of peerConnections.current.entries()) {
                let sender: any;
                if (screenStream === localStreamRef.current) {
                    const transceiver = peer.addTransceiver(rawTrack, { direction: 'sendonly' });
                    sender = transceiver.sender;
                } else {
                    sender = peer.addTrack(rawTrack, screenStream);
                }
                originalVideoTracksRef.current.set(userId, sender);
                await createOffer(userId);
                addLog(`Screen shared with ${userId}`);
            }

            screenStreamRef.current = screenStream;
            rawTrack.onended = () => {
                stopScreenSharing();
            };

            setIsScreenSharing(true);
            setScreenSharingUserId(socketRef.current.id);
            socketRef.current.emit('screen-share', { roomId, sharing: true });
            addLog('Screen sharing started successfully');
        } catch (error) {
            addLog(`Screen sharing error: ${String(error)}`);
        }
    };

    const stopScreenSharing = async () => {
        try {
            const screenStream = screenStreamRef.current;
            if (!screenStream) return;

            const cameraTrackId = localStreamRef.current?.getVideoTracks()[0]?.id;
            screenStream.getTracks().forEach((track: any) => {
                if (track.id !== cameraTrackId) {
                    track.stop();
                }
            });

            for (const [userId, sender] of originalVideoTracksRef.current.entries()) {
                const peer = peerConnections.current.get(userId);
                if (peer && sender) {
                    try {
                        peer.removeTrack(sender);
                    } catch {
                        await sender.replaceTrack(null);
                    }
                    await createOffer(userId);
                }
            }

            originalVideoTracksRef.current.clear();
            screenStreamRef.current = null;

            setIsScreenSharing(false);
            setScreenSharingUserId(prev => (prev === socketRef.current?.id ? null : prev));
            socketRef.current?.emit('screen-share', { roomId, sharing: false });
            addLog('Screen sharing stopped; camera restored');
        } catch (error) {
            addLog(`Stop screen sharing error: ${String(error)}`);
        }
    };

    // Format duration (MM:SS)
    const formatDuration = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const endCall = async () => {
        if (isRecording) {
            stopRecording();
        }
        if (isVideoRecording) {
            stopVideoRecording();
        }
        if (screenStreamRef.current) {
            await stopScreenSharing();
        }

        socketRef.current?.emit('leave-room');
        socketRef.current?.disconnect();
        socketRef.current = null;

        peerConnections.current.forEach((peer: any) => peer.close());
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
            if (recordingTimerRef.current) {
                clearInterval(recordingTimerRef.current);
                recordingTimerRef.current = null;
            }
            if (videoRecordingTimerRef.current) {
                clearInterval(videoRecordingTimerRef.current);
                videoRecordingTimerRef.current = null;
            }

            if (Platform.OS === 'ios' && NativeAudioRecorder) {
                NativeAudioRecorder.isRecording()
                    .then(active => {
                        if (active) {
                            return NativeAudioRecorder.stopRecording();
                        }
                    })
                    .catch(() => { });
            }

            if (Platform.OS === 'ios' && FullScreenRecorder) {
                FullScreenRecorder.isRecording()
                    .then(active => {
                        if (active) {
                            return FullScreenRecorder.stopRecording();
                        }
                    })
                    .catch(() => { });
            }

            socketRef.current?.disconnect();

            peerConnections.current.forEach((peer: any) => peer.close());
            peerConnections.current.clear();

            localStreamRef.current?.getTracks().forEach(
                (track: any) => track.stop()
            );
        };
    }, []);

    // Banking-style iOS ScreenSecurity listener:
    // 1. App switcher privacy shield
    // 2. Post-screenshot warning banner & log
    // 3. Screen recording / mirroring privacy shield
    // 4. Masked UI for sensitive fields while Secure Screen is ON
    useEffect(() => {
        if (Platform.OS !== 'ios' || !ScreenSecurity) {
            setSecurityBanner(null);
            return;
        }

        const emitter = new NativeEventEmitter(ScreenSecurity);

        const screenshotSub = emitter.addListener(
            'onScreenshotTaken',
            () => {
                const msg =
                    '⚠️ Security Warning: Screenshot detected. Sensitive fields are masked while Secure Screen is ON.';
                setSecurityBanner(msg);
                addLog(msg);
            }
        );

        const captureSub = emitter.addListener(
            'onScreenCaptureChanged',
            (event: { captured?: boolean }) => {
                if (event?.captured) {
                    setSecurityBanner(
                        '⚠️ Screen recording / mirroring active — privacy shield enabled.'
                    );
                    addLog(
                        'Screen recording/mirroring detected. Privacy shield activated.'
                    );
                } else {
                    setSecurityBanner(null);
                    addLog(
                        'Screen recording/mirroring stopped. Privacy shield removed.'
                    );
                }
            }
        );

        if (isSecureScreen) {
            ScreenSecurity.enableSecureScreen();
            addLog(
                'iOS Secure Screen enabled (App Switcher shield + Masked UI active)'
            );
        } else {
            ScreenSecurity.disableSecureScreen();
            setSecurityBanner(null);
            addLog('iOS Secure Screen disabled');
        }

        return () => {
            screenshotSub.remove();
            captureSub.remove();
            ScreenSecurity.disableSecureScreen();
        };
    }, [isSecureScreen]);

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.heading}>WebRTC Group Call (iOS Native Swift)</Text>
            <Text style={styles.status}>{status}</Text>

            {securityBanner && (
                <View style={styles.securityBanner}>
                    <Text style={styles.securityBannerText}>{securityBanner}</Text>
                    <Pressable onPress={() => setSecurityBanner(null)}>
                        <Text style={styles.securityDismissText}>Dismiss</Text>
                    </Pressable>
                </View>
            )}

            <TextInput
                style={styles.input}
                value={roomId}
                onChangeText={setRoomId}
                placeholder="Enter Room ID"
                secureTextEntry={isSecureScreen}
            />

            {/* 1. TOP STAGE: Shown ONLY when someone (you or a remote user) is sharing */}
            {(() => {
                const isLocalPresenter =
                    isScreenSharing && screenStreamRef.current && screenSharingUserId === socketRef.current?.id;
                const presenterStreams = !isLocalPresenter
                    ? remoteStreams.filter(item => item.userId === screenSharingUserId)
                    : [];
                const remotePresenter = presenterStreams.length > 1
                    ? presenterStreams[presenterStreams.length - 1]
                    : null;

                if (isLocalPresenter) {
                    return (
                        <View style={styles.presentationStage}>
                            <RTCView
                                streamURL={screenStreamRef.current.toURL()}
                                style={styles.video}
                                objectFit="contain"
                                mirror={false}
                            />
                            <Text style={styles.stageBadge}>You are presenting</Text>
                        </View>
                    );
                }

                if (remotePresenter) {
                    return (
                        <View style={styles.presentationStage}>
                            <RTCView
                                streamURL={remotePresenter.stream.toURL()}
                                style={styles.video}
                                objectFit="contain"
                            />
                            {isSecureScreen && (
                                <View style={styles.videoPrivacyMask}>
                                    <Text style={styles.videoPrivacyMaskText}>
                                        🔒 Screen Share Hidden (Secure Mode)
                                    </Text>
                                </View>
                            )}
                            <Text style={styles.stageBadge}>
                                {isSecureScreen
                                    ? 'Participant (Masked) is presenting'
                                    : `${remotePresenter.userId} is presenting`}
                            </Text>
                        </View>
                    );
                }

                return null;
            })()}

            {/* 2. MY CAMERA (Always shows your camera — compact when someone is presenting) */}
            <Text style={styles.label}>My Camera</Text>
            <View style={screenSharingUserId ? styles.compactCameraContainer : styles.videoContainer}>
                {localStream ? (
                    <RTCView
                        streamURL={localStream.toURL()}
                        style={styles.video}
                        objectFit="cover"
                        mirror
                    />
                ) : (
                    <Text style={styles.placeholder}>Camera not started</Text>
                )}
            </View>

            {/* 3. REMOTE PARTICIPANTS */}
            {(() => {
                const presenterStreams = remoteStreams.filter(item => item.userId === screenSharingUserId);
                const screenStreamKey =
                    presenterStreams.length > 1
                        ? presenterStreams[presenterStreams.length - 1].key
                        : undefined;

                const visibleCameraStreams = remoteStreams.filter(item => item.key !== screenStreamKey);

                return (
                    <>
                        <Text style={styles.label}>
                            Remote Participants ({visibleCameraStreams.length})
                        </Text>

                        {selectedUserId &&
                            visibleCameraStreams.some(item => item.userId === selectedUserId) && (
                                <View style={styles.selectedVideoContainer}>
                                    <RTCView
                                        streamURL={
                                            visibleCameraStreams.find(item => item.userId === selectedUserId).stream.toURL()
                                        }
                                        style={styles.video}
                                        objectFit="cover"
                                    />
                                    {isSecureScreen && (
                                        <View style={styles.videoPrivacyMask}>
                                            <Text style={styles.videoPrivacyMaskText}>
                                                🔒 Video Hidden (Secure Mode)
                                            </Text>
                                        </View>
                                    )}
                                    <Text style={styles.participantName}>
                                        {isSecureScreen ? 'Participant (Masked)' : selectedUserId}
                                    </Text>
                                    <Pressable
                                        style={styles.backToGridButton}
                                        onPress={() => setSelectedUserId(null)}
                                    >
                                        <Text style={styles.buttonText}>Back to Grid</Text>
                                    </Pressable>
                                </View>
                            )}

                        <View style={styles.remoteGrid}>
                            {visibleCameraStreams
                                .filter(item => item.userId !== selectedUserId)
                                .map(item => (
                                    <Pressable
                                        key={item.key}
                                        style={styles.remoteCard}
                                        onPress={() => setSelectedUserId(item.userId)}
                                    >
                                        <RTCView
                                            streamURL={item.stream.toURL()}
                                            style={styles.video}
                                            objectFit="cover"
                                        />
                                        {isSecureScreen && (
                                            <View style={styles.videoPrivacyMask}>
                                                <Text style={styles.videoPrivacyMaskText}>
                                                    🔒 Video Hidden
                                                </Text>
                                            </View>
                                        )}
                                        <Text style={styles.participantName}>
                                            {isSecureScreen ? 'Participant (Masked)' : item.userId}
                                        </Text>
                                        <Text style={styles.selectHint}>Tap to enlarge</Text>
                                    </Pressable>
                                ))}
                        </View>

                        {visibleCameraStreams.length === 0 && (
                            <Text style={styles.placeholder}>Waiting for participants...</Text>
                        )}
                    </>
                );
            })()}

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
                    ✋ {isSecureScreen ? 'Participant (Masked)' : userId}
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
                                    : isSecureScreen
                                        ? 'Participant (Masked)'
                                        : item.userId}
                            </Text>

                            <Text style={styles.messageText}>
                                {isSecureScreen
                                    ? '•••••••• (Hidden in Secure Mode)'
                                    : item.message}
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

            <Pressable
                style={[
                    styles.button,
                    { backgroundColor: isSecureScreen ? '#0f766e' : '#6b7280' }
                ]}
                onPress={() => setIsSecureScreen(prev => !prev)}
            >
                <Text style={styles.buttonText}>
                    {isSecureScreen
                        ? '🔒 Secure Screen: ON'
                        : '🔓 Secure Screen: OFF'}
                </Text>
            </Pressable>

            <Pressable
                style={[
                    styles.button,
                    { backgroundColor: isScreenSharing ? '#dc2626' : '#16a34a' }
                ]}
                onPress={
                    isScreenSharing
                        ? stopScreenSharing
                        : startScreenSharing
                }
            >
                <Text style={styles.buttonText}>
                    {isScreenSharing
                        ? 'Stop Screen Sharing'
                        : 'Start Screen Sharing'}
                </Text>
            </Pressable>

            {/* Audio Recording Control */}
            <View style={styles.recordingContainer}>
                <Pressable
                    style={[
                        styles.button,
                        isRecording ? styles.stopRecordingButton : styles.startRecordingButton,
                        isRecording && styles.recordingActiveGlow,
                    ]}
                    onPress={isRecording ? stopRecording : startRecording}
                >
                    <Text style={styles.buttonText}>
                        {isRecording ? `⏹ Stop Audio Record (${formatDuration(recordingDuration)})` : '⏺ Start Audio Record (WAV)'}
                    </Text>
                </Pressable>

                {recordingPath ? (
                    <Text style={styles.recordingPathText} numberOfLines={1} ellipsizeMode="middle">
                        Saved: {recordingPath}
                    </Text>
                ) : null}
            </View>

            {/* Native Video Recording Control (No Screen Share Popup) */}
            <View style={styles.recordingContainer}>
                <Pressable
                    style={[
                        styles.button,
                        isVideoRecording ? styles.stopRecordingButton : styles.startRecordingButton,
                        isVideoRecording && styles.recordingActiveGlow,
                    ]}
                    onPress={isVideoRecording ? stopVideoRecording : startVideoRecording}
                    disabled={!localStream}
                >
                    <Text style={styles.buttonText}>
                        {isVideoRecording
                            ? `⏹ Stop Video Record (${formatDuration(videoRecordingDuration)})`
                            : '⏺ Start Video Record (MP4)'}
                    </Text>
                </Pressable>

                {videoRecordingPath ? (
                    <Text style={styles.recordingPathText} numberOfLines={1} ellipsizeMode="middle">
                        Saved video: {videoRecordingPath}
                    </Text>
                ) : null}
            </View>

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
    securityBanner: {
        backgroundColor: '#fef2f2',
        borderWidth: 1,
        borderColor: '#dc2626',
        borderRadius: 8,
        padding: 10,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
    },
    securityBannerText: {
        color: '#991b1b',
        fontSize: 12,
        fontWeight: 'bold',
        flex: 1,
    },
    securityDismissText: {
        color: '#dc2626',
        fontSize: 12,
        fontWeight: 'bold',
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
        backgroundColor: '#dc2626',
    },
    stopRecordingButton: {
        backgroundColor: '#111827',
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
    presentationStage: {
        height: 300,
        backgroundColor: '#111',
        borderRadius: 12,
        overflow: 'hidden',
        borderWidth: 2,
        borderColor: '#16a34a',
    },
    stageBadge: {
        position: 'absolute',
        top: 8,
        left: 8,
        color: '#fff',
        backgroundColor: '#16a34acc',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 6,
        fontSize: 12,
        fontWeight: 'bold',
    },
    compactCameraContainer: {
        height: 130,
        width: '48%',
        backgroundColor: '#222',
        borderRadius: 10,
        overflow: 'hidden',
        justifyContent: 'center',
        alignItems: 'center',
    },
    videoPrivacyMask: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: '#0f172a',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 12,
    },
    videoPrivacyMaskText: {
        color: '#f8fafc',
        fontSize: 13,
        fontWeight: 'bold',
        textAlign: 'center',
    },
});