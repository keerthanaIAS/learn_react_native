import AVFoundation
import Foundation

@objc(NativeAudioRecorder)
class NativeAudioRecorder: NSObject {

    private let stateLock = NSLock()
    private var audioRecorder: AVAudioRecorder?
    private var outputURL: URL?
    private var startTimeMs: TimeInterval = 0
    private var activeSampleRate: Int = 44100
    private var recordingActive = false

    @objc
    static func requiresMainQueueSetup() -> Bool {
        return false
    }

    @objc(startRecording:resolver:rejecter:)
    func startRecording(
        _ options: NSDictionary?,
        resolver resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        stateLock.lock()
        let alreadyRecording = recordingActive
        stateLock.unlock()

        if alreadyRecording {
            reject("ALREADY_RECORDING", "Recording is already in progress", nil)
            return
        }

        requestRecordPermission { [weak self] granted in
            guard let self = self else { return }
            if !granted {
                reject("PERMISSION_DENIED", "Microphone permission is required", nil)
                return
            }

            self.stateLock.lock()
            defer { self.stateLock.unlock() }

            if self.recordingActive {
                reject("ALREADY_RECORDING", "Recording is already in progress", nil)
                return
            }

            do {
                let sampleRate = (options?["sampleRate"] as? NSNumber)?.intValue ?? 44100
                let validSampleRate = sampleRate > 0 ? sampleRate : 44100

                let fileURL: URL
                if let customPath = options?["path"] as? String, !customPath.isEmpty {
                    fileURL = URL(fileURLWithPath: customPath)
                } else {
                    fileURL = try self.buildDefaultOutputURL()
                }

                try FileManager.default.createDirectory(
                    at: fileURL.deletingLastPathComponent(),
                    withIntermediateDirectories: true,
                    attributes: nil
                )

                let session = AVAudioSession.sharedInstance()
                try session.setCategory(
                    .playAndRecord,
                    mode: .voiceChat,
                    options: [.defaultToSpeaker, .mixWithOthers]
                )
                try session.setActive(true, options: [])

                let settings: [String: Any] = [
                    AVFormatIDKey: Int(kAudioFormatLinearPCM),
                    AVSampleRateKey: Double(validSampleRate),
                    AVNumberOfChannelsKey: 1,
                    AVLinearPCMBitDepthKey: 16,
                    AVLinearPCMIsBigEndianKey: false,
                    AVLinearPCMIsFloatKey: false
                ]

                let recorder = try AVAudioRecorder(url: fileURL, settings: settings)
                recorder.prepareToRecord()

                guard recorder.record() else {
                    reject("AUDIO_INIT_ERROR", "Failed to start AVAudioRecorder", nil)
                    return
                }

                self.audioRecorder = recorder
                self.outputURL = fileURL
                self.activeSampleRate = validSampleRate
                self.startTimeMs = Date().timeIntervalSince1970 * 1000.0
                self.recordingActive = true

                resolve(["path": fileURL.path])
            } catch {
                self.cleanupLocked()
                reject("START_RECORDING_ERROR", error.localizedDescription, error)
            }
        }
    }

    @objc(stopRecording:rejecter:)
    func stopRecording(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        stateLock.lock()
        guard recordingActive, let recorder = audioRecorder, let fileURL = outputURL else {
            stateLock.unlock()
            reject("NOT_RECORDING", "No active recording in progress", nil)
            return
        }

        recorder.stop()
        let durationMs = max(0, (Date().timeIntervalSince1970 * 1000.0) - startTimeMs)
        let sampleRate = activeSampleRate
        cleanupLocked()
        stateLock.unlock()

        let attributes = try? FileManager.default.attributesOfItem(atPath: fileURL.path)
        let fileSize = (attributes?[.size] as? NSNumber)?.doubleValue ?? 0

        if !FileManager.default.fileExists(atPath: fileURL.path) || fileSize == 0 {
            reject("NO_FILE", "Recorded WAV file was not saved", nil)
            return
        }

        resolve([
            "path": fileURL.path,
            "sizeBytes": fileSize,
            "durationMs": durationMs,
            "sampleRate": sampleRate
        ])
    }

    @objc(isRecording:rejecter:)
    func isRecording(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        stateLock.lock()
        let active = recordingActive
        stateLock.unlock()
        resolve(active)
    }

    private func requestRecordPermission(_ completion: @escaping (Bool) -> Void) {
        if #available(iOS 17.0, *) {
            switch AVAudioApplication.shared.recordPermission {
            case .granted:
                completion(true)
            case .denied:
                completion(false)
            case .undetermined:
                AVAudioApplication.requestRecordPermission { granted in
                    completion(granted)
                }
            @unknown default:
                completion(false)
            }
        } else {
            let session = AVAudioSession.sharedInstance()
            switch session.recordPermission {
            case .granted:
                completion(true)
            case .denied:
                completion(false)
            case .undetermined:
                session.requestRecordPermission { granted in
                    completion(granted)
                }
            @unknown default:
                completion(false)
            }
        }
    }

    private func buildDefaultOutputURL() throws -> URL {
        let baseDir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        let dir = baseDir.appendingPathComponent("native_recordings", isDirectory: true)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true, attributes: nil)
        let fileName = "native_recording_\(Int(Date().timeIntervalSince1970 * 1000)).wav"
        return dir.appendingPathComponent(fileName)
    }

    private func cleanupLocked() {
        audioRecorder = nil
        outputURL = nil
        recordingActive = false
    }
}
