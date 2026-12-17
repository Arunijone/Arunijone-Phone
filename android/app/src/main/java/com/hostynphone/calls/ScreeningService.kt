package com.hostynphone.calls

import android.provider.BlockedNumberContract
import android.telecom.Call
import android.telecom.CallScreeningService

class ScreeningService : CallScreeningService() {
    override fun onScreenCall(callDetails: Call.Details) {
        val number = callDetails.handle?.schemeSpecificPart.orEmpty()
        var shouldBlock = false
        try {
            if (number.isNotEmpty() && BlockedNumberContract.canCurrentUserBlockNumbers(this)) {
                shouldBlock = BlockedNumberContract.isBlocked(this, number)
            }
        } catch (_: Exception) {}

        val response = CallResponse.Builder()
            .setDisallowCall(shouldBlock)
            .setRejectCall(shouldBlock)
            .setSkipNotification(shouldBlock)
            .build()
        respondToCall(callDetails, response)
    }
}
