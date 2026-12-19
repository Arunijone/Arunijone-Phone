package com.hostynphone.spam

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper

class SpamDatabase private constructor(context: Context) :
    SQLiteOpenHelper(context.applicationContext, "spam_detection.db", null, 1) {

    private val dao by lazy { SpamDao(this) }

    fun spamDao(): SpamDao = dao

    fun runInTransaction(block: () -> Unit) {
        val db = writableDatabase
        db.beginTransaction()
        try {
            block()
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS spam_numbers (
                phoneNumber TEXT PRIMARY KEY NOT NULL,
                category TEXT NOT NULL,
                reportCount INTEGER NOT NULL,
                confidenceScore REAL NOT NULL,
                source TEXT NOT NULL,
                firstReportedAt INTEGER NOT NULL,
                lastUpdatedAt INTEGER NOT NULL,
                verificationStatus TEXT NOT NULL,
                userMarkedSafe INTEGER NOT NULL DEFAULT 0
            )
            """.trimIndent()
        )
        db.execSQL(
            "CREATE UNIQUE INDEX IF NOT EXISTS index_spam_numbers_phoneNumber ON spam_numbers(phoneNumber)"
        )
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS spam_sync_meta (
                id INTEGER PRIMARY KEY NOT NULL,
                feedUrl TEXT NOT NULL,
                feedVersion TEXT NOT NULL,
                etag TEXT NOT NULL,
                lastSyncAt INTEGER NOT NULL,
                recordCount INTEGER NOT NULL
            )
            """.trimIndent()
        )
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        db.execSQL("DROP TABLE IF EXISTS spam_numbers")
        db.execSQL("DROP TABLE IF EXISTS spam_sync_meta")
        onCreate(db)
    }

    companion object {
        @Volatile
        private var INSTANCE: SpamDatabase? = null

        fun getInstance(context: Context): SpamDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: SpamDatabase(context).also { INSTANCE = it }
            }
        }
    }
}
