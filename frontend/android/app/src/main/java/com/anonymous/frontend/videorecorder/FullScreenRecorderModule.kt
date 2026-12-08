package com.anonymous.frontend.videorecorder

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.MediaRecorder
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.util.DisplayMetrics
import android.view.WindowManager
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File

class FullScreenRecorderModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "FullScreenRecorder"

    companion object {
        private const val REQUEST_MEDIA_PROJECTION = 9102
    }

    private var mediaProjectionManager: MediaProjectionManager? =
        reactContext.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as? MediaProjectionManager
    private var mediaProjection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var mediaRecorder: MediaRecorder? = null
    private var outputFile: File? = null
    private var pendingPromise: Promise? = null
    private var isRecordingActive = false
    private var startTimeMs = 0L

    private val activityEventListener: ActivityEventListener = object : BaseActivityEventListener() {
        override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode != REQUEST_MEDIA_PROJECTION) return
            val promise = pendingPromise
            pendingPromise = null

            if (resultCode != Activity.RESULT_OK || data == null) {
                promise?.reject("PERMISSION_DENIED", "Screen recording permission was denied.")
                return
            }

            // Start the mediaProjection foreground service AFTER consent is granted
            val serviceIntent = Intent(reactApplicationContext, ScreenRecordForegroundService::class.java).apply {
                action = ScreenRecordForegroundService.ACTION_START
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                reactApplicationContext.startForegroundService(serviceIntent)
            } else {
                reactApplicationContext.startService(serviceIntent)
            }

            // Wait briefly on background thread until onStartCommand calls startForeground()
            Thread {
                try {
                    var waitedMs = 0
                    while (!ScreenRecordForegroundService.isRunning && waitedMs < 2000) {
                        Thread.sleep(25)
                        waitedMs += 25
                    }
                    startVirtualDisplayRecording(resultCode, data)
                    val result = Arguments.createMap().apply {
                        putString("path", outputFile?.absolutePath ?: "")
                    }
                    promise?.resolve(result)
                } catch (e: Exception) {
                    cleanup()
                    promise?.reject("START_ERROR", e.message, e)
                }
            }.start()
        }
    }

    init {
        reactContext.addActivityEventListener(activityEventListener)
    }

    @ReactMethod
    fun startRecording(promise: Promise) {
        if (isRecordingActive) {
            promise.reject("ALREADY_RECORDING", "Screen recording is already in progress.")
            return
        }
        val activity = reactApplicationContext.currentActivity
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "Current activity is null.")
            return
        }
        val manager = mediaProjectionManager
        if (manager == null) {
            promise.reject("UNAVAILABLE", "MediaProjectionManager is unavailable.")
            return
        }

        pendingPromise = promise
        activity.startActivityForResult(manager.createScreenCaptureIntent(), REQUEST_MEDIA_PROJECTION)
    }

    private fun startVirtualDisplayRecording(resultCode: Int, data: Intent) {
        val windowManager = reactApplicationContext.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        val metrics = DisplayMetrics()
        @Suppress("DEPRECATION")
        windowManager.defaultDisplay.getRealMetrics(metrics)

        // Cap at 720x1280 with even dimensions so both emulators and real devices encode cleanly
        val rawW = metrics.widthPixels.coerceAtMost(720)
        val rawH = metrics.heightPixels.coerceAtMost(1280)
        val width = rawW and 1.inv()
        val height = rawH and 1.inv()
        val density = metrics.densityDpi

        val file = File(reactApplicationContext.cacheDir, "full_screen_${System.currentTimeMillis()}.mp4")
        outputFile = file

        val recorder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            MediaRecorder(reactApplicationContext)
        } else {
            @Suppress("DEPRECATION")
            MediaRecorder()
        }

        recorder.apply {
            setAudioSource(MediaRecorder.AudioSource.MIC)
            setVideoSource(MediaRecorder.VideoSource.SURFACE)
            setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            setOutputFile(file.absolutePath)
            setVideoSize(width, height)
            setVideoEncoder(MediaRecorder.VideoEncoder.H264)
            setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            setVideoEncodingBitRate(2_500_000)
            setVideoFrameRate(24)
            prepare()
        }

        val projection = mediaProjectionManager?.getMediaProjection(resultCode, data)
            ?: throw IllegalStateException("Failed to obtain MediaProjection.")

        projection.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() {
                cleanup()
            }
        }, null)

        val display = projection.createVirtualDisplay(
            "FullScreenRecorder",
            width,
            height,
            density,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            recorder.surface,
            null,
            null
        )

        recorder.start()
        mediaRecorder = recorder
        mediaProjection = projection
        virtualDisplay = display
        isRecordingActive = true
        startTimeMs = System.currentTimeMillis()
    }

    @ReactMethod
    fun stopRecording(promise: Promise) {
        if (!isRecordingActive) {
            promise.reject("NOT_RECORDING", "No active screen recording.")
            return
        }

        val path = outputFile?.absolutePath
        val durationMs = System.currentTimeMillis() - startTimeMs
        cleanup()

        val file = if (path != null) File(path) else null
        if (file == null || !file.exists() || file.length() == 0L) {
            promise.reject("NO_FILE", "Screen recording MP4 was not saved.")
            return
        }

        val result = Arguments.createMap().apply {
            putString("path", path)
            putDouble("durationMs", durationMs.toDouble())
        }
        promise.resolve(result)
    }

    @ReactMethod
    fun isRecording(promise: Promise) {
        promise.resolve(isRecordingActive)
    }

    private fun cleanup() {
        isRecordingActive = false
        try {
            mediaRecorder?.stop()
        } catch (_: Exception) {
        }
        try {
            mediaRecorder?.release()
        } catch (_: Exception) {
        }
        mediaRecorder = null

        try {
            virtualDisplay?.release()
        } catch (_: Exception) {
        }
        virtualDisplay = null

        try {
            mediaProjection?.stop()
        } catch (_: Exception) {
        }
        mediaProjection = null

        try {
            val stopIntent = Intent(reactApplicationContext, ScreenRecordForegroundService::class.java)
            reactApplicationContext.stopService(stopIntent)
        } catch (_: Exception) {
        }
    }
}