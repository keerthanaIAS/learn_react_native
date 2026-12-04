package com.anonymous.frontend.videorecorder

import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import org.webrtc.VideoFrame
import org.webrtc.VideoSink
import org.webrtc.VideoTrack
import java.io.File
import java.util.concurrent.atomic.AtomicBoolean

class NativeVideoRecorderModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "NativeVideoRecorder"

    private val isRecording = AtomicBoolean(false)
    private var activeTrack: VideoTrack? = null
    private var videoSink: VideoSink? = null
    private var mediaCodec: MediaCodec? = null
    private var mediaMuxer: MediaMuxer? = null
    private var trackIndex = -1
    private var muxerStarted = false
    private var outputFile: File? = null
    private var startTimeNs = 0L
    private var encodedWidth = 0
    private var encodedHeight = 0

    @ReactMethod
    fun startRecording(trackId: String, promise: Promise) {
        if (isRecording.get()) {
            promise.reject("ALREADY_RECORDING", "Video recording is already in progress.")
            return
        }

        try {
            val videoTrack = findVideoTrackById(trackId)
            if (videoTrack == null) {
                promise.reject("TRACK_NOT_FOUND", "Could not find active WebRTC VideoTrack for id: $trackId")
                return
            }

            val file = File(reactApplicationContext.cacheDir, "webrtc_video_${System.currentTimeMillis()}.mp4")
            outputFile = file
            activeTrack = videoTrack
            startTimeNs = 0L
            muxerStarted = false
            trackIndex = -1
            encodedWidth = 0
            encodedHeight = 0
            isRecording.set(true)

            val sink = VideoSink { frame ->
                if (!isRecording.get()) return@VideoSink
                try {
                    encodeFrame(frame)
                } catch (e: Exception) {
                    e.printStackTrace()
                }
            }

            videoSink = sink
            videoTrack.addSink(sink)

            val result = Arguments.createMap().apply {
                putString("path", file.absolutePath)
            }
            promise.resolve(result)
        } catch (e: Exception) {
            cleanup()
            promise.reject("START_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun stopRecording(promise: Promise) {
        if (!isRecording.getAndSet(false)) {
            promise.reject("NOT_RECORDING", "No active video recording.")
            return
        }

        try {
            val filePath = outputFile?.absolutePath
            val durationMs = if (startTimeNs > 0L) (System.nanoTime() - startTimeNs) / 1_000_000L else 0L

            cleanup()

            if (filePath == null || !File(filePath).exists()) {
                promise.reject("NO_FILE", "Recorded MP4 file was not generated.")
                return
            }

            val result = Arguments.createMap().apply {
                putString("path", filePath)
                putDouble("durationMs", durationMs.toDouble())
            }
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("STOP_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun isRecording(promise: Promise) {
        promise.resolve(isRecording.get())
    }

    @Synchronized
    private fun encodeFrame(frame: VideoFrame) {
        val i420 = frame.buffer.toI420() ?: return
        try {
            val width = i420.width
            val height = i420.height

            if (mediaCodec == null) {
                initEncoder(width, height)
            }

            val codec = mediaCodec ?: return
            val inputIndex = codec.dequeueInputBuffer(10_000)
            if (inputIndex >= 0) {
                val inputBuffer = codec.getInputBuffer(inputIndex)
                if (inputBuffer != null) {
                    inputBuffer.clear()
                    fillNV12Buffer(i420, inputBuffer, encodedWidth, encodedHeight)
                    if (startTimeNs == 0L) startTimeNs = System.nanoTime()
                    val ptsUs = (System.nanoTime() - startTimeNs) / 1_000L
                    val size = encodedWidth * encodedHeight * 3 / 2
                    codec.queueInputBuffer(inputIndex, 0, size, ptsUs, 0)
                }
            }

            drainEncoder(false)
        } finally {
            i420.release()
        }
    }

    private fun initEncoder(width: Int, height: Int) {
        // Ensure even dimensions required by H.264 encoders
        encodedWidth = width and 1.inv()
        encodedHeight = height and 1.inv()

        val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, encodedWidth, encodedHeight).apply {
            setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible)
            setInteger(MediaFormat.KEY_BIT_RATE, 2_000_000)
            setInteger(MediaFormat.KEY_FRAME_RATE, 24)
            setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
        }

        val codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
        codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
        codec.start()

        mediaCodec = codec
        mediaMuxer = MediaMuxer(outputFile!!.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
    }

    private fun fillNV12Buffer(i420: VideoFrame.I420Buffer, dst: java.nio.ByteBuffer, width: Int, height: Int) {
        val yBuf = i420.dataY
        val uBuf = i420.dataU
        val vBuf = i420.dataV
        val yStride = i420.strideY
        val uStride = i420.strideU
        val vStride = i420.strideV

        for (row in 0 until height) {
            for (col in 0 until width) {
                dst.put(yBuf.get(row * yStride + col))
            }
        }
        val chromaHeight = height / 2
        val chromaWidth = width / 2
        for (row in 0 until chromaHeight) {
            for (col in 0 until chromaWidth) {
                dst.put(uBuf.get(row * uStride + col))
                dst.put(vBuf.get(row * vStride + col))
            }
        }
    }

    private fun drainEncoder(endOfStream: Boolean) {
        val codec = mediaCodec ?: return
        val muxer = mediaMuxer ?: return
        val bufferInfo = MediaCodec.BufferInfo()

        if (endOfStream) {
            try {
                codec.signalEndOfInputStream()
            } catch (_: Exception) {
            }
        }

        while (true) {
            val status = codec.dequeueOutputBuffer(bufferInfo, 5_000)
            when {
                status == MediaCodec.INFO_TRY_AGAIN_LATER -> break
                status == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                    if (!muxerStarted) {
                        trackIndex = muxer.addTrack(codec.outputFormat)
                        muxer.start()
                        muxerStarted = true
                    }
                }
                status >= 0 -> {
                    val encodedData = codec.getOutputBuffer(status)
                    if (encodedData != null && bufferInfo.size > 0 && muxerStarted) {
                        encodedData.position(bufferInfo.offset)
                        encodedData.limit(bufferInfo.offset + bufferInfo.size)
                        muxer.writeSampleData(trackIndex, encodedData, bufferInfo)
                    }
                    codec.releaseOutputBuffer(status, false)
                    if ((bufferInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) break
                }
            }
        }
    }

    @Synchronized
    private fun cleanup() {
        try {
            videoSink?.let { sink -> activeTrack?.removeSink(sink) }
        } catch (_: Exception) {
        }
        videoSink = null
        activeTrack = null

        try {
            if (mediaCodec != null) {
                drainEncoder(true)
                mediaCodec?.stop()
                mediaCodec?.release()
            }
        } catch (_: Exception) {
        }
        mediaCodec = null

        try {
            if (muxerStarted) {
                mediaMuxer?.stop()
            }
            mediaMuxer?.release()
        } catch (_: Exception) {
        }
        mediaMuxer = null
        muxerStarted = false
    }

    /**
     * Looks up the active org.webrtc.VideoTrack inside react-native-webrtc's WebRTCModule
     * (checks localTracks first, then remote peerConnection tracks).
     */
    private fun findVideoTrackById(trackId: String): VideoTrack? {
        val webrtcModule = reactApplicationContext.getNativeModule("WebRTCModule") ?: return null
        val webrtcModuleClass = webrtcModule.javaClass

        // 1. Search any Map field on WebRTCModule (e.g., localTracks, mLocalTracks)
        findTrackInObjectMaps(webrtcModule, trackId)?.let { return it }

        // 2. Check getUserMediaImpl (newer react-native-webrtc versions store local tracks here)
        for (field in webrtcModuleClass.declaredFields) {
            if (field.name.contains("getUserMedia", ignoreCase = true)) {
                field.isAccessible = true
                val gumImpl = field.get(webrtcModule) ?: continue
                findTrackInObjectMaps(gumImpl, trackId)?.let { return it }
            }
        }

        // 3. Fallback: search remote tracks inside PeerConnectionObservers
        for (field in webrtcModuleClass.declaredFields) {
            if (field.name.contains("PeerConnection", ignoreCase = true)) {
                field.isAccessible = true
                val pcs = field.get(webrtcModule)
                if (pcs is android.util.SparseArray<*>) {
                    for (i in 0 until pcs.size()) {
                        val observer = pcs.valueAt(i) ?: continue
                        findTrackInObjectMaps(observer, trackId)?.let { return it }
                    }
                } else if (pcs is Map<*, *>) {
                    for (observer in pcs.values) {
                        if (observer != null) {
                            findTrackInObjectMaps(observer, trackId)?.let { return it }
                        }
                    }
                }
            }
        }

        return null
    }

    private fun findTrackInObjectMaps(target: Any, trackId: String): VideoTrack? {
        for (field in target.javaClass.declaredFields) {
            try {
                field.isAccessible = true
                val map = field.get(target) as? Map<*, *> ?: continue
                val entry = map[trackId] ?: continue

                if (entry is VideoTrack) return entry

                // Unwrap TrackPrivate / local track wrapper object if needed
                for (innerField in entry.javaClass.declaredFields) {
                    innerField.isAccessible = true
                    val innerVal = innerField.get(entry)
                    if (innerVal is VideoTrack) return innerVal
                }
            } catch (_: Exception) {
            }
        }
        return null
    }

    override fun invalidate() {
        isRecording.set(false)
        cleanup()
        super.invalidate()
    }
}