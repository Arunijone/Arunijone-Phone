package com.hostynphone

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager
import com.hostynphone.calllog.BlockedNumbersModule
import com.hostynphone.calllog.CallLogModule
import com.hostynphone.calls.CallModule
import com.hostynphone.contacts.ContactsModule
import com.hostynphone.dialer.DialerRoleModule
import com.hostynphone.spam.SpamModule
import com.hostynphone.utils.SystemUtilsModule

class HostynPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> = listOf(
        DialerRoleModule(reactContext),
        ContactsModule(reactContext),
        CallLogModule(reactContext),
        BlockedNumbersModule(reactContext),
        CallModule(reactContext),
        SystemUtilsModule(reactContext),
        SpamModule(reactContext),
    )

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
