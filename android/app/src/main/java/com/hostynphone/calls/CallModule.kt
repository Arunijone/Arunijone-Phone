package com.hostynphone.calls

import android.annotation.SuppressLint
import android.content.Context
import android.net.Uri
import android.os.Bundle
import android.telecom.PhoneAccount
import android.telecom.PhoneAccountHandle
import android.telecom.TelecomManager
import com.facebook.react.bridge.*

class CallModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    init {
        CallManager.attachReactContext(reactContext)
    }

    override fun getName(): String = "CallModule"

    @SuppressLint("MissingPermission")
    @ReactMethod
    fun placeCall(number: String, phoneAccountId: String?, promise: Promise) {
        try {
            val tm = reactContext.getSystemService(Context.TELECOM_SERVICE) as TelecomManager
            val uri = Uri.fromParts(PhoneAccount.SCHEME_TEL, number, null)
            val extras = Bundle()
            if (!phoneAccountId.isNullOrEmpty()) {
                val handle = tm.callCapablePhoneAccounts.firstOrNull { it.id == phoneAccountId }
                if (handle != null) {
                    extras.putParcelable(TelecomManager.EXTRA_PHONE_ACCOUNT_HANDLE, handle)
                }
            }
            tm.placeCall(uri, extras)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @SuppressLint("MissingPermission")
    @ReactMethod
    fun callVoicemail(promise: Promise) {
        try {
            val tm = reactContext.getSystemService(Context.TELECOM_SERVICE) as TelecomManager
            val uri = Uri.fromParts(PhoneAccount.SCHEME_VOICEMAIL, "", null)
            tm.placeCall(uri, Bundle())
            promise.resolve(true)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @SuppressLint("MissingPermission")
    @ReactMethod
    fun getSimAccounts(promise: Promise) {
        try {
            val tm = reactContext.getSystemService(Context.TELECOM_SERVICE) as TelecomManager
            val handles: List<PhoneAccountHandle> = tm.callCapablePhoneAccounts
            val arr = Arguments.createArray()
            handles.forEachIndexed { idx, handle ->
                val account = tm.getPhoneAccount(handle)
                arr.pushMap(Arguments.createMap().apply {
                    putString("id", handle.id)
                    putString("label", account?.label?.toString() ?: "SIM ${idx + 1}")
                    putInt("slotIndex", idx)
                })
            }
            promise.resolve(arr)
        } catch (e: Exception) {
            promise.resolve(Arguments.createArray())
        }
    }

    @ReactMethod
    fun getCalls(promise: Promise) {
        promise.resolve(CallManager.buildCallsArray(reactContext))
    }

    @ReactMethod
    fun getAudioState(promise: Promise) {
        promise.resolve(CallManager.buildAudioMap())
    }

    @ReactMethod fun answerCall(callId: String) = CallManager.answer(callId)
    @ReactMethod fun rejectCall(callId: String, message: String?) = CallManager.reject(callId, message)
    @ReactMethod fun endCall(callId: String) = CallManager.end(callId)
    @ReactMethod fun holdCall(callId: String, hold: Boolean) = CallManager.hold(callId, hold)
    @ReactMethod fun swapCalls() = CallManager.swap()
    @ReactMethod fun mergeCalls() = CallManager.merge()
    @ReactMethod fun setMuted(muted: Boolean) = CallManager.setMuted(muted)
    @ReactMethod fun setAudioRoute(route: String) = CallManager.setAudioRoute(route)
    @ReactMethod fun playDtmf(callId: String, digit: String) = CallManager.playDtmf(callId, digit)
    @ReactMethod fun stopDtmf(callId: String) = CallManager.stopDtmf(callId)
    @ReactMethod fun addListener(eventName: String) {}
    @ReactMethod fun removeListeners(count: Int) {}

    @ReactMethod
    fun startRecording(number: String, name: String, promise: Promise) {
        promise.resolve(CallRecorder.start(reactContext, number, name))
    }

    @ReactMethod
    fun stopRecording(promise: Promise) {
        promise.resolve(CallRecorder.stop(reactContext))
    }

    @ReactMethod
    fun isRecording(promise: Promise) {
        promise.resolve(CallRecorder.isRecording)
    }

    @ReactMethod
    fun getRecordings(promise: Promise) {
        promise.resolve(CallRecorder.list(reactContext))
    }

    @ReactMethod
    fun deleteRecording(id: String, promise: Promise) {
        promise.resolve(CallRecorder.delete(reactContext, id))
    }

    @ReactMethod
    fun deleteAllRecordings(promise: Promise) {
        promise.resolve(CallRecorder.deleteAll(reactContext))
    }

    @ReactMethod
    fun playRecording(filePath: String, promise: Promise) {
        promise.resolve(CallRecorder.play(reactContext, filePath))
    }

    @ReactMethod
    fun pausePlayback(promise: Promise) {
        promise.resolve(CallRecorder.pausePlayback())
    }

    @ReactMethod
    fun resumePlayback(promise: Promise) {
        promise.resolve(CallRecorder.resumePlayback())
    }

    @ReactMethod
    fun seekPlayback(positionMs: Int, promise: Promise) {
        promise.resolve(CallRecorder.seekTo(positionMs))
    }

    @ReactMethod
    fun getPlaybackStatus(promise: Promise) {
        promise.resolve(CallRecorder.getPlaybackStatus())
    }

    @ReactMethod
    fun stopPlayback() {
        CallRecorder.stopPlayback()
    }

    @ReactMethod
    fun saveTranscript(id: String, transcript: String, promise: Promise) {
        promise.resolve(CallRecorder.saveTranscript(reactContext, id, transcript))
    }

    @ReactMethod
    fun shareRecording(filePath: String, promise: Promise) {
        promise.resolve(CallRecorder.share(reactContext, filePath))
    }
}
