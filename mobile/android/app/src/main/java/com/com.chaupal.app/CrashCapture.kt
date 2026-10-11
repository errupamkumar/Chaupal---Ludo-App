package com.chaupal.app

import android.content.Context
import android.os.Build
import android.util.Log
import java.io.File
import org.json.JSONArray
import org.json.JSONObject

/**
 * Records uncaught crashes (Kotlin/Java and fatal JavaScript errors, which React Native rethrows
 * natively) to small JSON files, then lets the default handler end the process as usual. The next
 * launch hands them to JavaScript, which uploads them to the game server (NFR-Reliability). Only
 * technical data is kept: no player name, id or game content (DPDP data minimisation).
 */
object CrashCapture {
  private const val DIR = "crash-reports"
  private const val MAX_FILES = 5
  private const val MAX_STACK_CHARS = 12_000
  private const val MAX_MESSAGE_CHARS = 500

  fun install(context: Context) {
    val app = context.applicationContext
    val previous = Thread.getDefaultUncaughtExceptionHandler()
    Thread.setDefaultUncaughtExceptionHandler { thread, error ->
      try {
        write(app, thread, error)
      } catch (ignored: Throwable) {
        // Never let crash reporting hide the original crash.
      }
      previous?.uncaughtException(thread, error)
    }
  }

  private fun directory(context: Context) = File(context.filesDir, DIR)

  private fun write(context: Context, thread: Thread, error: Throwable) {
    val dir = directory(context).apply { mkdirs() }
    val existing = dir.listFiles()?.sortedBy { it.name } ?: emptyList()
    existing.take(maxOf(0, existing.size - MAX_FILES + 1)).forEach { it.delete() }
    val info = context.packageManager.getPackageInfo(context.packageName, 0)
    val report =
        JSONObject()
            .put("kind", "native")
            .put("fatal", true)
            .put("thread", thread.name.take(60))
            .put("message", error.toString().take(MAX_MESSAGE_CHARS))
            .put("stack", Log.getStackTraceString(error).take(MAX_STACK_CHARS))
            .put("occurredAt", System.currentTimeMillis())
            .put("appVersion", info.versionName ?: "unknown")
            .put("osVersion", Build.VERSION.RELEASE)
            .put("device", "${Build.MANUFACTURER} ${Build.MODEL}".take(80))
    File(dir, "${System.currentTimeMillis()}.json").writeText(report.toString())
  }

  /** All saved reports as a JSON array; they are deleted once read. */
  @Synchronized
  fun take(context: Context): String {
    val files = directory(context).listFiles()?.sortedBy { it.name } ?: return "[]"
    val reports = JSONArray()
    for (file in files) {
      try {
        reports.put(JSONObject(file.readText()))
      } catch (ignored: Exception) {
        // A half-written file from a dying process: skip it.
      }
      file.delete()
    }
    return reports.toString()
  }
}
