package com.hostynphone.spam

data class SpamNumberEntity(
    val phoneNumber: String,
    val category: String,
    val reportCount: Int,
    val confidenceScore: Double,
    val source: String,
    val firstReportedAt: Long,
    val lastUpdatedAt: Long,
    val verificationStatus: String,
    val userMarkedSafe: Boolean = false
)
