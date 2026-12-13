package com.chaupal.app

import android.content.Intent
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.SoundPool
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.speech.tts.Voice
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
 * - Voice samples, read-aloud rules and spoken game moments use the phone's own text-to-speech
 *   (FR-02); nothing is downloaded or sent anywhere. The phone's default engine is asked first, then
 *   Google's if it is installed; a language neither can speak is reported as such. Where the engine
 *   says which voices are female, a female voice is used (owner's choice, 2026-12-12).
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
  /** Text-to-speech engines by package ([DEFAULT_ENGINE] for the phone's default), started lazily. */
  private val engines = mutableMapOf<String, EngineSlot>()
  /** Which engine speaks each language, once found. */
  private val engineForLanguage = mutableMapOf<String, String>()
  /** The voice chosen per engine and language (null: keep the engine's own default voice). */
  private val chosenVoices = mutableMapOf<String, Voice?>()
  private val mainHandler = Handler(Looper.getMainLooper())

  private class EngineSlot {
    var tts: TextToSpeech? = null
    /** Result of the engine's start-up; null while it is still starting. */
    var status: Int? = null
    val waiters = mutableListOf<(TextToSpeech?) -> Unit>()
  }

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

  /** [rate] changes speed and pitch (SoundPool allows 0.5–2): each square of a move a note higher. */
  override fun playSound(name: String, volume: Double, rate: Double) {
    val id = soundIds[name] ?: return
    if (id !in readyIds) return
    val v = volume.toFloat().coerceIn(0f, 1f)
    pool.play(id, v, v, 1, 0, rate.toFloat().coerceIn(MIN_RATE, MAX_RATE))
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

  /** Runs [action] with the engine [key] once it is ready, or with null if it does not work. */
  @Synchronized
  private fun withEngine(key: String, action: (TextToSpeech?) -> Unit) {
    val slot = engines.getOrPut(key) { EngineSlot() }
    val status = slot.status
    if (slot.tts != null && status != null) {
      action(if (status == TextToSpeech.SUCCESS) slot.tts else null)
      return
    }
    slot.waiters.add(action)
    if (slot.tts == null) {
      slot.tts =
          try {
            val listener = TextToSpeech.OnInitListener { result -> onEngineReady(key, result) }
            if (key == DEFAULT_ENGINE) TextToSpeech(reactApplicationContext, listener)
            else TextToSpeech(reactApplicationContext, listener, key)
          } catch (e: Exception) {
            onEngineReady(key, TextToSpeech.ERROR)
            null
          }
    }
  }

  private fun onEngineReady(key: String, result: Int) {
    // Posted, so the waiters run after the constructor has returned and the engine is stored.
    mainHandler.post {
      val waiters: List<(TextToSpeech?) -> Unit>
      val engine: TextToSpeech?
      synchronized(this) {
        val slot = engines.getOrPut(key) { EngineSlot() }
        slot.status = result
        engine = if (result == TextToSpeech.SUCCESS) slot.tts else null
        waiters = slot.waiters.toList()
        slot.waiters.clear()
      }
      waiters.forEach { it(engine) }
    }
  }

  private fun isInstalled(packageName: String): Boolean =
      try {
        reactApplicationContext.packageManager.getPackageInfo(packageName, 0)
        true
      } catch (e: Exception) {
        false
      }

  /**
   * Runs [action] with an engine that has a voice for [language]: the phone's default engine first,
   * then Google's. Null when none has one (a "no" is not remembered, so a voice installed later is
   * found).
   */
  private fun withEngineFor(language: String, action: (String?, TextToSpeech?) -> Unit) {
    val known = synchronized(this) { engineForLanguage[language] }
    if (known != null) {
      withEngine(known) { engine -> action(known, engine) }
      return
    }
    val keys = mutableListOf(DEFAULT_ENGINE)
    if (isInstalled(GOOGLE_ENGINE)) keys.add(GOOGLE_ENGINE)
    tryEngines(keys, 0, language, action)
  }

  private fun tryEngines(
      keys: List<String>,
      index: Int,
      language: String,
      action: (String?, TextToSpeech?) -> Unit,
  ) {
    val key = keys.getOrNull(index)
    if (key == null) {
      action(null, null)
      return
    }
    withEngine(key) { engine ->
      val speaks =
          try {
            engine != null && engine.isLanguageAvailable(localeFor(language)) >= TextToSpeech.LANG_AVAILABLE
          } catch (e: Exception) {
            false
          }
      if (speaks) {
        synchronized(this) { engineForLanguage[language] = key }
        action(key, engine)
      } else {
        // Skip Google when it already is the default engine that just said no.
        val default = if (key == DEFAULT_ENGINE) engine?.defaultEngine else null
        val next = if (default != null && keys.getOrNull(index + 1) == default) index + 2 else index + 1
        tryEngines(keys, next, language, action)
      }
    }
  }

  override fun canSpeak(language: String, promise: Promise) {
    withEngineFor(language) { _, engine -> promise.resolve(engine != null) }
  }

  override fun speak(text: String, language: String) {
    val line = text.take(MAX_SPEECH_CHARS)
    withEngineFor(language) { key, engine ->
      if (key == null || engine == null) return@withEngineFor
      try {
        val locale = localeFor(language)
        if (engine.setLanguage(locale) < TextToSpeech.LANG_AVAILABLE) return@withEngineFor
        // setLanguage() picks the engine's default voice for the language; swap in the chosen one.
        femaleVoice(key, language, engine, locale)?.let { engine.voice = it }
        engine.setSpeechRate(SPEECH_RATE)
        // Other engines may still be talking (a different language a moment ago).
        synchronized(this) { engines.filterKeys { it != key }.values.forEach { it.tts?.stop() } }
        engine.speak(line, TextToSpeech.QUEUE_FLUSH, null, UTTERANCE_ID)
      } catch (e: Exception) {
        // A broken engine must never crash the game.
      }
    }
  }

  /** The best installed female voice for [locale] on this engine, if the engine labels any. */
  private fun femaleVoice(key: String, language: String, engine: TextToSpeech, locale: Locale): Voice? {
    val cacheKey = "$key|$language"
    synchronized(this) { if (chosenVoices.containsKey(cacheKey)) return chosenVoices[cacheKey] }
    val voices =
        try {
          engine.voices.orEmpty()
        } catch (e: Exception) {
          emptySet<Voice>()
        }
    val best =
        voices
            .filter { voice ->
              // Installed, offline voices only: the game is played without internet.
              voice.locale.language == locale.language &&
                  !voice.isNetworkConnectionRequired &&
                  TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in voice.features.orEmpty()
            }
            .map { voice ->
              voice to
                  voiceScore(voice.name, voice.features.orEmpty(), voice.locale.country == locale.country)
            }
            .filter { (_, score) -> score >= FEMALE }
            .maxByOrNull { (_, score) -> score }
            ?.first
    synchronized(this) { chosenVoices[cacheKey] = best }
    return best
  }

  /** Opens the engine's voice download screen, else the phone's text-to-speech settings. */
  override fun openVoiceSettings() {
    val context = reactApplicationContext.currentActivity ?: reactApplicationContext
    val intents =
        listOf(
            Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA),
            Intent(ACTION_TTS_SETTINGS),
            Intent(Settings.ACTION_SETTINGS),
        )
    for (intent in intents) {
      if (context === reactApplicationContext) intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        context.startActivity(intent)
        // A voice installed there is picked up on the next canSpeak() or speak().
        synchronized(this) { chosenVoices.clear() }
        return
      } catch (e: Exception) {
        // Try the next screen.
      }
    }
  }

  @Synchronized
  override fun stopSpeaking() {
    engines.values.forEach { slot ->
      try {
        slot.tts?.stop()
      } catch (e: Exception) {
        // Nothing to stop.
      }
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
      engines.values.forEach { it.tts?.shutdown() }
      engines.clear()
      engineForLanguage.clear()
      chosenVoices.clear()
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
    private const val MIN_RATE = 0.5f
    private const val MAX_RATE = 2f
    private const val MAX_RANDOM_BYTES = 64
    private const val MAX_SPEECH_CHARS = 600
    private const val SPEECH_RATE = 0.9f
    private const val UTTERANCE_ID = "chaupal"
    private const val DEFAULT_ENGINE = ""
    private const val GOOGLE_ENGINE = "com.google.android.tts"
    private const val ACTION_TTS_SETTINGS = "com.android.settings.TTS_SETTINGS"
    /** Score from which a voice counts as labelled female. */
    private const val FEMALE = 100

    private val SAMSUNG_FEMALE = Regex("smtf\\d")
    private val SAMSUNG_MALE = Regex("smtm\\d")
    private val MALE = Regex("(^|[^e])male")

    /**
     * How well a voice fits: labelled female first (engines that label gender use names such as
     * "hi-in-x-hia#female_1-local", or Samsung's "hi-IN-SMTf00"), then the right country.
     * Unlabelled voices score below [FEMALE] and are never forced on.
     */
    fun voiceScore(name: String, features: Set<String>, countryMatches: Boolean): Int {
      val label = (name + " " + features.joinToString(" ")).lowercase(Locale.ROOT)
      val gender =
          when {
            "female" in label || SAMSUNG_FEMALE.containsMatchIn(label) -> FEMALE
            MALE.containsMatchIn(label) || SAMSUNG_MALE.containsMatchIn(label) -> -FEMALE
            else -> 0
          }
      return gender + if (countryMatches) 10 else 0
    }

    /** Bhojpuri has no text-to-speech voice; the Hindi voice reads its Devanagari well. */
    fun localeFor(language: String): Locale =
        if (language == "en") Locale("en", "IN") else Locale("hi", "IN")
    private val random = SecureRandom()
    private val SAFE_NAME = Regex("^[a-z][a-z0-9_]{0,40}$")
  }
}
