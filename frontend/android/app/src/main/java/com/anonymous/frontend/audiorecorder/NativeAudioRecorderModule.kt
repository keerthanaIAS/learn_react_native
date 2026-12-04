package com.anonymous.frontend.audiorecorder

import android.Manifest
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.util.Log
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.io.RandomAccessFile
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

/**
 * Custom Kotlin native module that records microphone audio directly using Android's
 * AudioRecord API and writes a standard 16-bit PCM WAV file without third-party recorder packages.
 */
class NativeAudioRecorderModule(
    reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

    private val isRecording = AtomicBoolean(false)
    private val outputPath = AtomicReference<String?>(null)
    private val stateLock = Any()

    private var audioRecord: AudioRecord? = null
    private var recordingThread: Thread? = null
    private var fileOutputStream: FileOutputStream? = null
    private var recordingStartTimeMs: Long = 0L
    private var activeSampleRate: Int = DEFAULT_SAMPLE_RATE

    override fun getName(): String = "NativeAudioRecorder"

    @ReactMethod
    fun startRecording(options: ReadableMap?, promise: Promise) {
        if (isRecording.get()) {
            promise.reject("ALREADY_RECORDING", "Recording is already in progress")
            return
        }

        if (!hasAudioPermission()) {
            promise.reject("PERMISSION_DENIED", "RECORD_AUDIO permission is required")
            return
        }

        synchronized(stateLock) {
            if (isRecording.get()) {
                promise.reject("ALREADY_RECORDING", "Recording is already in progress")
                return
            }

            var localStream: FileOutputStream? = null
            var localRecorder: AudioRecord? = null
            var targetFile: File? = null

            try {
                val sampleRate = if (options != null && options.hasKey("sampleRate")) {
                    options.getInt("sampleRate").takeIf { it > 0 } ?: DEFAULT_SAMPLE_RATE
                } else {
                    DEFAULT_SAMPLE_RATE
                }

                val audioSource = when (options?.getString("audioSource")?.lowercase()) {
                    "voice_communication" -> MediaRecorder.AudioSource.VOICE_COMMUNICATION
                    else -> MediaRecorder.AudioSource.MIC
                }

                val minBufferSize = AudioRecord.getMinBufferSize(
                    sampleRate,
                    AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT
                )
                if (minBufferSize <= 0) {
                    promise.reject("AUDIO_CONFIG_ERROR", "Unsupported audio configuration (minBufferSize=$minBufferSize)")
                    return
                }

                val bufferSize = maxOf(minBufferSize * 2, MIN_BUFFER_BYTES)
                val path = options?.getString("path")?.takeIf { it.isNotBlank() }
                    ?: buildDefaultOutputPath()

                targetFile = File(path)
                targetFile.parentFile?.mkdirs()

                localStream = FileOutputStream(targetFile)
                writeWavHeader(localStream, sampleRate, BITS_PER_SAMPLE, CHANNELS)

                localRecorder = AudioRecord(
                    audioSource,
                    sampleRate,
                    AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT,
                    bufferSize
                )

                if (localRecorder.state != AudioRecord.STATE_INITIALIZED) {
                    throw IllegalStateException("AudioRecord failed to initialize")
                }

                activeSampleRate = sampleRate
                outputPath.set(path)
                fileOutputStream = localStream
                audioRecord = localRecorder
                recordingStartTimeMs = System.currentTimeMillis()
                isRecording.set(true)

                localRecorder.startRecording()

                val streamForThread = localStream
                val recorderForThread = localRecorder
                recordingThread = Thread({
                    val buffer = ByteArray(bufferSize)
                    while (isRecording.get()) {
                        val bytesRead = recorderForThread.read(buffer, 0, buffer.size)
                        if (bytesRead > 0) {
                            try {
                                streamForThread.write(buffer, 0, bytesRead)
                            } catch (e: IOException) {
                                Log.e(TAG, "Failed writing PCM audio chunk", e)
                                break
                            }
                        } else if (bytesRead < 0) {
                            Log.w(TAG, "AudioRecord.read returned error code: $bytesRead")
                            break
                        }
                    }
                }, "NativeAudioRecorderThread").apply {
                    start()
                }

                promise.resolve(
                    Arguments.createMap().apply {
                        putString("path", path)
                    }
                )
            } catch (e: Exception) {
                isRecording.set(false)
                try {
                    localRecorder?.release()
                } catch (_: Exception) {
                }
                try {
                    localStream?.close()
                } catch (_: Exception) {
                }
                if (targetFile != null && targetFile.exists()) {
                    targetFile.delete()
                }
                audioRecord = null
                fileOutputStream = null
                recordingThread = null
                outputPath.set(null)

                promise.reject("START_RECORDING_ERROR", e.message ?: "Failed to start recording", e)
            }
        }
    }

    @ReactMethod
    fun stopRecording(promise: Promise) {
        if (!isRecording.get()) {
            promise.reject("NOT_RECORDING", "No active recording in progress")
            return
        }

        // Stop, join the reader thread, and finalize the WAV header off the bridge thread.
        Thread({
            synchronized(stateLock) {
                if (!isRecording.get()) {
                    promise.reject("NOT_RECORDING", "No active recording in progress")
                    return@synchronized
                }

                try {
                    isRecording.set(false)

                    val recorder = audioRecord
                    audioRecord = null
                    if (recorder != null) {
                        try {
                            if (recorder.recordingState == AudioRecord.RECORDSTATE_RECORDING) {
                                recorder.stop()
                            }
                        } catch (e: IllegalStateException) {
                            Log.w(TAG, "AudioRecord.stop failed", e)
                        }
                        recorder.release()
                    }

                    val thread = recordingThread
                    recordingThread = null
                    thread?.join(THREAD_JOIN_TIMEOUT_MS)

                    val stream = fileOutputStream
                    fileOutputStream = null
                    try {
                        stream?.flush()
                        stream?.close()
                    } catch (e: IOException) {
                        Log.w(TAG, "Error closing output stream", e)
                    }

                    val path = outputPath.getAndSet(null)
                    if (path == null) {
                        promise.reject("NO_OUTPUT_PATH", "No output path available")
                        return@synchronized
                    }

                    val file = File(path)
                    updateWavHeader(file)
                    val durationMs = (System.currentTimeMillis() - recordingStartTimeMs).coerceAtLeast(0L)

                    promise.resolve(
                        Arguments.createMap().apply {
                            putString("path", path)
                            putDouble("sizeBytes", file.length().toDouble())
                            putDouble("durationMs", durationMs.toDouble())
                            putInt("sampleRate", activeSampleRate)
                        }
                    )
                } catch (e: Exception) {
                    promise.reject("STOP_RECORDING_ERROR", e.message ?: "Failed to stop recording", e)
                }
            }
        }, "NativeAudioRecorderStopThread").start()
    }

    @ReactMethod
    fun isRecording(promise: Promise) {
        promise.resolve(isRecording.get())
    }

    override fun invalidate() {
        super.invalidate()
        synchronized(stateLock) {
            if (!isRecording.getAndSet(false)) {
                return
            }
            try {
                audioRecord?.stop()
            } catch (_: Exception) {
            }
            try {
                audioRecord?.release()
            } catch (_: Exception) {
            }
            audioRecord = null

            try {
                recordingThread?.join(1000)
            } catch (_: InterruptedException) {
            }
            recordingThread = null

            try {
                fileOutputStream?.close()
            } catch (_: IOException) {
            }
            fileOutputStream = null
            outputPath.set(null)
        }
    }

    private fun hasAudioPermission(): Boolean {
        return ContextCompat.checkSelfPermission(
            reactApplicationContext,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
    }

    private fun buildDefaultOutputPath(): String {
        val dir = File(reactApplicationContext.filesDir, "native_recordings")
        if (!dir.exists()) {
            dir.mkdirs()
        }
        return File(dir, "native_recording_${System.currentTimeMillis()}.wav").absolutePath
    }

    private fun writeWavHeader(
        outputStream: FileOutputStream,
        sampleRate: Int,
        bitsPerSample: Int,
        channels: Int
    ) {
        val byteRate = sampleRate * channels * bitsPerSample / 8
        val blockAlign = channels * bitsPerSample / 8

        outputStream.write("RIFF".toByteArray(Charsets.US_ASCII))
        outputStream.write(intToLittleEndian(0))
        outputStream.write("WAVE".toByteArray(Charsets.US_ASCII))
        outputStream.write("fmt ".toByteArray(Charsets.US_ASCII))
        outputStream.write(intToLittleEndian(16))
        outputStream.write(shortToLittleEndian(1))
        outputStream.write(shortToLittleEndian(channels.toShort()))
        outputStream.write(intToLittleEndian(sampleRate))
        outputStream.write(intToLittleEndian(byteRate))
        outputStream.write(shortToLittleEndian(blockAlign.toShort()))
        outputStream.write(shortToLittleEndian(bitsPerSample.toShort()))
        outputStream.write("data".toByteArray(Charsets.US_ASCII))
        outputStream.write(intToLittleEndian(0))
    }

    private fun updateWavHeader(file: File) {
        if (!file.exists() || file.length() < WAV_HEADER_SIZE) {
            return
        }
        val totalBytes = file.length()
        val riffChunkSize = (totalBytes - 8L).coerceAtMost(Int.MAX_VALUE.toLong()).toInt()
        val dataChunkSize = (totalBytes - WAV_HEADER_SIZE).coerceAtMost(Int.MAX_VALUE.toLong()).toInt()

        RandomAccessFile(file, "rw").use { raf ->
            raf.seek(4)
            raf.write(intToLittleEndian(riffChunkSize))
            raf.seek(40)
            raf.write(intToLittleEndian(dataChunkSize))
        }
    }

    private fun intToLittleEndian(value: Int): ByteArray = byteArrayOf(
        (value and 0xFF).toByte(),
        ((value shr 8) and 0xFF).toByte(),
        ((value shr 16) and 0xFF).toByte(),
        ((value shr 24) and 0xFF).toByte()
    )

    private fun shortToLittleEndian(value: Short): ByteArray = byteArrayOf(
        (value.toInt() and 0xFF).toByte(),
        ((value.toInt() shr 8) and 0xFF).toByte()
    )

    companion object {
        private const val TAG = "NativeAudioRecorder"
        private const val DEFAULT_SAMPLE_RATE = 44100
        private const val BITS_PER_SAMPLE = 16
        private const val CHANNELS = 1
        private const val WAV_HEADER_SIZE = 44L
        private const val MIN_BUFFER_BYTES = 4096
        private const val THREAD_JOIN_TIMEOUT_MS = 3000L
    }
}
