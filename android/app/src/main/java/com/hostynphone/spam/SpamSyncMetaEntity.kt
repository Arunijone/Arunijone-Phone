package com.hostynphone.spam

data class SpamSyncMetaEntity(
    val id: Int = 1,
    val feedUrl: String,
    val feedVersion: String,
    val etag: String,
    val lastSyncAt: Long,
    val recordCount: Int
)
