package com.hostynphone.calllog

import android.content.ContentValues
import android.net.Uri
import android.provider.BlockedNumberContract
import android.provider.ContactsContract
import android.telephony.PhoneNumberUtils
import com.facebook.react.bridge.*

class BlockedNumbersModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "BlockedNumbersModule"

    @ReactMethod
    fun canBlock(promise: Promise) {
        try {
            promise.resolve(BlockedNumberContract.canCurrentUserBlockNumbers(reactContext))
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun getBlockedNumbers(promise: Promise) {
        try {
            if (!BlockedNumberContract.canCurrentUserBlockNumbers(reactContext)) {
                promise.resolve(Arguments.createArray())
                return
            }
            val arr = Arguments.createArray()
            val cr = reactContext.contentResolver
            cr.query(
                BlockedNumberContract.BlockedNumbers.CONTENT_URI,
                arrayOf(
                    BlockedNumberContract.BlockedNumbers.COLUMN_ID,
                    BlockedNumberContract.BlockedNumbers.COLUMN_ORIGINAL_NUMBER
                ),
                null,
                null,
                "${BlockedNumberContract.BlockedNumbers.COLUMN_ID} DESC"
            )?.use { c ->
                while (c.moveToNext()) {
                    val id = c.getString(0) ?: continue
                    val num = c.getString(1).orEmpty()
                    var contactName: String? = null
                    try {
                        val lookupUri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(num))
                        cr.query(lookupUri, arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME), null, null, null)?.use { lc ->
                            if (lc.moveToFirst()) contactName = lc.getString(0)
                        }
                    } catch (_: Exception) {}

                    @Suppress("DEPRECATION")
                    val formatted = PhoneNumberUtils.formatNumber(num) ?: num
                    arr.pushMap(Arguments.createMap().apply {
                        putString("id", id)
                        putString("number", num)
                        putString("formattedNumber", formatted)
                        putString("contactName", contactName)
                    })
                }
            }
            promise.resolve(arr)
        } catch (e: Exception) {
            promise.resolve(Arguments.createArray())
        }
    }

    @ReactMethod
    fun blockNumber(number: String, promise: Promise) {
        try {
            if (!BlockedNumberContract.canCurrentUserBlockNumbers(reactContext)) {
                promise.resolve(false)
                return
            }
            val values = ContentValues().apply {
                put(BlockedNumberContract.BlockedNumbers.COLUMN_ORIGINAL_NUMBER, number)
            }
            val inserted = reactContext.contentResolver.insert(BlockedNumberContract.BlockedNumbers.CONTENT_URI, values)
            promise.resolve(inserted != null)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun unblockNumber(number: String, promise: Promise) {
        try {
            if (!BlockedNumberContract.canCurrentUserBlockNumbers(reactContext)) {
                promise.resolve(false)
                return
            }
            val count = BlockedNumberContract.unblock(reactContext, number)
            promise.resolve(count > 0)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }
}
