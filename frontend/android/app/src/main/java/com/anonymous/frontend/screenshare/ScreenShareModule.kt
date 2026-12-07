package com.anonymous.frontend.screenshare

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.Promise
import com.oney.WebRTCModule.WebRTCModuleOptions

class ScreenShareModule(
    reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "ScreenShare"

    @ReactMethod
    fun enableScreenShareService(promise: Promise) {
        try {
            WebRTCModuleOptions.getInstance()
                .enableMediaProjectionService = true

            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject(
                "SCREEN_SHARE_ERROR",
                error.message,
                error
            )
        }
    }
}