package com.chaupal.app

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // The app's own TurboModule: sounds, music and crash reports.
          add(ChaupalPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    CrashCapture.install(this)
    loadReactNative(this)
  }
}
