package com.hostynphone.dialer

import android.app.Activity
import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.telecom.TelecomManager
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.*

class DialerRoleModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext), ActivityEventListener {

    private var rolePromise: Promise? = null
    private var screeningRolePromise: Promise? = null

    init {
        reactContext.addActivityEventListener(this)
    }

    override fun getName(): String = "DialerRoleModule"

    @ReactMethod
    fun isDefaultDialer(promise: Promise) {
        try {
            val tm = reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
            promise.resolve(tm?.defaultDialerPackage == reactContext.packageName)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun requestDefaultDialer(promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.resolve(false)
            return
        }
        val tm = reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
        if (tm?.defaultDialerPackage == reactContext.packageName) {
            promise.resolve(true)
            return
        }
        rolePromise = promise
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val rm = reactContext.getSystemService(RoleManager::class.java)
                if (rm != null && rm.isRoleAvailable(RoleManager.ROLE_DIALER) && !rm.isRoleHeld(RoleManager.ROLE_DIALER)) {
                    activity.startActivityForResult(rm.createRequestRoleIntent(RoleManager.ROLE_DIALER), REQ_ROLE)
                    return
                }
            }
            val intent = Intent(TelecomManager.ACTION_CHANGE_DEFAULT_DIALER).apply {
                putExtra(TelecomManager.EXTRA_CHANGE_DEFAULT_DIALER_PACKAGE_NAME, reactContext.packageName)
            }
            activity.startActivityForResult(intent, REQ_ROLE)
        } catch (e: Exception) {
            rolePromise = null
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun isCallScreeningApp(promise: Promise) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            val tm = reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
            promise.resolve(tm?.defaultDialerPackage == reactContext.packageName)
            return
        }
        try {
            val rm = reactContext.getSystemService(RoleManager::class.java)
            promise.resolve(rm != null && rm.isRoleHeld(RoleManager.ROLE_CALL_SCREENING))
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun requestCallScreeningRole(promise: Promise) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            requestDefaultDialer(promise)
            return
        }
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.resolve(false)
            return
        }
        try {
            val rm = reactContext.getSystemService(RoleManager::class.java)
            if (rm == null || !rm.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING)) {
                promise.resolve(false)
                return
            }
            if (rm.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)) {
                promise.resolve(true)
                return
            }
            screeningRolePromise = promise
            activity.startActivityForResult(
                rm.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING),
                REQ_SCREENING_ROLE
            )
        } catch (e: Exception) {
            screeningRolePromise = null
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun getDynamicColors(isDark: Boolean, promise: Promise) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            promise.resolve(null)
            return
        }
        try {
            fun hex(resId: Int): String {
                val color = ContextCompat.getColor(reactContext, resId)
                return String.format("#%06X", 0xFFFFFF and color)
            }

            val map = Arguments.createMap()
            if (isDark) {
                map.putString("primary", hex(android.R.color.system_accent1_200))
                map.putString("onPrimary", hex(android.R.color.system_accent1_800))
                map.putString("primaryContainer", hex(android.R.color.system_accent1_700))
                map.putString("onPrimaryContainer", hex(android.R.color.system_accent1_100))
                map.putString("secondary", hex(android.R.color.system_accent2_200))
                map.putString("secondaryContainer", hex(android.R.color.system_accent2_700))
                map.putString("onSecondaryContainer", hex(android.R.color.system_accent2_100))
                map.putString("tertiary", hex(android.R.color.system_accent3_200))
                map.putString("tertiaryContainer", hex(android.R.color.system_accent3_700))
                map.putString("onTertiaryContainer", hex(android.R.color.system_accent3_100))
                map.putString("background", hex(android.R.color.system_neutral1_900))
                map.putString("surface", hex(android.R.color.system_neutral1_900))
                map.putString("onSurface", hex(android.R.color.system_neutral1_100))
                map.putString("onSurfaceVariant", hex(android.R.color.system_neutral2_200))
                map.putString("surfaceContainerLow", hex(android.R.color.system_neutral1_800))
                map.putString("surfaceContainer", hex(android.R.color.system_neutral1_800))
                map.putString("surfaceContainerHigh", hex(android.R.color.system_neutral1_700))
                map.putString("surfaceContainerHighest", hex(android.R.color.system_neutral1_700))
            } else {
                map.putString("primary", hex(android.R.color.system_accent1_600))
                map.putString("onPrimary", hex(android.R.color.system_accent1_0))
                map.putString("primaryContainer", hex(android.R.color.system_accent1_100))
                map.putString("onPrimaryContainer", hex(android.R.color.system_accent1_900))
                map.putString("secondary", hex(android.R.color.system_accent2_600))
                map.putString("secondaryContainer", hex(android.R.color.system_accent2_100))
                map.putString("onSecondaryContainer", hex(android.R.color.system_accent2_900))
                map.putString("tertiary", hex(android.R.color.system_accent3_600))
                map.putString("tertiaryContainer", hex(android.R.color.system_accent3_100))
                map.putString("onTertiaryContainer", hex(android.R.color.system_accent3_900))
                map.putString("background", hex(android.R.color.system_neutral1_100))
                map.putString("surface", hex(android.R.color.system_neutral1_100))
                map.putString("onSurface", hex(android.R.color.system_neutral1_900))
                map.putString("onSurfaceVariant", hex(android.R.color.system_neutral2_700))
                map.putString("surfaceContainerLow", hex(android.R.color.system_neutral1_50))
                map.putString("surfaceContainer", hex(android.R.color.system_neutral1_0))
                map.putString("surfaceContainerHigh", hex(android.R.color.system_neutral1_100))
                map.putString("surfaceContainerHighest", hex(android.R.color.system_neutral1_200))
            }
            promise.resolve(map)
        } catch (e: Exception) {
            promise.resolve(null)
        }
    }

    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == REQ_ROLE) {
            val tm = reactContext.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
            rolePromise?.resolve(tm?.defaultDialerPackage == reactContext.packageName)
            rolePromise = null
        } else if (requestCode == REQ_SCREENING_ROLE) {
            val held = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val rm = reactContext.getSystemService(RoleManager::class.java)
                rm != null && rm.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)
            } else {
                false
            }
            screeningRolePromise?.resolve(held)
            screeningRolePromise = null
        }
    }

    override fun onNewIntent(intent: Intent) {}

    companion object {
        private const val REQ_ROLE = 4101
        private const val REQ_SCREENING_ROLE = 4102
    }
}
