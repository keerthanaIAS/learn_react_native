import AVFoundation
import Foundation
import ReplayKit
import UIKit

@objc(FullScreenRecorder)
class FullScreenRecorder: NSObject {

    private let writerQueue = DispatchQueue(label: "com.anonymous.frontend.FullScreenRecorder")
    private var assetWriter: AVAssetWriter?
    private var videoInput: AVAssetWriterInput?
    private var audioInput: AVAssetWriterInput?
    private var pixelBufferAdaptor: AVAssetWriterInputPixelBufferAdaptor?
    private var simulatorTimer: DispatchSourceTimer?
    private var outputURL: URL?
    private var sessionStarted = false
    private var isRecordingActive = false
    private var startTimeMs: TimeInterval = 0
    private var targetWidth: Int = 720
    private var targetHeight: Int = 1280

    @objc
    static func requiresMainQueueSetup() -> Bool {
        return false
    }

    @objc(startRecording:rejecter:)
    func startRecording(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        writerQueue.async { [weak self] in
            guard let self = self else { return }
            if self.isRecordingActive {
                reject("ALREADY_RECORDING", "Screen recording is already in progress.", nil)
                return
            }

            DispatchQueue.main.async {
                let bounds = self.currentScreenBounds()
                let scale = UIScreen.main.scale
                let rawW = min(Int(bounds.width * scale), 720)
                let rawH = min(Int(bounds.height * scale), 1280)
                let evenW = max(2, rawW & ~1)
                let evenH = max(2, rawH & ~1)

                self.writerQueue.async {
                    do {
                        let baseDir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first
                            ?? FileManager.default.temporaryDirectory
                        let dir = baseDir.appendingPathComponent("native_recordings", isDirectory: true)
                        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true, attributes: nil)

                        let fileURL = dir.appendingPathComponent("full_screen_\(Int(Date().timeIntervalSince1970 * 1000)).mp4")
                        if FileManager.default.fileExists(atPath: fileURL.path) {
                            try FileManager.default.removeItem(at: fileURL)
                        }

                        let writer = try AVAssetWriter(outputURL: fileURL, fileType: .mp4)

                        let videoSettings: [String: Any] = [
                            AVVideoCodecKey: AVVideoCodecType.h264,
                            AVVideoWidthKey: evenW,
                            AVVideoHeightKey: evenH,
                            AVVideoCompressionPropertiesKey: [
                                AVVideoAverageBitRateKey: 2_500_000,
                                AVVideoExpectedSourceFrameRateKey: 24,
                                AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel
                            ]
                        ]
                        let vInput = AVAssetWriterInput(mediaType: .video, outputSettings: videoSettings)
                        vInput.expectsMediaDataInRealTime = true

                        if writer.canAdd(vInput) {
                            writer.add(vInput)
                        }

                        self.targetWidth = evenW
                        self.targetHeight = evenH
                        self.assetWriter = writer
                        self.videoInput = vInput
                        self.outputURL = fileURL
                        self.sessionStarted = false
                        self.isRecordingActive = true
                        self.startTimeMs = Date().timeIntervalSince1970 * 1000.0

                        #if targetEnvironment(simulator)
                        // iOS Simulator does not emit RPScreenRecorder sampleBuffers; capture UIWindow frames directly
                        let sourcePixelBufferAttributes: [String: Any] = [
                            kCVPixelBufferPixelFormatTypeKey as String: Int(kCVPixelFormatType_32ARGB),
                            kCVPixelBufferWidthKey as String: evenW,
                            kCVPixelBufferHeightKey as String: evenH
                        ]
                        self.pixelBufferAdaptor = AVAssetWriterInputPixelBufferAdaptor(
                            assetWriterInput: vInput,
                            sourcePixelBufferAttributes: sourcePixelBufferAttributes
                        )
                        writer.startWriting()
                        writer.startSession(atSourceTime: .zero)
                        self.sessionStarted = true
                        self.startSimulatorFrameLoop(width: evenW, height: evenH)
                        resolve(["path": fileURL.path])
                        #else
                        let recorder = RPScreenRecorder.shared()
                        guard recorder.isAvailable else {
                            self.cleanupLocked()
                            reject("UNAVAILABLE", "ReplayKit screen recording is unavailable.", nil)
                            return
                        }

                        let audioSettings: [String: Any] = [
                            AVFormatIDKey: kAudioFormatMPEG4AAC,
                            AVNumberOfChannelsKey: 1,
                            AVSampleRateKey: 44100,
                            AVEncoderBitRateKey: 128_000
                        ]
                        let aInput = AVAssetWriterInput(mediaType: .audio, outputSettings: audioSettings)
                        aInput.expectsMediaDataInRealTime = true
                        if writer.canAdd(aInput) {
                            writer.add(aInput)
                        }
                        self.audioInput = aInput

                        recorder.isMicrophoneEnabled = true
                        recorder.startCapture(handler: { [weak self] sampleBuffer, bufferType, error in
                            guard let self = self, error == nil else { return }
                            self.handleSampleBuffer(sampleBuffer, type: bufferType)
                        }, completionHandler: { [weak self] error in
                            guard let self = self else { return }
                            if let error = error {
                                self.writerQueue.async { self.cleanupLocked() }
                                reject("START_ERROR", error.localizedDescription, error)
                            } else {
                                resolve(["path": fileURL.path])
                            }
                        })
                        #endif
                    } catch {
                        self.cleanupLocked()
                        reject("START_ERROR", error.localizedDescription, error)
                    }
                }
            }
        }
    }

    @objc(stopRecording:rejecter:)
    func stopRecording(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        writerQueue.async { [weak self] in
            guard let self = self else { return }
            guard self.isRecordingActive else {
                reject("NOT_RECORDING", "No active screen recording.", nil)
                return
            }

            let fileURL = self.outputURL
            let durationMs = max(0, (Date().timeIntervalSince1970 * 1000.0) - self.startTimeMs)
            self.isRecordingActive = false

            #if targetEnvironment(simulator)
            self.simulatorTimer?.cancel()
            self.simulatorTimer = nil
            self.finalizeWriter(fileURL: fileURL, durationMs: durationMs, resolve: resolve, reject: reject)
            #else
            RPScreenRecorder.shared().stopCapture { [weak self] _ in
                guard let self = self else { return }
                self.writerQueue.async {
                    self.finalizeWriter(fileURL: fileURL, durationMs: durationMs, resolve: resolve, reject: reject)
                }
            }
            #endif
        }
    }

    @objc(isRecording:rejecter:)
    func isRecording(
        _ resolve: @escaping RCTPromiseResolveBlock,
        rejecter reject: @escaping RCTPromiseRejectBlock
    ) {
        writerQueue.async { [weak self] in
            resolve(self?.isRecordingActive ?? false)
        }
    }

    private func finalizeWriter(
        fileURL: URL?,
        durationMs: TimeInterval,
        resolve: @escaping RCTPromiseResolveBlock,
        reject: @escaping RCTPromiseRejectBlock
    ) {
        guard let writer = self.assetWriter, let url = fileURL else {
            self.cleanupLocked()
            reject("NO_FILE", "Screen recording MP4 was not initialized.", nil)
            return
        }

        if self.sessionStarted && writer.status == .writing {
            self.videoInput?.markAsFinished()
            self.audioInput?.markAsFinished()
            writer.finishWriting {
                let status = writer.status
                let writerError = writer.error
                self.writerQueue.async { self.cleanupLocked() }

                let attrs = try? FileManager.default.attributesOfItem(atPath: url.path)
                let size = (attrs?[.size] as? NSNumber)?.int64Value ?? 0
                if status == .completed, FileManager.default.fileExists(atPath: url.path), size > 0 {
                    resolve(["path": url.path, "durationMs": durationMs])
                } else {
                    reject("NO_FILE", writerError?.localizedDescription ?? "Screen recording MP4 was not saved.", writerError)
                }
            }
        } else {
            self.cleanupLocked()
            reject("NO_FILE", "No video frames were captured.", nil)
        }
    }

    #if targetEnvironment(simulator)
    private func startSimulatorFrameLoop(width: Int, height: Int) {
        let startDate = Date()
        let timer = DispatchSource.makeTimerSource(queue: DispatchQueue.main)
        timer.schedule(deadline: .now(), repeating: .milliseconds(66)) // ~15 fps
        timer.setEventHandler { [weak self] in
            guard let self = self, self.isRecordingActive else { return }
            guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first,
                  let window = scene.windows.first(where: { $0.isKeyWindow }) ?? scene.windows.first else { return }

            let format = UIGraphicsImageRendererFormat()
            format.scale = 1.0
            let renderer = UIGraphicsImageRenderer(size: CGSize(width: width, height: height), format: format)
            let image = renderer.image { _ in
                window.drawHierarchy(in: CGRect(x: 0, y: 0, width: width, height: height), afterScreenUpdates: false)
            }

            let elapsed = Date().timeIntervalSince(startDate)
            let pts = CMTime(seconds: elapsed, preferredTimescale: 600)

            self.writerQueue.async {
                guard self.isRecordingActive,
                      let vInput = self.videoInput,
                      vInput.isReadyForMoreMediaData,
                      let adaptor = self.pixelBufferAdaptor,
                      let buffer = self.pixelBuffer(from: image, width: width, height: height) else { return }
                adaptor.append(buffer, withPresentationTime: pts)
            }
        }
        self.simulatorTimer = timer
        timer.resume()
    }

    private func pixelBuffer(from image: UIImage, width: Int, height: Int) -> CVPixelBuffer? {
        var pb: CVPixelBuffer?
        let attrs: [String: Any] = [
            kCVPixelBufferCGImageCompatibilityKey as String: true,
            kCVPixelBufferCGBitmapContextCompatibilityKey as String: true
        ]
        CVPixelBufferCreate(kCFAllocatorDefault, width, height, kCVPixelFormatType_32ARGB, attrs as CFDictionary, &pb)
        guard let pixelBuffer = pb, let cgImage = image.cgImage else { return nil }

        CVPixelBufferLockBaseAddress(pixelBuffer, [])
        defer { CVPixelBufferUnlockBaseAddress(pixelBuffer, []) }

        guard let context = CGContext(
            data: CVPixelBufferGetBaseAddress(pixelBuffer),
            width: width,
            height: height,
            bitsPerComponent: 8,
            bytesPerRow: CVPixelBufferGetBytesPerRow(pixelBuffer),
            space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue
        ) else { return nil }

        context.draw(cgImage, in: CGRect(x: 0, y: 0, width: width, height: height))
        return pixelBuffer
    }
    #endif

    private func handleSampleBuffer(_ sampleBuffer: CMSampleBuffer, type: RPSampleBufferType) {
        guard CMSampleBufferDataIsReady(sampleBuffer) else { return }

        writerQueue.async { [weak self] in
            guard let self = self,
                  self.isRecordingActive,
                  let writer = self.assetWriter else { return }

            if writer.status == .unknown {
                guard type == .video else { return }
                let startPts = CMSampleBufferGetPresentationTimeStamp(sampleBuffer)
                writer.startWriting()
                writer.startSession(atSourceTime: startPts)
                self.sessionStarted = true
            }

            guard self.sessionStarted, writer.status == .writing else { return }

            switch type {
            case .video:
                if let vInput = self.videoInput, vInput.isReadyForMoreMediaData {
                    vInput.append(sampleBuffer)
                }
            case .audioMic:
                if let aInput = self.audioInput, aInput.isReadyForMoreMediaData {
                    aInput.append(sampleBuffer)
                }
            case .audioApp:
                break
            @unknown default:
                break
            }
        }
    }

    private func currentScreenBounds() -> CGRect {
        let activeScene = UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .first { $0.activationState == .foregroundActive }
        return activeScene?.screen.bounds ?? UIScreen.main.bounds
    }

    private func cleanupLocked() {
        simulatorTimer?.cancel()
        simulatorTimer = nil
        pixelBufferAdaptor = nil
        assetWriter = nil
        videoInput = nil
        audioInput = nil
        outputURL = nil
        sessionStarted = false
        isRecordingActive = false
    }
}