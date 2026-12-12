package com.chaupal.app

import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.SoundPool
import android.os.Build
import com.chaupal.app.specs.NativeChaupalSpec
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import java.security.SecureRandom
import java.util.concurrent.ConcurrentHashMap

/**
 * The app's own native module (spec: src/core/native/NativeChaupal.ts).
 * - Sound effects play through SoundPool for low latency on cheap phones.
 * - The background tune loops through MediaPlayer and pauses while the app is in the background.
 * - Crash reports written by [CrashCapture] are handed to JavaScript, which uploads them.
 * - Offline dice seeds come from [SecureRandom] (React Native has no crypto.getRandomValues).
 */
class ChaupalNativeModule(context: ReactApplicationContext) :
    NativeChaupalSpec(context), LifecycleEventListener {

  private val attributes =
      AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_GAME)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build()
  private val pool = SoundPool.Builder().setMaxStreams(MAX_STREAMS).setAudioAttributes(attributes).build()
  private val soundIds = ConcurrentHashMap<String, Int>()
  private val readyIds = ConcurrentHashMap.newKeySet<Int>()
  private var music: MediaPlayer? = null
  private var musicName: String? = null
  private var musicWanted = false

  init {
    pool.setOnLoadCompleteListener { _, id, status -> if (status == 0) readyIds.add(id) }
    context.addLifecycleEventListener(this)
  }

  override fun getName(): String = NAME

  override fun getTypedExportedConstants(): Map<String, Any> {
    val context = reactApplicationContext
    val info = context.packageManager.getPackageInfo(context.packageName, 0)
    @Suppress("DEPRECATION")
    val build = if (Build.VERSION.SDK_INT >= 28) info.longVersionCode else info.versionCode.toLong()
    return mapOf(
        "appVersion" to (info.versionName ?: "unknown"),
        "buildNumber" to build.toString(),
        "device" to "${Build.MANUFACTURER} ${Build.MODEL}".take(80),
        "osVersion" to Build.VERSION.RELEASE,
        "defaultServer" to BuildConfig.CHAUPAL_SERVER,
    )
  }

  /** Only names of bundled raw resources are accepted (no paths, no lookups of other types). */
  private fun rawId(name: String): Int {
    if (!SAFE_NAME.matches(name)) return 0
    val context = reactApplicationContext
    @Suppress("DiscouragedApi")
    return context.resources.getIdentifier(name, "raw", context.packageName)
  }

  override fun preloadSounds(names: ReadableArray) {
    for (i in 0 until names.size()) {
      val name = names.getString(i) ?: continue
      if (soundIds.containsKey(name)) continue
      val raw = rawId(name)
      if (raw != 0) soundIds[name] = pool.load(reactApplicationContext, raw, 1)
    }
  }

  override fun playSound(name: String, volume: Double) {
    val id = soundIds[name] ?: return
    if (id !in readyIds) return
    val v = volume.toFloat().coerceIn(0f, 1f)
    pool.play(id, v, v, 1, 0, 1f)
  }

  @Synchronized
  override fun playMusic(name: String, volume: Double) {
    musicWanted = true
    val v = volume.toFloat().coerceIn(0f, 1f)
    val current = music
    if (current != null && musicName == name) {
      current.setVolume(v, v)
      if (!current.isPlaying) current.start()
      return
    }
    releaseMusic()
    val raw = rawId(name)
    if (raw == 0) return
    music =
        MediaPlayer.create(reactApplicationContext, raw, attributes, 0)?.apply {
          isLooping = true
          setVolume(v, v)
          start()
        }
    musicName = name
  }

  @Synchronized
  override fun stopMusic() {
    musicWanted = false
    releaseMusic()
  }

  override fun takeCrashReports(promise: Promise) {
    try {
      promise.resolve(CrashCapture.take(reactApplicationContext))
    } catch (e: Exception) {
      promise.resolve("[]")
    }
  }

  override fun randomHex(bytes: Double): String {
    val count = bytes.toInt().coerceIn(1, MAX_RANDOM_BYTES)
    val buffer = ByteArray(count)
    random.nextBytes(buffer)
    return buffer.joinToString("") { "%02x".format(it.toInt() and 0xff) }
  }

  @Synchronized
  override fun onHostPause() {
    music?.takeIf { it.isPlaying }?.pause()
  }

  @Synchronized
  override fun onHostResume() {
    if (musicWanted) music?.start()
  }

  override fun onHostDestroy() {
    stopMusic()
  }

  override fun invalidate() {
    stopMusic()
    pool.release()
    reactApplicationContext.removeLifecycleEventListener(this)
    super.invalidate()
  }

  private fun releaseMusic() {
    music?.release()
    music = null
    musicName = null
  }

  companion object {
    const val NAME = "ChaupalNative"
    private const val MAX_STREAMS = 6
    private const val MAX_RANDOM_BYTES = 64
    private val random = SecureRandom()
    private val SAFE_NAME = Regex("^[a-z][a-z0-9_]{0,40}$")
  }
}
