package com.hostynphone.calls

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.speech.tts.TextToSpeech
import android.telecom.TelecomManager
import java.util.Locale

object AdvancedCallFeatures {
    private const val PREFS = "advanced_call_prefs"
    private const val KEY_FLIP = "flip_to_silence"
    private const val KEY_ANNOUNCE = "caller_id_announcement" // "never" | "headset" | "always"

    private var sensorManager: SensorManager? = null
    private var flipListener: SensorEventListener? = null
    private var tts: TextToSpeech? = null
    private var ringerMutedByFlip = false

    fun isFlipToSilenceEnabled(context: Context): Boolean {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getBoolean(KEY_FLIP, false)
    }

    fun getCallerIdAnnouncementMode(context: Context): String {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_ANNOUNCE, "never") ?: "never"
    }

    fun saveSettings(context: Context, flipToSilence: Boolean?, announcementMode: String?) {
        val ed = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
        if (flipToSilence != null) ed.putBoolean(KEY_FLIP, flipToSilence)
        if (announcementMode != null) ed.putString(KEY_ANNOUNCE, announcementMode)
        ed.apply()
    }

    fun onRingingStarted(context: Context, callerLabel: String) {
        if (isFlipToSilenceEnabled(context)) {
            startFlipDetector(context.applicationContext)
        }
        val mode = getCallerIdAnnouncementMode(context)
        if (mode == "always" || (mode == "headset" && isHeadsetConnected(context))) {
            speakCaller(context.applicationContext, callerLabel)
        }
    }

    fun stopAll(context: Context) {
        stopFlipDetector()
        stopTts()
        if (ringerMutedByFlip) {
            ringerMutedByFlip = false
            try {
                val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
                am?.adjustStreamVolume(AudioManager.STREAM_RING, AudioManager.ADJUST_UNMUTE, 0)
            } catch (_: Exception) {}
        }
    }

    private fun isHeadsetConnected(context: Context): Boolean {
        val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return false
        val devices = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
        return devices.any {
            it.type == AudioDeviceInfo.TYPE_WIRED_HEADSET ||
                it.type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES ||
                it.type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP ||
                it.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO ||
                (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
                    it.type == AudioDeviceInfo.TYPE_BLE_HEADSET)
        }
    }

    private fun startFlipDetector(appCtx: Context) {
        stopFlipDetector()
        val sm = appCtx.getSystemService(Context.SENSOR_SERVICE) as? SensorManager ?: return
        val accel = sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER) ?: return
        var sawFaceUp = false
        var triggered = false

        val listener = object : SensorEventListener {
            override fun onSensorChanged(event: SensorEvent) {
                if (triggered) return
                val z = event.values[2]
                if (z > 3.5f) {
                    sawFaceUp = true
                } else if (sawFaceUp && z < -7.0f) {
                    triggered = true
                    silenceRinger(appCtx)
                    stopFlipDetector()
                }
            }

            override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
        }
        sensorManager = sm
        flipListener = listener
        sm.registerListener(listener, accel, SensorManager.SENSOR_DELAY_NORMAL)
    }

    private fun stopFlipDetector() {
        val listener = flipListener
        if (listener != null) {
            try {
                sensorManager?.unregisterListener(listener)
            } catch (_: Exception) {}
        }
        flipListener = null
    }

    private fun silenceRinger(context: Context) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val tm = context.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
                @Suppress("DEPRECATION")
                tm?.silenceRinger()
                return
            }
        } catch (_: Exception) {}

        try {
            val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
            am?.adjustStreamVolume(AudioManager.STREAM_RING, AudioManager.ADJUST_MUTE, 0)
            ringerMutedByFlip = true
        } catch (_: Exception) {}
    }

    private fun speakCaller(appCtx: Context, callerLabel: String) {
        stopTts()
        val text = if (callerLabel.isBlank()) {
            "Incoming call"
        } else {
            "Incoming call from $callerLabel"
        }
        var instance: TextToSpeech? = null
        instance = TextToSpeech(appCtx) { status ->
            if (status == TextToSpeech.SUCCESS) {
                try {
                    instance?.language = Locale.getDefault()
                    instance?.speak(text, TextToSpeech.QUEUE_FLUSH, null, "caller_id_tts")
                } catch (_: Exception) {}
            }
        }
        tts = instance
    }

    private fun stopTts() {
        try {
            tts?.stop()
            tts?.shutdown()
        } catch (_: Exception) {}
        tts = null
    }
}
