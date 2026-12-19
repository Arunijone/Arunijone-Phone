package com.hostynphone.spam

import android.content.Context
import android.telephony.PhoneNumberUtils
import android.telephony.TelephonyManager
import java.util.Locale

enum class SpamClassification {
    SAFE,
    SUSPECTED_SPAM,
    CONFIRMED_SPAM
}

data class SpamConfig(
    val autoBlockConfirmedSpam: Boolean,
    val confirmedThreshold: Int,
    val suspectedThreshold: Int
)

data class SpamClassificationResult(
    val classification: SpamClassification,
    val category: String,
    val reportCount: Int,
    val confidenceScore: Double,
    val reason: String,
    val source: String,
    val userMarkedSafe: Boolean
)

object SpamClassifier {
    private const val PREFS_NAME = "spam_classifier_prefs"
    private const val KEY_AUTO_BLOCK = "auto_block_confirmed_spam"
    private const val KEY_CONFIRMED_THRESHOLD = "confirmed_threshold"
    private const val KEY_SUSPECTED_THRESHOLD = "suspected_threshold"

    fun getConfig(context: Context): SpamConfig {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return SpamConfig(
            autoBlockConfirmedSpam = prefs.getBoolean(KEY_AUTO_BLOCK, false),
            confirmedThreshold = prefs.getInt(KEY_CONFIRMED_THRESHOLD, 3).coerceAtLeast(2),
            suspectedThreshold = prefs.getInt(KEY_SUSPECTED_THRESHOLD, 1).coerceAtLeast(1)
        )
    }

    fun saveConfig(
        context: Context,
        autoBlockConfirmedSpam: Boolean? = null,
        confirmedThreshold: Int? = null,
        suspectedThreshold: Int? = null
    ) {
        val ed = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
        if (autoBlockConfirmedSpam != null) ed.putBoolean(KEY_AUTO_BLOCK, autoBlockConfirmedSpam)
        if (confirmedThreshold != null) ed.putInt(KEY_CONFIRMED_THRESHOLD, confirmedThreshold.coerceAtLeast(2))
        if (suspectedThreshold != null) ed.putInt(KEY_SUSPECTED_THRESHOLD, suspectedThreshold.coerceAtLeast(1))
        ed.apply()
    }

    fun normalizeToE164(context: Context, rawNumber: String): String {
        val trimmed = rawNumber.trim()
        if (trimmed.isEmpty()) return ""
        val tm = context.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
        val iso = listOf(
            tm?.networkCountryIso,
            tm?.simCountryIso,
            Locale.getDefault().country
        ).firstOrNull { !it.isNullOrBlank() }?.uppercase(Locale.US) ?: "US"

        return try {
            PhoneNumberUtils.formatNumberToE164(trimmed, iso) ?: trimmed
        } catch (_: Exception) {
            trimmed
        }
    }

    fun classify(
        context: Context,
        isSavedContact: Boolean,
        spamRecord: SpamNumberEntity?,
        carrierVerificationStatus: String = "UNSUPPORTED"
    ): SpamClassificationResult {
        val cfg = getConfig(context)

        // 1. User false-positive override or saved contact -> SAFE
        if (spamRecord?.userMarkedSafe == true) {
            return SpamClassificationResult(
                classification = SpamClassification.SAFE,
                category = "safe",
                reportCount = spamRecord.reportCount,
                confidenceScore = 0.0,
                reason = "Marked as safe by you",
                source = spamRecord.source,
                userMarkedSafe = true
            )
        }

        if (isSavedContact) {
            return SpamClassificationResult(
                classification = SpamClassification.SAFE,
                category = "contact",
                reportCount = 0,
                confidenceScore = 0.0,
                reason = "Saved in your contacts",
                source = "contacts",
                userMarkedSafe = false
            )
        }

        // 2. Local Room spam database record evaluation
        if (spamRecord != null) {
            val isSingleLocalReport = spamRecord.source == "user_report" && spamRecord.reportCount <= 1
            val isConfirmed = !isSingleLocalReport && (
                spamRecord.verificationStatus == "TRUSTED_SOURCE" ||
                    (spamRecord.reportCount >= cfg.confirmedThreshold && spamRecord.confidenceScore >= 0.75)
                )

            return if (isConfirmed) {
                SpamClassificationResult(
                    classification = SpamClassification.CONFIRMED_SPAM,
                    category = spamRecord.category,
                    reportCount = spamRecord.reportCount,
                    confidenceScore = spamRecord.confidenceScore,
                    reason = "Confirmed spam (${spamRecord.reportCount} community reports · ${spamRecord.source})",
                    source = spamRecord.source,
                    userMarkedSafe = false
                )
            } else if (spamRecord.reportCount >= cfg.suspectedThreshold) {
                SpamClassificationResult(
                    classification = SpamClassification.SUSPECTED_SPAM,
                    category = spamRecord.category,
                    reportCount = spamRecord.reportCount,
                    confidenceScore = spamRecord.confidenceScore,
                    reason = if (isSingleLocalReport) {
                        "Reported by you (1 report · suspected spam)"
                    } else {
                        "Suspected spam (${spamRecord.reportCount} reports · ${spamRecord.source})"
                    },
                    source = spamRecord.source,
                    userMarkedSafe = false
                )
            } else {
                SpamClassificationResult(
                    classification = SpamClassification.SAFE,
                    category = "none",
                    reportCount = spamRecord.reportCount,
                    confidenceScore = spamRecord.confidenceScore,
                    reason = "Insufficient spam evidence",
                    source = spamRecord.source,
                    userMarkedSafe = false
                )
            }
        }

        // 3. Carrier STIR/SHAKEN failed check (never auto-marks unknown numbers as CONFIRMED_SPAM)
        if (carrierVerificationStatus == "FAILED") {
            return SpamClassificationResult(
                classification = SpamClassification.SUSPECTED_SPAM,
                category = "suspicious",
                reportCount = 0,
                confidenceScore = 0.45,
                reason = "Carrier caller ID verification failed",
                source = "carrier_verification",
                userMarkedSafe = false
            )
        }

        // 4. Unknown numbers default to SAFE
        return SpamClassificationResult(
            classification = SpamClassification.SAFE,
            category = "none",
            reportCount = 0,
            confidenceScore = 0.0,
            reason = "No spam reports",
            source = "none",
            userMarkedSafe = false
        )
    }
}
