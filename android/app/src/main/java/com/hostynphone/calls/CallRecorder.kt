package com.hostynphone.calls

import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaMetadataRetriever
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.os.Build
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import org.json.JSONObject
import java.io.File

object CallRecorder {
    private var recorder: MediaRecorder? = null
    private var currentFile: File? = null
    private var currentNumber: String = ""
    private var currentName: String = ""
    private var startedAt: Long = 0L
    private var player: MediaPlayer? = null
    private var playbackCompleted: Boolean = false

    val isRecording: Boolean
        get() = recorder != null

    private fun recordingsDir(context: Context): File {
        val base = context.getExternalFilesDir("recordings") ?: File(context.filesDir, "recordings")
        if (!base.exists()) base.mkdirs()
        return base
    }

    @Synchronized
    fun start(context: Context, number: String, name: String): Boolean {
        if (recorder != null) return true
        val dir = recordingsDir(context)
        val ts = System.currentTimeMillis()
        val file = File(dir, "rec_$ts.m4a")

        val sources = if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
            listOf(
                MediaRecorder.AudioSource.VOICE_CALL,
                MediaRecorder.AudioSource.VOICE_COMMUNICATION,
                MediaRecorder.AudioSource.MIC
            )
        } else {
            listOf(
                MediaRecorder.AudioSource.MIC,
                MediaRecorder.AudioSource.VOICE_RECOGNITION,
                MediaRecorder.AudioSource.VOICE_COMMUNICATION
            )
        }

        for (src in sources) {
            var mr: MediaRecorder? = null
            try {
                mr = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    MediaRecorder(context)
                } else {
                    @Suppress("DEPRECATION")
                    MediaRecorder()
                }
                mr.setAudioSource(src)
                mr.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                mr.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
                mr.setAudioEncodingBitRate(96000)
                mr.setAudioSamplingRate(44100)
                mr.setOutputFile(file.absolutePath)
                mr.prepare()
                mr.start()

                recorder = mr
                currentFile = file
                currentNumber = number
                currentName = name
                startedAt = ts
                return true
            } catch (_: Exception) {
                try { mr?.release() } catch (_: Exception) {}
                if (file.exists()) file.delete()
            }
        }
        return false
    }

    @Synchronized
    fun stop(context: Context): WritableMap? {
        val mr = recorder ?: return null
        val file = currentFile
        val ts = startedAt
        val num = currentNumber
        val nm = currentName

        recorder = null
        currentFile = null
        startedAt = 0L

        try { mr.stop() } catch (_: Exception) {}
        try { mr.release() } catch (_: Exception) {}

        if (file == null || !file.exists() || file.length() == 0L) {
            file?.delete()
            return null
        }

        val durationMs = readDuration(file)
        val meta = JSONObject().apply {
            put("id", file.nameWithoutExtension)
            put("fileName", file.name)
            put("filePath", file.absolutePath)
            put("number", num)
            put("name", nm.ifEmpty { num.ifEmpty { "Unknown" } })
            put("date", ts)
            put("durationMs", durationMs)
            put("sizeBytes", file.length())
        }
        File(file.parentFile, "${file.nameWithoutExtension}.json").writeText(meta.toString())

        return jsonToMap(meta)
    }

    private fun readDuration(file: File): Long {
        val mmr = MediaMetadataRetriever()
        return try {
            mmr.setDataSource(file.absolutePath)
            mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
        } catch (_: Exception) {
            0L
        } finally {
            try { mmr.release() } catch (_: Exception) {}
        }
    }

    private fun jsonToMap(obj: JSONObject): WritableMap = Arguments.createMap().apply {
        putString("id", obj.optString("id"))
        putString("fileName", obj.optString("fileName"))
        putString("filePath", obj.optString("filePath"))
        putString("number", obj.optString("number"))
        putString("name", obj.optString("name"))
        putDouble("date", obj.optDouble("date", 0.0))
        putDouble("durationMs", obj.optDouble("durationMs", 0.0))
        putDouble("sizeBytes", obj.optDouble("sizeBytes", 0.0))
        putString("transcript", obj.optString("transcript", ""))
    }

    fun list(context: Context): WritableArray {
        val arr = Arguments.createArray()
        val dir = recordingsDir(context)
        val files = dir.listFiles { f -> f.extension == "m4a" }
            ?.sortedByDescending { it.lastModified() }
            ?: emptyList()

        for (f in files) {
            val metaFile = File(dir, "${f.nameWithoutExtension}.json")
            if (metaFile.exists()) {
                try {
                    val obj = JSONObject(metaFile.readText())
                    arr.pushMap(jsonToMap(obj))
                    continue
                } catch (_: Exception) {}
            }
            arr.pushMap(Arguments.createMap().apply {
                putString("id", f.nameWithoutExtension)
                putString("fileName", f.name)
                putString("filePath", f.absolutePath)
                putString("number", "")
                putString("name", f.nameWithoutExtension)
                putDouble("date", f.lastModified().toDouble())
                putDouble("durationMs", readDuration(f).toDouble())
                putDouble("sizeBytes", f.length().toDouble())
            })
        }
        return arr
    }

    fun delete(context: Context, id: String): Boolean {
        val dir = recordingsDir(context)
        val audio = File(dir, "$id.m4a")
        val meta = File(dir, "$id.json")
        meta.delete()
        return audio.delete()
    }

    fun deleteAll(context: Context): Boolean {
        stopPlayback()
        val dir = recordingsDir(context)
        dir.listFiles()?.forEach { it.delete() }
        return true
    }

    fun saveTranscript(context: Context, id: String, transcript: String): Boolean {
        return try {
            val dir = recordingsDir(context)
            val audio = File(dir, "$id.m4a")
            val metaFile = File(dir, "$id.json")
            val obj = if (metaFile.exists()) {
                JSONObject(metaFile.readText())
            } else {
                JSONObject().apply {
                    put("id", id)
                    put("fileName", audio.name)
                    put("filePath", audio.absolutePath)
                    put("number", "")
                    put("name", id)
                    put("date", audio.lastModified())
                    put("durationMs", if (audio.exists()) readDuration(audio) else 0L)
                    put("sizeBytes", if (audio.exists()) audio.length() else 0L)
                }
            }
            obj.put("transcript", transcript)
            metaFile.writeText(obj.toString())
            true
        } catch (_: Exception) {
            false
        }
    }

    fun share(context: Context, filePath: String): Boolean {
        val f = File(filePath)
        if (!f.exists()) return false
        return try {
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", f)
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "audio/mp4"
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            val chooser = Intent.createChooser(intent, "Share call recording").apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(chooser)
            true
        } catch (_: Exception) {
            false
        }
    }

    @Synchronized
    fun play(context: Context, filePath: String): Boolean {
        stopPlayback()
        val f = File(filePath)
        if (!f.exists() || f.length() == 0L) return false
        return try {
            val am = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
            if (am != null && am.mode != AudioManager.MODE_IN_CALL) {
                am.mode = AudioManager.MODE_NORMAL
            }
            val mp = MediaPlayer()
            mp.setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build()
            )
            mp.setDataSource(filePath)
            mp.prepare()
            mp.setVolume(1.0f, 1.0f)
            playbackCompleted = false
            mp.setOnCompletionListener {
                playbackCompleted = true
                stopPlayback()
            }
            mp.start()
            player = mp
            true
        } catch (_: Exception) {
            false
        }
    }

    @Synchronized
    fun pausePlayback(): Boolean {
        return try {
            val mp = player ?: return false
            if (mp.isPlaying) {
                mp.pause()
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    @Synchronized
    fun resumePlayback(): Boolean {
        return try {
            val mp = player ?: return false
            if (!mp.isPlaying) {
                mp.start()
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    @Synchronized
    fun seekTo(positionMs: Int): Boolean {
        return try {
            val mp = player ?: return false
            val dur = mp.duration
            val clamped = positionMs.coerceIn(0, if (dur > 0) dur else positionMs)
            mp.seekTo(clamped)
            true
        } catch (_: Exception) {
            false
        }
    }

    @Synchronized
    fun getPlaybackStatus(): WritableMap = Arguments.createMap().apply {
        val mp = player
        val playing = try { mp?.isPlaying == true } catch (_: Exception) { false }
        val pos = try { mp?.currentPosition ?: 0 } catch (_: Exception) { 0 }
        val dur = try { mp?.duration ?: 0 } catch (_: Exception) { 0 }
        putBoolean("isPlaying", playing)
        putBoolean("active", mp != null)
        putBoolean("completed", playbackCompleted)
        putInt("positionMs", pos)
        putInt("durationMs", dur)
    }

    @Synchronized
    fun stopPlayback() {
        try { player?.stop() } catch (_: Exception) {}
        try { player?.release() } catch (_: Exception) {}
        player = null
    }
}
