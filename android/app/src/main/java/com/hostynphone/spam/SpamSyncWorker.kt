package com.hostynphone.spam

import android.content.Context
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

class SpamSyncWorker(
    appContext: Context,
    params: WorkerParameters
) : Worker(appContext, params) {

    override fun doWork(): Result {
        val outcome = syncNow(applicationContext)
        return if (outcome.success) Result.success() else Result.retry()
    }

    data class SyncResult(
        val success: Boolean,
        val importedCount: Int,
        val skippedNotModified: Boolean,
        val error: String?
    )

    companion object {
        const val DEFAULT_FEED_URL =
            "https://raw.githubusercontent.com/jhonsu01/OpenCallShield/main/spam_numbers.json"
        private const val PREFS_NAME = "spam_sync_prefs"
        private const val KEY_FEED_URL = "feed_url"
        private const val WORK_PERIODIC = "spam_db_periodic_sync"
        private const val WORK_ONETIME = "spam_db_manual_sync"
        private val PHONE_REGEX = Regex("^\\+?[0-9]{7,15}$")

        fun getFeedUrl(context: Context): String {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            return prefs.getString(KEY_FEED_URL, DEFAULT_FEED_URL)
                ?.takeIf { it.isNotBlank() } ?: DEFAULT_FEED_URL
        }

        fun setFeedUrl(context: Context, url: String) {
            val clean = url.trim().ifEmpty { DEFAULT_FEED_URL }
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit().putString(KEY_FEED_URL, clean).apply()
        }

        fun schedulePeriodicSync(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val req = PeriodicWorkRequestBuilder<SpamSyncWorker>(24, TimeUnit.HOURS)
                .setConstraints(constraints)
                .build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                WORK_PERIODIC,
                ExistingPeriodicWorkPolicy.KEEP,
                req
            )
        }

        fun triggerImmediateSync(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val req = OneTimeWorkRequestBuilder<SpamSyncWorker>()
                .setConstraints(constraints)
                .build()
            WorkManager.getInstance(context).enqueueUniqueWork(
                WORK_ONETIME,
                ExistingWorkPolicy.REPLACE,
                req
            )
        }

        fun syncNow(context: Context): SyncResult {
            val urlStr = getFeedUrl(context)
            val db = SpamDatabase.getInstance(context)
            val dao = db.spamDao()
            val prevMeta = dao.getSyncMeta()

            var conn: HttpURLConnection? = null
            return try {
                conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 15_000
                    readTimeout = 20_000
                    requestMethod = "GET"
                    setRequestProperty("Accept", "application/json")
                    if (prevMeta != null && prevMeta.feedUrl == urlStr && prevMeta.etag.isNotBlank()) {
                        setRequestProperty("If-None-Match", prevMeta.etag)
                    }
                }

                val code = conn.responseCode
                if (code == HttpURLConnection.HTTP_NOT_MODIFIED) {
                    val now = System.currentTimeMillis()
                    if (prevMeta != null) {
                        dao.saveSyncMeta(prevMeta.copy(lastSyncAt = now))
                    }
                    return SyncResult(
                        success = true,
                        importedCount = prevMeta?.recordCount ?: dao.count(),
                        skippedNotModified = true,
                        error = null
                    )
                }

                if (code !in 200..299) {
                    return SyncResult(
                        success = false,
                        importedCount = 0,
                        skippedNotModified = false,
                        error = "HTTP $code"
                    )
                }

                val body = conn.inputStream.bufferedReader().use { it.readText() }
                val newEtag = conn.getHeaderField("ETag").orEmpty()
                val parsed = parseAndValidateJson(body, prevMeta, urlStr)
                    ?: return SyncResult(
                        success = false,
                        importedCount = 0,
                        skippedNotModified = false,
                        error = "Invalid JSON schema"
                    )

                val (version, records) = parsed
                if (prevMeta != null &&
                    prevMeta.feedUrl == urlStr &&
                    version.isNotBlank() &&
                    prevMeta.feedVersion == version &&
                    dao.count() > 0
                ) {
                    dao.saveSyncMeta(prevMeta.copy(lastSyncAt = System.currentTimeMillis()))
                    return SyncResult(
                        success = true,
                        importedCount = prevMeta.recordCount,
                        skippedNotModified = true,
                        error = null
                    )
                }

                val now = System.currentTimeMillis()
                db.runInTransaction {
                    val existingMap = dao.getAll().associateBy { it.phoneNumber }
                    val merged = records.map { item ->
                        val prev = existingMap[item.phoneNumber]
                        if (prev != null) {
                            item.copy(
                                firstReportedAt = minOf(prev.firstReportedAt, item.firstReportedAt),
                                userMarkedSafe = prev.userMarkedSafe
                            )
                        } else {
                            item
                        }
                    }
                    dao.deleteBySourcePreservingSafe("opencallshield")
                    if (merged.isNotEmpty()) {
                        dao.upsertAll(merged)
                    }
                    dao.saveSyncMeta(
                        SpamSyncMetaEntity(
                            id = 1,
                            feedUrl = urlStr,
                            feedVersion = version,
                            etag = newEtag,
                            lastSyncAt = now,
                            recordCount = merged.size
                        )
                    )
                }

                SyncResult(
                    success = true,
                    importedCount = records.size,
                    skippedNotModified = false,
                    error = null
                )
            } catch (e: Exception) {
                // Previous valid Room database remains untouched on any network or parse failure
                SyncResult(
                    success = false,
                    importedCount = 0,
                    skippedNotModified = false,
                    error = e.message ?: "Sync failed"
                )
            } finally {
                conn?.disconnect()
            }
        }

        private fun parseAndValidateJson(
            raw: String,
            prevMeta: SpamSyncMetaEntity?,
            feedUrl: String
        ): Pair<String, List<SpamNumberEntity>>? {
            val trimmed = raw.trim()
            if (trimmed.isEmpty()) return null

            var version = ""
            val array: JSONArray = when {
                trimmed.startsWith("[") -> JSONArray(trimmed)
                trimmed.startsWith("{") -> {
                    val obj = JSONObject(trimmed)
                    version = obj.optString("version", obj.optString("updated_at", ""))
                    obj.optJSONArray("numbers")
                        ?: obj.optJSONArray("spam_numbers")
                        ?: obj.optJSONArray("data")
                        ?: return null
                }
                else -> return null
            }

            val now = System.currentTimeMillis()
            val deduped = LinkedHashMap<String, SpamNumberEntity>()
            val sourceName = if (feedUrl.contains("OpenCallShield", ignoreCase = true)) {
                "opencallshield"
            } else {
                "custom_feed"
            }

            for (i in 0 until array.length()) {
                val item = array.optJSONObject(i) ?: continue
                val rawNum = item.optString("number", item.optString("phoneNumber", "")).trim()
                val normalized = rawNum.replace(Regex("[\\s\\-()]"), "")
                if (!PHONE_REGEX.matches(normalized)) continue
                val e164 = if (normalized.startsWith("+")) normalized else "+$normalized"

                val reports = item.optInt("reports", item.optInt("reportCount", 1)).coerceAtLeast(1)
                val tag = item.optString("tag", item.optString("category", "spam"))
                    .trim().ifEmpty { "spam" }

                val confidence = when {
                    reports >= 5 -> 0.95
                    reports >= 3 -> 0.80
                    reports == 2 -> 0.55
                    else -> 0.35
                }
                val verification = if (reports >= 3) "COMMUNITY_VERIFIED" else "UNVERIFIED"

                val existing = deduped[e164]
                if (existing != null) {
                    val maxReports = maxOf(existing.reportCount, reports)
                    deduped[e164] = existing.copy(
                        reportCount = maxReports,
                        confidenceScore = maxOf(existing.confidenceScore, confidence),
                        verificationStatus = if (maxReports >= 3) "COMMUNITY_VERIFIED" else existing.verificationStatus
                    )
                } else {
                    deduped[e164] = SpamNumberEntity(
                        phoneNumber = e164,
                        category = tag,
                        reportCount = reports,
                        confidenceScore = confidence,
                        source = sourceName,
                        firstReportedAt = now,
                        lastUpdatedAt = now,
                        verificationStatus = verification,
                        userMarkedSafe = false
                    )
                }
            }

            if (version.isEmpty() && prevMeta != null) {
                version = ""
            }
            return version to deduped.values.toList()
        }
    }
}
