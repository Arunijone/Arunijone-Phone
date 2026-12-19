package com.hostynphone.calls

import android.content.Context
import android.net.Uri
import android.provider.ContactsContract
import android.telecom.Call
import android.telecom.CallAudioState
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.util.concurrent.CopyOnWriteArrayList

object CallManager {
    private val calls = CopyOnWriteArrayList<Call>()
    private var inCallService: CallService? = null
    private var reactContext: ReactApplicationContext? = null
    private var audioState: CallAudioState? = null
    private val callIds = mutableMapOf<Call, String>()
    private var nextId = 1

    fun attachReactContext(ctx: ReactApplicationContext) {
        reactContext = ctx
        emitCalls()
        emitAudioState()
    }

    fun attachService(service: CallService?) {
        inCallService = service
    }

    fun onCallAdded(call: Call, context: Context) {
        if (!calls.contains(call)) {
            callIds[call] = "call_${nextId++}"
            calls.add(call)
            call.registerCallback(object : Call.Callback() {
                override fun onStateChanged(call: Call, state: Int) {
                    if (state != Call.STATE_RINGING) {
                        AdvancedCallFeatures.stopAll(context)
                    }
                    emitCalls()
                }
                override fun onDetailsChanged(call: Call, details: Call.Details) {
                    emitCalls()
                }
            })
            if (call.state == Call.STATE_RINGING) {
                val num = call.details?.handle?.schemeSpecificPart.orEmpty()
                val label = resolveDisplayName(context, num).ifEmpty { num }
                AdvancedCallFeatures.onRingingStarted(context, label)
            }
            emitCalls()
        }
    }

    fun onCallRemoved(call: Call) {
        calls.remove(call)
        callIds.remove(call)
        if (calls.isEmpty()) {
            reactContext?.let {
                AdvancedCallFeatures.stopAll(it)
                if (CallRecorder.isRecording) {
                    CallRecorder.stop(it)
                }
            }
        }
        emitCalls()
    }

    fun onAudioStateChanged(state: CallAudioState) {
        audioState = state
        emitAudioState()
    }

    private fun findCall(id: String): Call? =
        calls.firstOrNull { callIds[it] == id }

    fun answer(id: String) {
        findCall(id)?.answer(0)
    }

    fun reject(id: String, message: String?) {
        val call = findCall(id) ?: return
        if (message != null) {
            call.reject(true, message)
        } else {
            call.reject(false, null)
        }
    }

    fun end(id: String) {
        findCall(id)?.disconnect()
    }

    fun hold(id: String, hold: Boolean) {
        val call = findCall(id) ?: return
        if (hold) call.hold() else call.unhold()
    }

    fun swap() {
        val held = calls.firstOrNull { it.state == Call.STATE_HOLDING }
        held?.unhold()
    }

    fun merge() {
        val active = calls.firstOrNull { it.state == Call.STATE_ACTIVE }
        val held = calls.firstOrNull { it.state == Call.STATE_HOLDING }
        if (active != null && held != null) {
            active.conference(held)
        }
    }

    fun setMuted(muted: Boolean) {
        inCallService?.setMuted(muted)
    }

    fun setAudioRoute(route: String) {
        val r = when (route) {
            "speaker" -> CallAudioState.ROUTE_SPEAKER
            "bluetooth" -> CallAudioState.ROUTE_BLUETOOTH
            "wired" -> CallAudioState.ROUTE_WIRED_HEADSET
            else -> CallAudioState.ROUTE_EARPIECE
        }
        inCallService?.setAudioRoute(r)
    }

    fun playDtmf(id: String, digit: String) {
        val ch = digit.firstOrNull() ?: return
        findCall(id)?.playDtmfTone(ch)
    }

    fun stopDtmf(id: String) {
        findCall(id)?.stopDtmfTone()
    }

    private fun resolveDisplayName(context: Context, number: String): String {
        if (number.isBlank()) return ""
        try {
            val uri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number))
            context.contentResolver.query(
                uri,
                arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME),
                null, null, null
            )?.use { c ->
                if (c.moveToFirst()) return c.getString(0).orEmpty()
            }
        } catch (_: Exception) {}
        return ""
    }

    fun buildCallsArray(context: Context?): WritableArray {
        val arr = Arguments.createArray()
        for (call in calls) {
            val details = call.details
            val number = details?.handle?.schemeSpecificPart.orEmpty()
            var name = details?.callerDisplayName.orEmpty()
            var photoUri: String? = null
            var label: String? = number

            if (context != null && number.isNotEmpty()) {
                try {
                    val uri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number))
                    context.contentResolver.query(
                        uri,
                        arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME, ContactsContract.PhoneLookup.PHOTO_URI),
                        null, null, null
                    )?.use { c ->
                        if (c.moveToFirst()) {
                            name = c.getString(0).orEmpty().ifEmpty { name }
                            photoUri = c.getString(1)
                        }
                    }
                } catch (_: Exception) {}
            }

            val phase = when (call.state) {
                Call.STATE_RINGING -> "ringing"
                Call.STATE_DIALING -> "dialing"
                Call.STATE_CONNECTING -> "connecting"
                Call.STATE_ACTIVE -> "active"
                Call.STATE_HOLDING -> "holding"
                Call.STATE_DISCONNECTING -> "disconnecting"
                Call.STATE_DISCONNECTED -> "ended"
                else -> "connecting"
            }

            val caps = details?.callCapabilities ?: 0
            val map = Arguments.createMap().apply {
                putString("id", callIds[call] ?: "")
                putString("number", number)
                putString("name", name.ifEmpty { number.ifEmpty { "Unknown" } })
                putString("label", label)
                putString("photoUri", photoUri)
                putString("phase", phase)
                val connectTime = details?.connectTimeMillis ?: 0L
                if (connectTime > 0L) putDouble("startedAt", connectTime.toDouble()) else putNull("startedAt")
                putBoolean("isConference", call.children.isNotEmpty())
                putBoolean("isCommercial", false)
                putBoolean("canHold", (caps and Call.Details.CAPABILITY_HOLD) != 0)
                putBoolean("canSwap", calls.size > 1)
                putBoolean("canMerge", (caps and Call.Details.CAPABILITY_MERGE_CONFERENCE) != 0)
            }
            arr.pushMap(map)
        }
        return arr
    }

    fun buildAudioMap(): WritableMap {
        val st = audioState
        val route = when (st?.route) {
            CallAudioState.ROUTE_SPEAKER -> "speaker"
            CallAudioState.ROUTE_BLUETOOTH -> "bluetooth"
            CallAudioState.ROUTE_WIRED_HEADSET -> "wired"
            else -> "earpiece"
        }
        val supported = Arguments.createArray()
        val mask = st?.supportedRouteMask ?: (CallAudioState.ROUTE_EARPIECE or CallAudioState.ROUTE_SPEAKER)
        if ((mask and CallAudioState.ROUTE_EARPIECE) != 0) supported.pushString("earpiece")
        if ((mask and CallAudioState.ROUTE_SPEAKER) != 0) supported.pushString("speaker")
        if ((mask and CallAudioState.ROUTE_BLUETOOTH) != 0) supported.pushString("bluetooth")
        if ((mask and CallAudioState.ROUTE_WIRED_HEADSET) != 0) supported.pushString("wired")

        return Arguments.createMap().apply {
            putBoolean("isMuted", st?.isMuted ?: false)
            putString("route", route)
            putArray("supportedRoutes", supported)
        }
    }

    private fun emitCalls() {
        val ctx = reactContext ?: return
        if (!ctx.hasActiveReactInstance()) return
        ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("onCallsChanged", buildCallsArray(ctx))
    }

    private fun emitAudioState() {
        val ctx = reactContext ?: return
        if (!ctx.hasActiveReactInstance()) return
        ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("onAudioStateChanged", buildAudioMap())
    }
}
