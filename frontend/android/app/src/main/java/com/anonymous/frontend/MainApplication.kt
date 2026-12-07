package com.anonymous.frontend

import android.app.Application
import android.content.res.Configuration

import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.ReactPackage
import com.facebook.react.ReactHost
import com.facebook.react.common.ReleaseLevel
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint

import com.anonymous.frontend.audiorecorder.NativeAudioRecorderPackage
// import com.anonymous.frontend.restrictscreenshort.ScreenSecurityPackage
import com.anonymous.frontend.videorecorder.NativeVideoRecorderPackage

import com.anonymous.frontend.screenshare.ScreenSharePackage
import com.oney.WebRTCModule.WebRTCModuleOptions

import expo.modules.ApplicationLifecycleDispatcher
import expo.modules.ExpoReactHostFactory

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    ExpoReactHostFactory.getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
          add(NativeAudioRecorderPackage())
         // add(ScreenSecurityPackage()) // <-- screen security
          add(NativeVideoRecorderPackage()) // <-- video recording
          add(ScreenSharePackage()) // <-- screen share
        }
    )
  }

  override fun onCreate() {
    super.onCreate()
    WebRTCModuleOptions.getInstance()
    .enableMediaProjectionService = true
    DefaultNewArchitectureEntryPoint.releaseLevel = try {
      ReleaseLevel.valueOf(BuildConfig.REACT_NATIVE_RELEASE_LEVEL.uppercase())
    } catch (e: IllegalArgumentException) {
      ReleaseLevel.STABLE
    }
    loadReactNative(this)
    ApplicationLifecycleDispatcher.onApplicationCreate(this)
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    ApplicationLifecycleDispatcher.onConfigurationChanged(this, newConfig)
  }
}
