package com.hostynphone.calls

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.BlockedNumberContract
import android.provider.ContactsContract
import android.telecom.Call
import android.telecom.CallScreeningService
import android.telecom.Connection
import android.telecom.TelecomManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.hostynphone.spam.SpamClassification
import com.hostynphone.spam.SpamClassificationResult
import com.hostynphone.spam.SpamClassifier
import com.hostynphone.spam.SpamDatabase
import com.hostynphone.spam.SpamNumberEntity

class ScreeningService : CallScreeningService() {

    override fun onScreenCall(callDetails: Call.Details) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q &&
            callDetails.callDirection != Call.Details.DIRECTION_INCOMING
        ) {
            allowCall(callDetails)
            return
        }

        val presentation = callDetails.handlePresentation
        val rawNumber = callDetails.handle?.schemeSpecificPart.orEmpty().trim()

        // Safely allow private / restricted / unavailable numbers without crashing or auto-blocking
        if (rawNumber.isEmpty() ||
            presentation == TelecomManager.PRESENTATION_RESTRICTED ||
            presentation == TelecomManager.PRESENTATION_UNKNOWN ||
            presentation == TelecomManager.PRESENTATION_PAYPHONE
        ) {
            allowCall(callDetails)
            return
        }

        val normalizedE164 = SpamClassifier.normalizeToE164(this, rawNumber)
        val isSavedContact = isNumberInContacts(normalizedE164, rawNumber)
        val isManuallyBlocked = isNumberBlocked(normalizedE164, rawNumber)
        val spamRecord = lookupLocalSpam(normalizedE164, rawNumber)
        val verificationStatus = getCarrierVerificationStatus(callDetails)
        val result = SpamClassifier.classify(
            context = this,
            isSavedContact = isSavedContact,
            spamRecord = spamRecord,
            carrierVerificationStatus = verificationStatus
        )
        val config = SpamClassifier.getConfig(this)

        val autoBlockSpam = result.classification == SpamClassification.CONFIRMED_SPAM &&
            config.autoBlockConfirmedSpam
        val shouldBlock = isManuallyBlocked || autoBlockSpam

        val response = CallResponse.Builder()
            .setDisallowCall(shouldBlock)
            .setRejectCall(shouldBlock)
            .setSkipCallLog(false)
            .setSkipNotification(shouldBlock)
            .build()

        if (!shouldBlock && result.classification != SpamClassification.SAFE) {
            postSpamWarningNotification(rawNumber, result)
        }

        // Record screening metadata locally (non-blocking, no network)
        recordScreeningSnapshot(
            rawNumber = rawNumber,
            e164 = normalizedE164,
            isSavedContact = isSavedContact,
            isManuallyBlocked = isManuallyBlocked,
            verificationStatus = verificationStatus,
            result = result
        )

        respondToCall(callDetails, response)
    }

    private fun allowCall(callDetails: Call.Details) {
        respondToCall(callDetails, CallResponse.Builder().build())
    }

    private fun isNumberInContacts(e164: String, raw: String): Boolean {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_CONTACTS)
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
                contentResolver.query(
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

    private fun isNumberBlocked(e164: String, raw: String): Boolean {
        return try {
            if (!BlockedNumberContract.canCurrentUserBlockNumbers(this)) return false
            BlockedNumberContract.isBlocked(this, raw) ||
                (e164 != raw && BlockedNumberContract.isBlocked(this, e164))
        } catch (_: Exception) {
            false
        }
    }

    private fun getCarrierVerificationStatus(callDetails: Call.Details): String {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            return "UNSUPPORTED"
        }
        return when (callDetails.callerNumberVerificationStatus) {
            Connection.VERIFICATION_STATUS_PASSED -> "PASSED"
            Connection.VERIFICATION_STATUS_FAILED -> "FAILED"
            else -> "NOT_VERIFIED"
        }
    }

    private fun lookupLocalSpam(e164: String, raw: String): SpamNumberEntity? {
        return try {
            val candidates = listOf(e164, raw).distinct().filter { it.isNotEmpty() }
            if (candidates.isEmpty()) null
            else SpamDatabase.getInstance(this).spamDao().findByAnyCandidateSync(candidates)
        } catch (_: Exception) {
            null
        }
    }

    private fun postSpamWarningNotification(rawNumber: String, result: SpamClassificationResult) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
            != PackageManager.PERMISSION_GRANTED
        ) {
            return
        }
        try {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
            val channelId = "spam_call_warnings"
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                nm.getNotificationChannel(channelId) == null
            ) {
                nm.createNotificationChannel(
                    NotificationChannel(
                        channelId,
                        "Spam call warnings",
                        NotificationManager.IMPORTANCE_HIGH
                    )
                )
            }
            val title = if (result.classification == SpamClassification.CONFIRMED_SPAM) {
                "Confirmed spam: $rawNumber"
            } else {
                "Suspected spam: $rawNumber"
            }
            val notif = NotificationCompat.Builder(this, channelId)
                .setSmallIcon(android.R.drawable.stat_sys_warning)
                .setContentTitle(title)
                .setContentText(result.reason)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .build()
            nm.notify(rawNumber.hashCode(), notif)
        } catch (_: Exception) {}
    }

    private fun recordScreeningSnapshot(
        rawNumber: String,
        e164: String,
        isSavedContact: Boolean,
        isManuallyBlocked: Boolean,
        verificationStatus: String,
        result: SpamClassificationResult
    ) {
        try {
            val prefs = getSharedPreferences("call_screening_last", Context.MODE_PRIVATE)
            prefs.edit()
                .putString("last_raw", rawNumber)
                .putString("last_e164", e164)
                .putBoolean("last_contact", isSavedContact)
                .putBoolean("last_blocked", isManuallyBlocked)
                .putString("last_verification", verificationStatus)
                .putString("last_classification", result.classification.name)
                .putString("last_spam_category", result.category)
                .putInt("last_spam_reports", result.reportCount)
                .putString("last_reason", result.reason)
                .putBoolean("last_marked_safe", result.userMarkedSafe)
                .putLong("last_timestamp", System.currentTimeMillis())
                .apply()
        } catch (_: Exception) {}
    }
}
