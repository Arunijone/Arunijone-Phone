package com.hostynphone.calllog

import android.annotation.SuppressLint
import android.content.Context
import android.net.Uri
import android.provider.CallLog
import android.provider.ContactsContract
import android.telecom.TelecomManager
import android.telephony.PhoneNumberUtils
import com.facebook.react.bridge.*
import java.util.*

class CallLogModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "CallLogModule"

    private fun mapCallType(type: Int): String = when (type) {
        CallLog.Calls.OUTGOING_TYPE -> "outgoing"
        CallLog.Calls.INCOMING_TYPE -> "incoming"
        CallLog.Calls.MISSED_TYPE -> "missed"
        CallLog.Calls.REJECTED_TYPE -> "rejected"
        CallLog.Calls.BLOCKED_TYPE -> "blocked"
        CallLog.Calls.VOICEMAIL_TYPE -> "voicemail"
        else -> "incoming"
    }

    @SuppressLint("MissingPermission")
    @ReactMethod
    fun getRecents(missedOnly: Boolean, promise: Promise) {
        try {
            val cr = reactContext.contentResolver
            val selection = if (missedOnly) "${CallLog.Calls.TYPE} = ${CallLog.Calls.MISSED_TYPE}" else null
            val arr = Arguments.createArray()

            // Group consecutive calls on the same day with the same normalized number & type
            data class GroupEntry(
                val id: String,
                val ids: MutableList<String>,
                val number: String,
                val formatted: String,
                val name: String?,
                val contactId: String?,
                val photoUri: String?,
                val type: String,
                val date: Long,
                val duration: Long,
                val dayKey: Long
            )

            val groups = mutableListOf<GroupEntry>()

            cr.query(
                CallLog.Calls.CONTENT_URI,
                arrayOf(
                    CallLog.Calls._ID,
                    CallLog.Calls.NUMBER,
                    CallLog.Calls.CACHED_NAME,
                    CallLog.Calls.CACHED_PHOTO_URI,
                    CallLog.Calls.TYPE,
                    CallLog.Calls.DATE,
                    CallLog.Calls.DURATION
                ),
                selection,
                null,
                "${CallLog.Calls.DATE} DESC LIMIT 250"
            )?.use { c ->
                while (c.moveToNext()) {
                    val id = c.getString(0) ?: continue
                    val number = c.getString(1).orEmpty()
                    val cachedName = c.getString(2)
                    val photoUri = c.getString(3)
                    val typeInt = c.getInt(4)
                    val type = mapCallType(typeInt)
                    val date = c.getLong(5)
                    val duration = c.getLong(6)
                    val dayKey = date / 86400000L

                    val prev = groups.lastOrNull()
                    if (prev != null && prev.dayKey == dayKey && prev.type == type &&
                        PhoneNumberUtils.compare(prev.number, number)
                    ) {
                        prev.ids.add(id)
                        continue
                    }

                    var contactId: String? = null
                    var resolvedName = cachedName
                    var resolvedPhoto = photoUri
                    if (number.isNotEmpty()) {
                        try {
                            val lookupUri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number))
                            cr.query(
                                lookupUri,
                                arrayOf(ContactsContract.PhoneLookup.CONTACT_ID, ContactsContract.PhoneLookup.DISPLAY_NAME, ContactsContract.PhoneLookup.PHOTO_URI),
                                null, null, null
                            )?.use { lc ->
                                if (lc.moveToFirst()) {
                                    contactId = lc.getString(0)
                                    resolvedName = lc.getString(1) ?: resolvedName
                                    resolvedPhoto = lc.getString(2) ?: resolvedPhoto
                                }
                            }
                        } catch (_: Exception) {}
                    }

                    @Suppress("DEPRECATION")
                    val formatted = PhoneNumberUtils.formatNumber(number) ?: number

                    groups.add(
                        GroupEntry(
                            id = id,
                            ids = mutableListOf(id),
                            number = number,
                            formatted = formatted,
                            name = resolvedName,
                            contactId = contactId,
                            photoUri = resolvedPhoto,
                            type = type,
                            date = date,
                            duration = duration,
                            dayKey = dayKey
                        )
                    )
                }
            }

            for (g in groups) {
                val idsArr = Arguments.createArray()
                g.ids.forEach { idsArr.pushString(it) }
                arr.pushMap(Arguments.createMap().apply {
                    putString("id", g.id)
                    putArray("ids", idsArr)
                    putString("number", g.number)
                    putString("formattedNumber", g.formatted)
                    putString("name", g.name)
                    putString("contactId", g.contactId)
                    putString("photoUri", g.photoUri)
                    putString("type", g.type)
                    putDouble("date", g.date.toDouble())
                    putDouble("duration", g.duration.toDouble())
                    putInt("count", g.ids.size)
                    putBoolean("isCommercial", false)
                    putBoolean("isBlocked", g.type == "blocked")
                })
            }

            promise.resolve(arr)
        } catch (e: Exception) {
            promise.resolve(Arguments.createArray())
        }
    }

    @SuppressLint("MissingPermission")
    @ReactMethod
    fun getHistoryForNumbers(numbers: ReadableArray, promise: Promise) {
        try {
            val targets = mutableListOf<String>()
            for (i in 0 until numbers.size()) {
                numbers.getString(i)?.let { targets.add(it) }
            }
            val arr = Arguments.createArray()
            if (targets.isEmpty()) {
                promise.resolve(arr)
                return
            }

            reactContext.contentResolver.query(
                CallLog.Calls.CONTENT_URI,
                arrayOf(CallLog.Calls._ID, CallLog.Calls.NUMBER, CallLog.Calls.TYPE, CallLog.Calls.DATE, CallLog.Calls.DURATION),
                null,
                null,
                "${CallLog.Calls.DATE} DESC LIMIT 150"
            )?.use { c ->
                while (c.moveToNext()) {
                    val id = c.getString(0) ?: continue
                    val num = c.getString(1).orEmpty()
                    if (targets.none { PhoneNumberUtils.compare(it, num) }) continue

                    val idsArr = Arguments.createArray().apply { pushString(id) }
                    @Suppress("DEPRECATION")
                    val formatted = PhoneNumberUtils.formatNumber(num) ?: num
                    arr.pushMap(Arguments.createMap().apply {
                        putString("id", id)
                        putArray("ids", idsArr)
                        putString("number", num)
                        putString("formattedNumber", formatted)
                        putString("name", null)
                        putString("contactId", null)
                        putString("photoUri", null)
                        putString("type", mapCallType(c.getInt(2)))
                        putDouble("date", c.getLong(3).toDouble())
                        putDouble("duration", c.getLong(4).toDouble())
                        putInt("count", 1)
                        putBoolean("isCommercial", false)
                        putBoolean("isBlocked", false)
                    })
                }
            }
            promise.resolve(arr)
        } catch (e: Exception) {
            promise.resolve(Arguments.createArray())
        }
    }

    @SuppressLint("MissingPermission")
    @ReactMethod
    fun deleteCallLogIds(ids: ReadableArray, promise: Promise) {
        try {
            val list = mutableListOf<String>()
            for (i in 0 until ids.size()) {
                ids.getString(i)?.let { list.add(it) }
            }
            if (list.isEmpty()) {
                promise.resolve(true)
                return
            }
            val placeholders = list.joinToString(",") { "?" }
            val deleted = reactContext.contentResolver.delete(
                CallLog.Calls.CONTENT_URI,
                "${CallLog.Calls._ID} IN ($placeholders)",
                list.toTypedArray()
            )
            promise.resolve(deleted > 0)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @SuppressLint("MissingPermission")
    @ReactMethod
    fun clearCallLog(promise: Promise) {
        try {
            reactContext.contentResolver.delete(CallLog.Calls.CONTENT_URI, null, null)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @SuppressLint("MissingPermission")
    @ReactMethod
    fun getLastOutgoingNumber(promise: Promise) {
        try {
            promise.resolve(CallLog.Calls.getLastOutgoingCall(reactContext).orEmpty())
        } catch (e: Exception) {
            promise.resolve("")
        }
    }

    @SuppressLint("MissingPermission")
    @ReactMethod
    fun clearMissedCallNotifications() {
        try {
            val tm = reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
            tm?.cancelMissedCallsNotification()
        } catch (_: Exception) {}
    }
}
