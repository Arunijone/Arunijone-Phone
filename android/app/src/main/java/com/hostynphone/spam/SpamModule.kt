package com.hostynphone.spam

import android.Manifest
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.*
import java.util.concurrent.Executors

class SpamModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val executor = Executors.newSingleThreadExecutor()

    override fun getName(): String = "SpamModule"

    private fun isSavedContact(e164: String, raw: String): Boolean {
        if (ContextCompat.checkSelfPermission(reactContext, Manifest.permission.READ_CONTACTS)
            != PackageManager.PERMISSION_GRANTED
        ) {
            return false
        }
        val candidates = listOf(e164, raw).distinct().filter { it.isNotEmpty() }
        for (num in candidates) {
            try {
                val uri = Uri.withAppendedPath(
                    ContactsContract.PhoneLookup.CONTENT_FILTER_URI,
                    Uri.encode(num)
                )
                reactContext.contentResolver.query(
                    uri,
                    arrayOf(ContactsContract.PhoneLookup._ID),
                    null,
                    null,
                    null
                )?.use { c ->
                    if (c.moveToFirst()) return true
                }
            } catch (_: Exception) {}
        }
        return false
    }

    @ReactMethod
    fun classifyNumbers(numbers: ReadableArray, promise: Promise) {
        executor.execute {
            try {
                val dao = SpamDatabase.getInstance(reactContext).spamDao()
                val out = Arguments.createMap()
                for (i in 0 until numbers.size()) {
                    val raw = numbers.getString(i).orEmpty().trim()
                    if (raw.isEmpty() || out.hasKey(raw)) continue
                    val e164 = SpamClassifier.normalizeToE164(reactContext, raw)
                    val candidates = listOf(e164, raw).distinct().filter { it.isNotEmpty() }
                    val rec = if (candidates.isEmpty()) null else dao.findByAnyCandidateSync(candidates)
                    val saved = isSavedContact(e164, raw)
                    val res = SpamClassifier.classify(reactContext, saved, rec)
                    out.putMap(raw, Arguments.createMap().apply {
                        putString("number", raw)
                        putString("e164", e164)
                        putString("classification", res.classification.name)
                        putString("category", res.category)
                        putInt("reportCount", res.reportCount)
                        putDouble("confidenceScore", res.confidenceScore)
                        putString("reason", res.reason)
                        putString("source", res.source)
                        putBoolean("userMarkedSafe", res.userMarkedSafe)
                    })
                }
                promise.resolve(out)
            } catch (e: Exception) {
                promise.resolve(Arguments.createMap())
            }
        }
    }

    @ReactMethod
    fun markAsSafe(number: String, safe: Boolean, promise: Promise) {
        executor.execute {
            try {
                val e164 = SpamClassifier.normalizeToE164(reactContext, number)
                if (e164.isEmpty()) {
                    promise.resolve(false)
                    return@execute
                }
                val dao = SpamDatabase.getInstance(reactContext).spamDao()
                val existing = dao.findByAnyCandidateSync(listOf(e164, number.trim()).distinct())
                val now = System.currentTimeMillis()
                if (existing != null) {
                    dao.setUserMarkedSafe(existing.phoneNumber, safe, now)
                } else if (safe) {
                    dao.upsert(
                        SpamNumberEntity(
                            phoneNumber = e164,
                            category = "safe",
                            reportCount = 0,
                            confidenceScore = 0.0,
                            source = "user_override",
                            firstReportedAt = now,
                            lastUpdatedAt = now,
                            verificationStatus = "USER_VERIFIED",
                            userMarkedSafe = true
                        )
                    )
                }
                promise.resolve(true)
            } catch (_: Exception) {
                promise.resolve(false)
            }
        }
    }

    @ReactMethod
    fun reportSpam(number: String, category: String, promise: Promise) {
        executor.execute {
            try {
                val e164 = SpamClassifier.normalizeToE164(reactContext, number)
                if (e164.isEmpty()) {
                    promise.resolve(Arguments.createMap().apply {
                        putBoolean("ok", false)
                        putBoolean("duplicate", false)
                        putString("e164", "")
                    })
                    return@execute
                }
                val dao = SpamDatabase.getInstance(reactContext).spamDao()
                val existing = dao.findByAnyCandidateSync(listOf(e164, number.trim()).distinct())
                val now = System.currentTimeMillis()

                // Prevent duplicate local reports from this device
                if (existing != null && existing.source == "user_report" && !existing.userMarkedSafe) {
                    promise.resolve(Arguments.createMap().apply {
                        putBoolean("ok", true)
                        putBoolean("duplicate", true)
                        putString("e164", existing.phoneNumber)
                    })
                    return@execute
                }

                val cleanCat = category.trim().ifEmpty { "spam" }
                if (existing != null) {
                    dao.upsert(
                        existing.copy(
                            category = cleanCat,
                            reportCount = existing.reportCount + 1,
                            lastUpdatedAt = now,
                            userMarkedSafe = false
                        )
                    )
                } else {
                    dao.upsert(
                        SpamNumberEntity(
                            phoneNumber = e164,
                            category = cleanCat,
                            reportCount = 1,
                            confidenceScore = 0.35,
                            source = "user_report",
                            firstReportedAt = now,
                            lastUpdatedAt = now,
                            verificationStatus = "UNVERIFIED",
                            userMarkedSafe = false
                        )
                    )
                }
                promise.resolve(Arguments.createMap().apply {
                    putBoolean("ok", true)
                    putBoolean("duplicate", false)
                    putString("e164", e164)
                })
            } catch (_: Exception) {
                promise.resolve(Arguments.createMap().apply {
                    putBoolean("ok", false)
                    putBoolean("duplicate", false)
                    putString("e164", "")
                })
            }
        }
    }

    @ReactMethod
    fun getSpamConfig(promise: Promise) {
        executor.execute {
            try {
                val cfg = SpamClassifier.getConfig(reactContext)
                val meta = SpamDatabase.getInstance(reactContext).spamDao().getSyncMeta()
                val count = SpamDatabase.getInstance(reactContext).spamDao().count()
                promise.resolve(Arguments.createMap().apply {
                    putBoolean("autoBlockConfirmedSpam", cfg.autoBlockConfirmedSpam)
                    putInt("confirmedThreshold", cfg.confirmedThreshold)
                    putInt("suspectedThreshold", cfg.suspectedThreshold)
                    putString("feedUrl", SpamSyncWorker.getFeedUrl(reactContext))
                    putString("feedVersion", meta?.feedVersion.orEmpty())
                    putDouble("lastSyncAt", (meta?.lastSyncAt ?: 0L).toDouble())
                    putInt("totalCount", count)
                })
            } catch (_: Exception) {
                promise.resolve(Arguments.createMap())
            }
        }
    }

    @ReactMethod
    fun setSpamConfig(config: ReadableMap, promise: Promise) {
        try {
            val autoBlock = if (config.hasKey("autoBlockConfirmedSpam")) config.getBoolean("autoBlockConfirmedSpam") else null
            val confirmed = if (config.hasKey("confirmedThreshold")) config.getInt("confirmedThreshold") else null
            val suspected = if (config.hasKey("suspectedThreshold")) config.getInt("suspectedThreshold") else null
            SpamClassifier.saveConfig(reactContext, autoBlock, confirmed, suspected)
            if (config.hasKey("feedUrl")) {
                SpamSyncWorker.setFeedUrl(reactContext, config.getString("feedUrl").orEmpty())
            }
            promise.resolve(true)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun syncSpamDatabase(promise: Promise) {
        executor.execute {
            val res = SpamSyncWorker.syncNow(reactContext)
            val dao = SpamDatabase.getInstance(reactContext).spamDao()
            val meta = dao.getSyncMeta()
            promise.resolve(Arguments.createMap().apply {
                putBoolean("success", res.success)
                putInt("importedCount", res.importedCount)
                putBoolean("skippedNotModified", res.skippedNotModified)
                putString("error", res.error ?: "")
                putDouble("lastSyncAt", (meta?.lastSyncAt ?: 0L).toDouble())
                putInt("totalCount", dao.count())
            })
        }
    }
}
