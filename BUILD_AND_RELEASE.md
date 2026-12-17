# Building & Installing PhoneDialer (React Native + Kotlin)

## Prerequisites

1. **JDK 17** (`JAVA_HOME` pointing to your JDK 17 installation, e.g. `C:\Program Files\Java\jdk-17`).
2. **Android SDK** (`ANDROID_HOME` pointing to your Android SDK, with Platform 37 / Build-Tools 37.0.0 and Platform-Tools/`adb`).
3. **Node.js >= 22.11.0** and npm dependencies installed (`npm install`).

Set environment variables in PowerShell before building if not set globally:
```powershell
$env:JAVA_HOME = "C:\Program Files\Java\jdk-17"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
```

---

## 1. Debug APK

```powershell
cd "f:\freelance\Contact app\PhoneDialer\android"
.\gradlew.bat assembleDebug
```

Output APK:
`android\app\build\outputs\apk\debug\app-debug.apk`

---

## 2. Release APK & Signing Configuration

1. Generate a release keystore (do **not** commit `.keystore` / `.jks` files or passwords to version control):
```powershell
keytool -genkeypair -v -storetype PKCS12 -keystore hostyn-release.keystore -alias hostyn -keyalg RSA -keysize 2048 -validity 10000
```

2. Configure signing in `android/gradle.properties` (or via environment variables) and reference it in `android/app/build.gradle`:
```groovy
signingConfigs {
    release {
        storeFile file(MYAPP_UPLOAD_STORE_FILE)
        storePassword MYAPP_UPLOAD_STORE_PASSWORD
        keyAlias MYAPP_UPLOAD_KEY_ALIAS
        keyPassword MYAPP_UPLOAD_KEY_PASSWORD
    }
}
```

3. Build the Release APK:
```powershell
cd "f:\freelance\Contact app\PhoneDialer\android"
.\gradlew.bat assembleRelease
```

Output APK:
`android\app\build\outputs\apk\release\app-release.apk`

---

## 3. Installing & Testing on a Physical Android Device (ADB)

1. Enable **Developer Options** and **USB Debugging** on your Android phone.
2. Verify device connection:
```powershell
adb devices
```
3. Install the Debug APK:
```powershell
adb install -r "f:\freelance\Contact app\PhoneDialer\android\app\build\outputs\apk\debug\app-debug.apk"
```
4. View live logs (React Native + Kotlin Telecom/Contacts):
```powershell
adb logcat *:S ReactNative:V ReactNativeJS:V AndroidRuntime:E
```
5. Open **HostynPhone**, grant Contacts & Phone permissions, and accept the **Set as default phone app** prompt to enable `InCallService`, `CallScreeningService`, call history, and `BlockedNumberContract`.
