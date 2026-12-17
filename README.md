# PhoneDialer

A complete, Material 3 Android Phone Dialer and Contacts application built with **React Native (TypeScript)** for the entire user interface and **Kotlin** native modules for Android system telephony, contacts, call history, and call screening integrations.

---

## Features

### Calling & In-Call Experience
- **Default Phone App (`ROLE_DIALER`)** with custom `InCallService` and `CallScreeningService`
- **Incoming Call Screen**: Lock-screen presentation, pulsing caller avatar, quick-reply message sheet, Answer / Decline controls
- **Outgoing & Ongoing Call Controls**: Live call timer, Mute, Speaker / Earpiece / Bluetooth / Headset audio routing, in-call DTMF Keypad, Hold, Add Call, Swap, and Merge conference calls
- **Dual-SIM Support**: SIM selection dialog when placing calls on dual-SIM devices
- **Proximity Sensor Lock**: Automatically turns off the screen when held to the ear during calls

### Keypad & T9 Search
- Numeric dialpad (`0–9`, `*`, `#`) with DTMF tones and haptic vibration
- Real-time **T9 contact name and phone number search** suggestions
- Long-press `0` for `+` and long-press `1` to dial carrier voicemail
- Clipboard phone-number detection chip and quick **Add to contacts**

### Recents & Contacts
- **Home / Recents**: Horizontally scrollable filter chips (**All**, **Missed**, **Contacts**, **Non-blocked**), collapsible **Favourites** quick-call row, day-grouped call history with relative timestamps, and long-press actions (Call, Message, Add to contacts, Copy, Block/Unblock, Delete)
- **Contacts**: Alphabetical contact list with **1-tap Call** button on each row, Favorites row, search by name or number, and full Contact Create / Edit screen
- **Contact Details**: Quick actions (Call, Message, Email), **Connected apps** (WhatsApp, WhatsApp Business, Telegram, Signal), full contact fields, per-contact call history, ringtone picker, send-to-voicemail toggle, vCard `.vcf` sharing, and number blocking

### Settings & Backup
- **Automatic & Manual Backup**: Export/import `.vcf` contacts and automatic folder backup via Storage Access Framework
- **Contacts Display**: Sort by first/last name, name format, prefer nicknames, per-account visibility & default account selection
- **Calls & Blocking**: Dialpad tones, dialpad vibration, block advertising (`400`) calls, blocked numbers manager (`BlockedNumberContract`), voicemail & calling account settings
- **Appearance**: System / Light / Dark theme and Android 12+ Material You Dynamic Color support

---

## Tech Stack

### Frontend
- **React Native** `0.89.1` & **React** `19.3.0`
- **TypeScript**
- **React Navigation** (`@react-navigation/native`, `@react-navigation/native-stack`)
- **React Native Reanimated** & **React Native Worklets**
- **React Native Gesture Handler**
- **React Native SVG** (custom Material vector icons)
- **React Native Safe Area Context**
- **AsyncStorage** (`@react-native-async-storage/async-storage`)

### Android Native (Kotlin)
- `TelecomManager`, `InCallService`, `CallScreeningService`, `RoleManager`
- `ContactsContract`, `CallLog.Calls`, `BlockedNumberContract`
- `ToneGenerator` (DTMF), `VibratorManager`, `RingtoneManager`, `DocumentFile` (SAF), `FileProvider`

---

## Project Structure

```text
Phone Dieler/
├── android/
│   └── app/src/main/java/com/hostynphone/
│       ├── calls/         # CallService (InCallService), CallManager, CallModule, ScreeningService
│       ├── contacts/      # ContactsContract CRUD, vCard share/import/export, SAF backup
│       ├── calllog/       # CallLogModule, BlockedNumbersModule
│       ├── dialer/        # DialerRoleModule, DynamicColorModule
│       └── utils/         # SystemUtilsModule (DTMF, haptics, messaging apps, intents)
├── src/
│   ├── components/        # Reusable Material 3 UI components (SegmentedGroup, Dialpad, Avatar, etc.)
│   ├── context/           # AppContext (global state, permissions, calls, settings)
│   ├── navigation/        # AppNavigator & in-call overlay management
│   ├── screens/           # Recents, Contacts, Keypad, ContactDetails, NumberDetails, Edit, InCall, Settings, BlockedNumbers
│   ├── services/          # TypeScript bridges to Kotlin NativeModules
│   ├── theme/             # Centralized colors, typography, spacing, dimensions, SVG icons
│   ├── types/             # TypeScript interfaces
│   └── utils/             # T9 search, phone normalization, date/time formatting
├── App.tsx
└── package.json
```

---

## Getting Started

### Prerequisites
- **Node.js** `>= 22.11.0` & **npm**
- **JDK 17** (`JAVA_HOME` configured)
- **Android SDK** (`ANDROID_HOME` configured, Platform `37`, Build-Tools `37.0.0`, `platform-tools`)

### 1. Install Dependencies
```powershell
npm install
```

### 2. Run on Android Device or Emulator
Open two terminals in the project root:

**Terminal 1 — Start Metro Bundler:**
```powershell
npm start
```

**Terminal 2 — Build & Launch on Android:**
```powershell
npm run android
```

---

## Building APKs

### Debug APK
```powershell
cd android
.\gradlew.bat assembleDebug
```
Output: `android\app\build\outputs\apk\debug\app-debug.apk`

### Standalone Release APK
```powershell
cd android
.\gradlew.bat assembleRelease
```
Output: `android\app\build\outputs\apk\release\app-release.apk`

### Install via ADB
```powershell
adb install -r android\app\build\outputs\apk\release\app-release.apk
```
*(For production distribution, configure a release keystore in `android/app/build.gradle` before running `assembleRelease`.)*
