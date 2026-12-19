package com.hostynphone.utils

import android.Manifest
import android.app.Activity
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioManager
import android.media.ToneGenerator
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.ContactsContract
import android.provider.Settings
import android.speech.RecognizerIntent
import android.telecom.PhoneAccount
import android.telecom.TelecomManager
import android.telecom.VideoProfile
import android.telephony.TelephonyManager
import android.view.textclassifier.TextClassifier
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.*

class SystemUtilsModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext), ActivityEventListener {

    private var toneGenerator: ToneGenerator? = null
    private var voicePromise: Promise? = null

    init {
        reactContext.addActivityEventListener(this)
    }

    override fun getName(): String = "SystemUtilsModule"

    @ReactMethod
    fun playDialpadTone(digit: String) {
        try {
            if (toneGenerator == null) {
                toneGenerator = ToneGenerator(AudioManager.STREAM_DTMF, 70)
            }
            val ch = digit.firstOrNull() ?: return
            val tone = when (ch) {
                in '0'..'9' -> ToneGenerator.TONE_DTMF_0 + (ch - '0')
                '*' -> ToneGenerator.TONE_DTMF_S
                '#' -> ToneGenerator.TONE_DTMF_P
                else -> return
            }
            toneGenerator?.startTone(tone, 120)
        } catch (_: Exception) {}
    }

    @ReactMethod
    fun performHapticTap() {
        try {
            val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                (reactContext.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                reactContext.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            }
            vibrator?.vibrate(VibrationEffect.createOneShot(18, VibrationEffect.DEFAULT_AMPLITUDE))
        } catch (_: Exception) {}
    }

    @ReactMethod
    fun openSms(number: String, body: String?) {
        val intent = Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:${Uri.encode(number)}")).apply {
            if (!body.isNullOrEmpty()) putExtra("sms_body", body)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try { reactContext.startActivity(intent) } catch (_: Exception) {}
    }

    @ReactMethod
    fun openEmail(email: String) {
        val intent = Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:${Uri.encode(email)}")).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try { reactContext.startActivity(intent) } catch (_: Exception) {}
    }

    @ReactMethod
    fun openUrl(url: String) {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try { reactContext.startActivity(intent) } catch (_: Exception) {}
    }

    @ReactMethod
    fun openAppSettings() {
        val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", reactContext.packageName, null)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try { reactContext.startActivity(intent) } catch (_: Exception) {}
    }

    @ReactMethod
    fun openVoicemailSettings() {
        val intent = Intent(TelephonyManager.ACTION_CONFIGURE_VOICEMAIL).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try { reactContext.startActivity(intent) } catch (_: Exception) {}
    }

    @ReactMethod
    fun openCallingAccountsSettings() {
        val intent = Intent(TelecomManager.ACTION_CHANGE_PHONE_ACCOUNTS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try { reactContext.startActivity(intent) } catch (_: Exception) {}
    }

    @ReactMethod
    fun getInstalledMessagingApps(promise: Promise) {
        val candidates = listOf(
            Triple("maps", "com.google.android.apps.maps", "Maps"),
            Triple("meet", "com.google.android.apps.tachyon", "Meet"),
            Triple("meet_alt", "com.google.android.apps.meetings", "Meet"),
            Triple("whatsapp_biz", "com.whatsapp.w4b", "WhatsApp Business"),
            Triple("whatsapp", "com.whatsapp", "WhatsApp"),
            Triple("telegram", "org.telegram.messenger", "Telegram"),
            Triple("signal", "org.thoughtcrime.securesms", "Signal")
        )
        val pm = reactContext.packageManager
        val arr = Arguments.createArray()
        val seenIds = mutableSetOf<String>()
        for ((rawId, pkg, label) in candidates) {
            val id = if (rawId == "meet_alt") "meet" else rawId
            if (id in seenIds) continue
            try {
                pm.getPackageInfo(pkg, 0)
                seenIds.add(id)
                arr.pushMap(Arguments.createMap().apply {
                    putString("id", id)
                    putString("packageName", pkg)
                    putString("label", label)
                    putBoolean("installed", true)
                })
            } catch (_: PackageManager.NameNotFoundException) {}
        }
        promise.resolve(arr)
    }

    private fun isPackageInstalled(pkg: String): Boolean {
        return try {
            reactContext.packageManager.getPackageInfo(pkg, 0)
            true
        } catch (_: PackageManager.NameNotFoundException) {
            false
        }
    }

    private fun hasContactsPermission(): Boolean {
        return ContextCompat.checkSelfPermission(
            reactContext,
            Manifest.permission.READ_CONTACTS
        ) == PackageManager.PERMISSION_GRANTED
    }

    private fun resolveActionResult(promise: Promise, status: String, message: String) {
        promise.resolve(Arguments.createMap().apply {
            putString("status", status)
            putString("message", message)
        })
    }

    private fun findDataRowId(
        target: String,
        mimeTypes: List<String>,
        preferredAccountType: String? = null
    ): Pair<Long, String>? {
        if (target.isBlank() || mimeTypes.isEmpty() || !hasContactsPermission()) return null
        val targetDigits = target.filter { it.isDigit() }
        val tail10 = if (targetDigits.length >= 10) targetDigits.takeLast(10) else targetDigits
        val placeholders = mimeTypes.joinToString(",") { "?" }
        val selection = "${ContactsContract.Data.MIMETYPE} IN ($placeholders)"
        var fallbackMatch: Pair<Long, String>? = null
        try {
            reactContext.contentResolver.query(
                ContactsContract.Data.CONTENT_URI,
                arrayOf(
                    ContactsContract.Data._ID,
                    ContactsContract.Data.MIMETYPE,
                    ContactsContract.Data.DATA1,
                    ContactsContract.Data.DATA3,
                    ContactsContract.RawContacts.ACCOUNT_TYPE
                ),
                selection,
                mimeTypes.toTypedArray(),
                null
            )?.use { cursor ->
                while (cursor.moveToNext()) {
                    val id = cursor.getLong(0)
                    val mime = cursor.getString(1) ?: continue
                    val d1 = cursor.getString(2).orEmpty()
                    val d3 = cursor.getString(3).orEmpty()
                    val accType = cursor.getString(4).orEmpty()

                    val emailMatch = target.contains("@") &&
                        (d1.equals(target, true) || d3.equals(target, true))
                    val rowDigits = d1.filter { it.isDigit() }
                    val phoneMatch = tail10.isNotEmpty() && rowDigits.endsWith(tail10)

                    if (emailMatch || phoneMatch) {
                        if (preferredAccountType == null || accType.equals(preferredAccountType, true)) {
                            return id to mime
                        }
                        if (fallbackMatch == null) {
                            fallbackMatch = id to mime
                        }
                    }
                }
            }
        } catch (_: Exception) {}
        return fallbackMatch
    }

    @ReactMethod
    fun startMeetCall(packageName: String, target: String, isVideo: Boolean, promise: Promise) {
        val pkg = when {
            packageName.isNotBlank() && isPackageInstalled(packageName) -> packageName
            isPackageInstalled("com.google.android.apps.tachyon") -> "com.google.android.apps.tachyon"
            isPackageInstalled("com.google.android.apps.meetings") -> "com.google.android.apps.meetings"
            else -> {
                resolveActionResult(promise, "not_installed", "Google Meet is not installed")
                return
            }
        }

        if (!hasContactsPermission()) {
            val launch = reactContext.packageManager.getLaunchIntentForPackage(pkg)?.apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (launch != null) {
                try {
                    reactContext.startActivity(launch)
                    resolveActionResult(promise, "opened_app", "Contacts permission missing; opened Google Meet")
                    return
                } catch (_: Exception) {}
            }
            resolveActionResult(promise, "failed", "Unable to open Google Meet")
            return
        }

        val meetMimes = if (isVideo) {
            listOf(
                "vnd.android.cursor.item/com.google.android.apps.tachyon.phone",
                "vnd.android.cursor.item/com.google.android.apps.meetings.video",
                "vnd.android.cursor.item/com.google.android.apps.tachyon.video"
            )
        } else {
            listOf(
                "vnd.android.cursor.item/com.google.android.apps.tachyon.phone",
                "vnd.android.cursor.item/com.google.android.apps.meetings.audio",
                "vnd.android.cursor.item/com.google.android.apps.tachyon.audio"
            )
        }
        val row = findDataRowId(target, meetMimes)
        if (row != null) {
            val (dataId, mime) = row
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(ContentUris.withAppendedId(ContactsContract.Data.CONTENT_URI, dataId), mime)
                setPackage(pkg)
                putExtra("com.google.android.apps.tachyon.extra.IS_AUDIO_ONLY", !isVideo)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (intent.resolveActivity(reactContext.packageManager) != null) {
                try {
                    reactContext.startActivity(intent)
                    resolveActionResult(promise, "direct_call", "")
                    return
                } catch (_: Exception) {}
            }
        }

        val callUri = if (target.contains("@")) {
            Uri.parse("mailto:${Uri.encode(target)}")
        } else if (target.isNotBlank()) {
            Uri.parse("tel:${Uri.encode(target)}")
        } else null

        if (callUri != null) {
            val callIntent = Intent("com.google.android.apps.tachyon.action.CALL", callUri).apply {
                setPackage(pkg)
                putExtra("com.google.android.apps.tachyon.extra.IS_AUDIO_ONLY", !isVideo)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (callIntent.resolveActivity(reactContext.packageManager) != null) {
                try {
                    reactContext.startActivity(callIntent)
                    resolveActionResult(promise, "direct_call", "")
                    return
                } catch (_: Exception) {}
            }
        }

        val launch = reactContext.packageManager.getLaunchIntentForPackage(pkg)?.apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        if (launch != null) {
            try {
                reactContext.startActivity(launch)
                resolveActionResult(
                    promise,
                    "opened_app",
                    "Direct Meet calling unavailable for this contact; opened Google Meet"
                )
                return
            } catch (_: Exception) {}
        }
        resolveActionResult(promise, "failed", "Unable to open Google Meet")
    }

    @ReactMethod
    fun openWhatsAppAction(packageName: String, number: String, action: String, promise: Promise) {
        val pkg = when {
            packageName.isNotBlank() && isPackageInstalled(packageName) -> packageName
            isPackageInstalled("com.whatsapp.w4b") -> "com.whatsapp.w4b"
            isPackageInstalled("com.whatsapp") -> "com.whatsapp"
            else -> {
                resolveActionResult(promise, "not_installed", "WhatsApp is not installed")
                return
            }
        }
        val digitsOnly = number.filter { it.isDigit() }
        if (digitsOnly.isEmpty()) {
            resolveActionResult(promise, "failed", "No valid phone number for this contact")
            return
        }

        if ((action == "video" || action == "voice") && hasContactsPermission()) {
            val mimes = if (action == "video") {
                listOf(
                    "vnd.android.cursor.item/vnd.com.whatsapp.w4b.video.call",
                    "vnd.android.cursor.item/vnd.com.whatsapp.video.call"
                )
            } else {
                listOf(
                    "vnd.android.cursor.item/vnd.com.whatsapp.w4b.voip.call",
                    "vnd.android.cursor.item/vnd.com.whatsapp.voip.call"
                )
            }
            val row = findDataRowId(number, mimes, preferredAccountType = pkg)
            if (row != null) {
                val (dataId, foundMime) = row
                val callIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(
                        ContentUris.withAppendedId(ContactsContract.Data.CONTENT_URI, dataId),
                        foundMime
                    )
                    setPackage(pkg)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                if (callIntent.resolveActivity(reactContext.packageManager) != null) {
                    try {
                        reactContext.startActivity(callIntent)
                        resolveActionResult(promise, "direct_call", "")
                        return
                    } catch (_: Exception) {}
                }
            }
        }

        val chatIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$digitsOnly")).apply {
            setPackage(pkg)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            reactContext.startActivity(chatIntent)
            val status = if (action == "message") "opened_chat" else "fallback_chat"
            val msg = if (action == "message") "" else "Direct WhatsApp call unavailable; opened chat"
            resolveActionResult(promise, status, msg)
        } catch (_: Exception) {
            val launch = reactContext.packageManager.getLaunchIntentForPackage(pkg)?.apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (launch != null) {
                try {
                    reactContext.startActivity(launch)
                    resolveActionResult(promise, "opened_app", "Opened WhatsApp")
                    return
                } catch (_: Exception) {}
            }
            resolveActionResult(promise, "failed", "Unable to open WhatsApp")
        }
    }

    @ReactMethod
    fun openMessagingApp(packageName: String, number: String) {
        if (packageName == "com.google.android.apps.maps") {
            val launch = reactContext.packageManager.getLaunchIntentForPackage(packageName)?.apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (launch != null) try { reactContext.startActivity(launch) } catch (_: Exception) {}
            return
        }
        if (packageName == "com.google.android.apps.tachyon" || packageName == "com.google.android.apps.meetings") {
            startVideoCall(number)
            return
        }
        val clean = number.filter { it.isDigit() || it == '+' }
        val digitsOnly = number.filter { it.isDigit() }
        val uri = when {
            packageName.startsWith("com.whatsapp") -> Uri.parse("https://wa.me/$digitsOnly")
            packageName.startsWith("org.telegram") -> Uri.parse("https://t.me/$clean")
            else -> Uri.parse("smsto:${Uri.encode(number)}")
        }
        val intent = Intent(Intent.ACTION_VIEW, uri).apply {
            setPackage(packageName)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            reactContext.startActivity(intent)
        } catch (_: Exception) {
            val fallback = reactContext.packageManager.getLaunchIntentForPackage(packageName)?.apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (fallback != null) try { reactContext.startActivity(fallback) } catch (_: Exception) {}
        }
    }

    @ReactMethod
    fun getAppVersion(promise: Promise) {
        try {
            val info = reactContext.packageManager.getPackageInfo(reactContext.packageName, 0)
            promise.resolve(info.versionName ?: "1.0.0")
        } catch (_: Exception) {
            promise.resolve("1.0.0")
        }
    }

    @ReactMethod
    fun hasClipboardPhoneNumber(promise: Promise) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            promise.resolve(false)
            return
        }
        try {
            val cm = reactContext.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
            val desc = cm?.primaryClipDescription
            if (desc == null || System.currentTimeMillis() - desc.timestamp > 3600_000L) {
                promise.resolve(false)
                return
            }
            val isPhone = desc.classificationStatus == ClipDescription.CLASSIFICATION_COMPLETE &&
                desc.getConfidenceScore(TextClassifier.TYPE_PHONE) >= 0.5f
            promise.resolve(isPhone)
        } catch (_: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun getClipboardText(promise: Promise) {
        try {
            val cm = reactContext.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
            val text = cm?.primaryClip?.getItemAt(0)?.coerceToText(reactContext)?.toString().orEmpty()
            promise.resolve(text)
        } catch (_: Exception) {
            promise.resolve("")
        }
    }

    @ReactMethod
    fun startVoiceSearch(promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.resolve("")
            return
        }
        voicePromise = promise
        try {
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_PROMPT, "Say a contact name")
            }
            activity.startActivityForResult(intent, REQ_VOICE)
        } catch (_: Exception) {
            voicePromise = null
            promise.resolve("")
        }
    }

    @ReactMethod
    fun getAdvancedCallSettings(promise: Promise) {
        promise.resolve(Arguments.createMap().apply {
            putBoolean("flipToSilence", com.hostynphone.calls.AdvancedCallFeatures.isFlipToSilenceEnabled(reactContext))
            putString("callerIdAnnouncement", com.hostynphone.calls.AdvancedCallFeatures.getCallerIdAnnouncementMode(reactContext))
        })
    }

    @ReactMethod
    fun setAdvancedCallSettings(map: ReadableMap, promise: Promise) {
        val flip = if (map.hasKey("flipToSilence")) map.getBoolean("flipToSilence") else null
        val ann = if (map.hasKey("callerIdAnnouncement")) map.getString("callerIdAnnouncement") else null
        com.hostynphone.calls.AdvancedCallFeatures.saveSettings(reactContext, flip, ann)
        promise.resolve(true)
    }

    @ReactMethod
    fun startVideoCall(number: String) {
        val pm = reactContext.packageManager
        val digitsOnly = number.filter { it.isDigit() }

        // 1. Try Google Meet / Duo if installed
        val meetPkgs = listOf("com.google.android.apps.tachyon", "com.google.android.apps.meetings")
        for (pkg in meetPkgs) {
            try {
                pm.getPackageInfo(pkg, 0)
                val dialIntent = Intent(Intent.ACTION_VIEW, Uri.parse("tel:${Uri.encode(number)}")).apply {
                    setPackage(pkg)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                try {
                    reactContext.startActivity(dialIntent)
                    return
                } catch (_: Exception) {
                    val launch = pm.getLaunchIntentForPackage(pkg)?.apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    if (launch != null) {
                        reactContext.startActivity(launch)
                        return
                    }
                }
            } catch (_: PackageManager.NameNotFoundException) {}
        }

        // 2. Fallback to WhatsApp chat for that number
        val waPkgs = listOf("com.whatsapp", "com.whatsapp.w4b")
        for (pkg in waPkgs) {
            try {
                pm.getPackageInfo(pkg, 0)
                val waIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$digitsOnly")).apply {
                    setPackage(pkg)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                reactContext.startActivity(waIntent)
                return
            } catch (_: Exception) {}
        }

        android.os.Handler(android.os.Looper.getMainLooper()).post {
            android.widget.Toast.makeText(
                reactContext,
                "Install Google Meet or WhatsApp for video calls",
                android.widget.Toast.LENGTH_SHORT
            ).show()
        }
    }

    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == REQ_VOICE) {
            val text = if (resultCode == Activity.RESULT_OK) {
                data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull().orEmpty()
            } else ""
            voicePromise?.resolve(text)
            voicePromise = null
        }
    }

    override fun onNewIntent(intent: Intent) {}

    companion object {
        private const val REQ_VOICE = 4201
    }
}
