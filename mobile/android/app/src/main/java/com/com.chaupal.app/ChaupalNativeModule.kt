package com.chaupal.app

import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.SoundPool
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import com.chaupal.app.specs.NativeChaupalSpec
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import java.security.SecureRandom
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap

/**
 * The app's own native module (spec: src/core/native/NativeChaupal.ts).
 * - Sound effects play through SoundPool for low latency on cheap phones.
 * - The background tune loops through MediaPlayer and pauses while the app is in the background.
 * - Crash reports written by [CrashCapture] are handed to JavaScript, which uploads them.
 * - Offline dice seeds come from [SecureRandom] (React Native has no crypto.getRandomValues).
 * - Voice samples and read-aloud rules use the phone's own text-to-speech (FR-02); nothing is
 *   downloaded or sent anywhere, and a language without a voice on this phone is reported as such.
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
  private var tts: TextToSpeech? = null
  /** Result of the text-to-speech engine's start-up; null while it is still starting. */
  private var ttsStatus: Int? = null
  private val ttsWaiters = mutableListOf<(TextToSpeech?) -> Unit>()
  private val mainHandler = Handler(Looper.getMainLooper())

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

  /** The first screen is drawn: replace the launch logo behind the app with plain parchment. */
  override fun appReady() {
    val activity = reactApplicationContext.currentActivity ?: return
    activity.runOnUiThread { activity.window.setBackgroundDrawableResource(R.color.parchment) }
  }

  override fun randomHex(bytes: Double): String {
    val count = bytes.toInt().coerceIn(1, MAX_RANDOM_BYTES)
    val buffer = ByteArray(count)
    random.nextBytes(buffer)
    return buffer.joinToString("") { "%02x".format(it.toInt() and 0xff) }
  }

  /** Runs [action] with a ready engine, or with null when this phone has no working one. */
  @Synchronized
  private fun withTts(action: (TextToSpeech?) -> Unit) {
    val status = ttsStatus
    if (tts != null && status != null) {
      action(if (status == TextToSpeech.SUCCESS) tts else null)
      return
    }
    ttsWaiters.add(action)
    if (tts == null) {
      tts =
          try {
            TextToSpeech(reactApplicationContext) { result -> onTtsReady(result) }
          } catch (e: Exception) {
            onTtsReady(TextToSpeech.ERROR)
            null
          }
    }
  }

  private fun onTtsReady(result: Int) {
    // Posted, so the waiters run after the constructor has returned and `tts` is set.
    mainHandler.post {
      val waiters: List<(TextToSpeech?) -> Unit>
      val engine: TextToSpeech?
      synchronized(this) {
        ttsStatus = result
        engine = if (result == TextToSpeech.SUCCESS) tts else null
        waiters = ttsWaiters.toList()
        ttsWaiters.clear()
      }
      waiters.forEach { it(engine) }
    }
  }

  override fun canSpeak(language: String, promise: Promise) {
    withTts { engine ->
      val available =
          try {
            engine != null && engine.isLanguageAvailable(localeFor(language)) >= TextToSpeech.LANG_AVAILABLE
          } catch (e: Exception) {
            false
          }
      promise.resolve(available)
    }
  }

  override fun speak(text: String, language: String) {
    val line = text.take(MAX_SPEECH_CHARS)
    withTts { engine ->
      if (engine == null) return@withTts
      try {
        if (engine.setLanguage(localeFor(language)) < TextToSpeech.LANG_AVAILABLE) return@withTts
        engine.setSpeechRate(SPEECH_RATE)
        engine.speak(line, TextToSpeech.QUEUE_FLUSH, null, UTTERANCE_ID)
      } catch (e: Exception) {
        // A broken engine must never crash the game.
      }
    }
  }

  @Synchronized
  override fun stopSpeaking() {
    try {
      tts?.stop()
    } catch (e: Exception) {
      // Nothing to stop.
    }
  }

  @Synchronized
  override fun onHostPause() {
    music?.takeIf { it.isPlaying }?.pause()
    stopSpeaking()
  }

  @Synchronized
  override fun onHostResume() {
    if (musicWanted) music?.start()
  }

  override fun onHostDestroy() {
    stopMusic()
    stopSpeaking()
  }

  override fun invalidate() {
    stopMusic()
    pool.release()
    synchronized(this) {
      tts?.shutdown()
      tts = null
      ttsStatus = null
      ttsWaiters.clear()
    }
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
    private const val MAX_SPEECH_CHARS = 600
    private const val SPEECH_RATE = 0.9f
    private const val UTTERANCE_ID = "chaupal"

    /** Bhojpuri has no text-to-speech voice; the Hindi voice reads its Devanagari well. */
    fun localeFor(language: String): Locale =
        if (language == "en") Locale("en", "IN") else Locale("hi", "IN")
    private val random = SecureRandom()
    private val SAFE_NAME = Regex("^[a-z][a-z0-9_]{0,40}$")
  }
}
