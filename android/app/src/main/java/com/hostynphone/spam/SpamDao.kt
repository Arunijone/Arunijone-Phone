package com.hostynphone.spam

import android.content.ContentValues
import android.database.Cursor
import android.database.sqlite.SQLiteDatabase

class SpamDao(private val dbHelper: SpamDatabase) {

    private fun readEntity(c: Cursor): SpamNumberEntity = SpamNumberEntity(
        phoneNumber = c.getString(0),
        category = c.getString(1),
        reportCount = c.getInt(2),
        confidenceScore = c.getDouble(3),
        source = c.getString(4),
        firstReportedAt = c.getLong(5),
        lastUpdatedAt = c.getLong(6),
        verificationStatus = c.getString(7),
        userMarkedSafe = c.getInt(8) == 1
    )

    private fun toValues(item: SpamNumberEntity): ContentValues = ContentValues().apply {
        put("phoneNumber", item.phoneNumber)
        put("category", item.category)
        put("reportCount", item.reportCount)
        put("confidenceScore", item.confidenceScore)
        put("source", item.source)
        put("firstReportedAt", item.firstReportedAt)
        put("lastUpdatedAt", item.lastUpdatedAt)
        put("verificationStatus", item.verificationStatus)
        put("userMarkedSafe", if (item.userMarkedSafe) 1 else 0)
    }

    fun findByNumberSync(e164: String): SpamNumberEntity? {
        val db = dbHelper.readableDatabase
        db.rawQuery(
            "SELECT phoneNumber, category, reportCount, confidenceScore, source, firstReportedAt, lastUpdatedAt, verificationStatus, userMarkedSafe FROM spam_numbers WHERE phoneNumber = ? LIMIT 1",
            arrayOf(e164)
        ).use { c ->
            return if (c.moveToFirst()) readEntity(c) else null
        }
    }

    fun findByAnyCandidateSync(candidates: List<String>): SpamNumberEntity? {
        if (candidates.isEmpty()) return null
        val placeholders = candidates.joinToString(",") { "?" }
        val db = dbHelper.readableDatabase
        db.rawQuery(
            "SELECT phoneNumber, category, reportCount, confidenceScore, source, firstReportedAt, lastUpdatedAt, verificationStatus, userMarkedSafe FROM spam_numbers WHERE phoneNumber IN ($placeholders) LIMIT 1",
            candidates.toTypedArray()
        ).use { c ->
            return if (c.moveToFirst()) readEntity(c) else null
        }
    }

    fun upsertAll(items: List<SpamNumberEntity>) {
        if (items.isEmpty()) return
        val db = dbHelper.writableDatabase
        db.beginTransaction()
        try {
            for (item in items) {
                db.insertWithOnConflict("spam_numbers", null, toValues(item), SQLiteDatabase.CONFLICT_REPLACE)
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    fun upsert(item: SpamNumberEntity) {
        val db = dbHelper.writableDatabase
        db.insertWithOnConflict("spam_numbers", null, toValues(item), SQLiteDatabase.CONFLICT_REPLACE)
    }

    fun setUserMarkedSafe(e164: String, safe: Boolean, now: Long) {
        val db = dbHelper.writableDatabase
        val values = ContentValues().apply {
            put("userMarkedSafe", if (safe) 1 else 0)
            put("lastUpdatedAt", now)
        }
        db.update("spam_numbers", values, "phoneNumber = ?", arrayOf(e164))
    }

    fun getAll(): List<SpamNumberEntity> {
        val list = ArrayList<SpamNumberEntity>()
        val db = dbHelper.readableDatabase
        db.rawQuery(
            "SELECT phoneNumber, category, reportCount, confidenceScore, source, firstReportedAt, lastUpdatedAt, verificationStatus, userMarkedSafe FROM spam_numbers ORDER BY lastUpdatedAt DESC",
            null
        ).use { c ->
            while (c.moveToNext()) {
                list.add(readEntity(c))
            }
        }
        return list
    }

    fun count(): Int {
        val db = dbHelper.readableDatabase
        db.rawQuery("SELECT COUNT(*) FROM spam_numbers", null).use { c ->
            return if (c.moveToFirst()) c.getInt(0) else 0
        }
    }

    fun deleteBySourcePreservingSafe(source: String) {
        val db = dbHelper.writableDatabase
        db.delete("spam_numbers", "source = ? AND userMarkedSafe = 0", arrayOf(source))
    }

    fun getSyncMeta(): SpamSyncMetaEntity? {
        val db = dbHelper.readableDatabase
        db.rawQuery(
            "SELECT id, feedUrl, feedVersion, etag, lastSyncAt, recordCount FROM spam_sync_meta WHERE id = 1 LIMIT 1",
            null
        ).use { c ->
            if (!c.moveToFirst()) return null
            return SpamSyncMetaEntity(
                id = c.getInt(0),
                feedUrl = c.getString(1),
                feedVersion = c.getString(2),
                etag = c.getString(3),
                lastSyncAt = c.getLong(4),
                recordCount = c.getInt(5)
            )
        }
    }

    fun saveSyncMeta(meta: SpamSyncMetaEntity) {
        val db = dbHelper.writableDatabase
        val values = ContentValues().apply {
            put("id", meta.id)
            put("feedUrl", meta.feedUrl)
            put("feedVersion", meta.feedVersion)
            put("etag", meta.etag)
            put("lastSyncAt", meta.lastSyncAt)
            put("recordCount", meta.recordCount)
        }
        db.insertWithOnConflict("spam_sync_meta", null, values, SQLiteDatabase.CONFLICT_REPLACE)
    }
}
