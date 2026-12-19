package com.hostynphone.contacts

import android.app.Activity
import android.content.ContentProviderOperation
import android.content.ContentUris
import android.content.ContentValues
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.RingtoneManager
import android.net.Uri
import android.provider.ContactsContract
import android.provider.ContactsContract.CommonDataKinds.*
import android.util.Base64
import androidx.core.content.FileProvider
import androidx.documentfile.provider.DocumentFile
import com.facebook.react.bridge.*
import java.io.ByteArrayOutputStream
import java.io.File
import java.text.SimpleDateFormat
import java.util.*

class ContactsModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext), ActivityEventListener {

    private var ringtonePromise: Promise? = null
    private var folderPromise: Promise? = null
    private var importPromise: Promise? = null
    private var exportPromise: Promise? = null
    private var photoPromise: Promise? = null

    init {
        reactContext.addActivityEventListener(this)
    }

    override fun getName(): String = "ContactsModule"

    @ReactMethod
    fun getContacts(
        sortOrder: String,
        nameFormat: String,
        preferNicknames: Boolean,
        hiddenAccounts: ReadableArray,
        promise: Promise
    ) {
        try {
            val hidden = mutableSetOf<String>()
            for (i in 0 until hiddenAccounts.size()) {
                hiddenAccounts.getString(i)?.let { hidden.add(it) }
            }

            val cr = reactContext.contentResolver
            val contactsMap = LinkedHashMap<String, MutableMap<String, Any?>>()

            val sortCol = if (sortOrder == "familyFirst") {
                ContactsContract.Contacts.SORT_KEY_ALTERNATIVE
            } else {
                ContactsContract.Contacts.SORT_KEY_PRIMARY
            }
            val displayCol = if (nameFormat == "familyFirst") {
                ContactsContract.Contacts.DISPLAY_NAME_ALTERNATIVE
            } else {
                ContactsContract.Contacts.DISPLAY_NAME_PRIMARY
            }

            cr.query(
                ContactsContract.Contacts.CONTENT_URI,
                arrayOf(
                    ContactsContract.Contacts._ID,
                    displayCol,
                    sortCol,
                    ContactsContract.Contacts.PHOTO_THUMBNAIL_URI,
                    ContactsContract.Contacts.STARRED
                ),
                null,
                null,
                "$sortCol COLLATE LOCALIZED ASC"
            )?.use { c ->
                val idIdx = c.getColumnIndex(ContactsContract.Contacts._ID)
                val nameIdx = c.getColumnIndex(displayCol)
                val sortIdx = c.getColumnIndex(sortCol)
                val photoIdx = c.getColumnIndex(ContactsContract.Contacts.PHOTO_THUMBNAIL_URI)
                val starIdx = c.getColumnIndex(ContactsContract.Contacts.STARRED)
                while (c.moveToNext()) {
                    val id = c.getString(idIdx) ?: continue
                    val name = c.getString(nameIdx).orEmpty()
                    val sortKey = c.getString(sortIdx).orEmpty().ifEmpty { name }
                    contactsMap[id] = mutableMapOf(
                        "id" to id,
                        "name" to name,
                        "sortKey" to sortKey,
                        "photoUri" to c.getString(photoIdx),
                        "starred" to (c.getInt(starIdx) == 1),
                        "numbers" to mutableListOf<String>(),
                        "otherNames" to mutableListOf<String>()
                    )
                }
            }

            // Attach phone numbers
            cr.query(
                Phone.CONTENT_URI,
                arrayOf(Phone.CONTACT_ID, Phone.NUMBER),
                null,
                null,
                null
            )?.use { c ->
                val idIdx = c.getColumnIndex(Phone.CONTACT_ID)
                val numIdx = c.getColumnIndex(Phone.NUMBER)
                while (c.moveToNext()) {
                    val id = c.getString(idIdx) ?: continue
                    val num = c.getString(numIdx) ?: continue
                    val entry = contactsMap[id] ?: continue
                    @Suppress("UNCHECKED_CAST")
                    (entry["numbers"] as MutableList<String>).add(num)
                }
            }

            // Attach notes to otherNames so searching by note content matches the contact
            cr.query(
                ContactsContract.Data.CONTENT_URI,
                arrayOf(ContactsContract.Data.CONTACT_ID, Note.NOTE),
                "${ContactsContract.Data.MIMETYPE} = ?",
                arrayOf(Note.CONTENT_ITEM_TYPE),
                null
            )?.use { c ->
                val idIdx = c.getColumnIndex(ContactsContract.Data.CONTACT_ID)
                val noteIdx = c.getColumnIndex(Note.NOTE)
                while (c.moveToNext()) {
                    val id = c.getString(idIdx) ?: continue
                    val note = c.getString(noteIdx)?.trim() ?: continue
                    if (note.isNotEmpty()) {
                        val entry = contactsMap[id] ?: continue
                        @Suppress("UNCHECKED_CAST")
                        (entry["otherNames"] as MutableList<String>).add(note)
                    }
                }
            }

            // Attach nicknames if preferred
            if (preferNicknames) {
                cr.query(
                    ContactsContract.Data.CONTENT_URI,
                    arrayOf(ContactsContract.Data.CONTACT_ID, Nickname.NAME),
                    "${ContactsContract.Data.MIMETYPE} = ?",
                    arrayOf(Nickname.CONTENT_ITEM_TYPE),
                    null
                )?.use { c ->
                    val idIdx = c.getColumnIndex(ContactsContract.Data.CONTACT_ID)
                    val nickIdx = c.getColumnIndex(Nickname.NAME)
                    while (c.moveToNext()) {
                        val id = c.getString(idIdx) ?: continue
                        val nick = c.getString(nickIdx)?.trim() ?: continue
                        if (nick.isNotEmpty()) {
                            val entry = contactsMap[id] ?: continue
                            val orig = entry["name"] as? String
                            if (!orig.isNullOrEmpty() && orig != nick) {
                                @Suppress("UNCHECKED_CAST")
                                (entry["otherNames"] as MutableList<String>).add(orig)
                            }
                            entry["name"] = nick
                        }
                    }
                }
            }

            val result = Arguments.createArray()
            for (entry in contactsMap.values) {
                val name = (entry["name"] as? String).orEmpty()
                @Suppress("UNCHECKED_CAST")
                val nums = entry["numbers"] as List<String>
                if (name.isEmpty() && nums.isEmpty()) continue

                val map = Arguments.createMap()
                map.putString("id", entry["id"] as String)
                map.putString("name", name.ifEmpty { nums.firstOrNull().orEmpty() })
                map.putString("sortKey", (entry["sortKey"] as String).ifEmpty { name })
                map.putString("photoUri", entry["photoUri"] as? String)
                map.putBoolean("starred", entry["starred"] as Boolean)

                val numArr = Arguments.createArray()
                nums.forEach { numArr.pushString(it) }
                map.putArray("numbers", numArr)

                @Suppress("UNCHECKED_CAST")
                val otherArr = Arguments.createArray()
                (entry["otherNames"] as List<String>).forEach { otherArr.pushString(it) }
                map.putArray("otherNames", otherArr)

                result.pushMap(map)
            }
            promise.resolve(result)
        } catch (e: Exception) {
            promise.resolve(Arguments.createArray())
        }
    }

    @ReactMethod
    fun getContactDetail(contactId: String, promise: Promise) {
        try {
            val cr = reactContext.contentResolver
            var displayName = ""
            var photoUri: String? = null
            var starred = false
            var ringtoneUri: String? = null
            var sendToVoicemail = false

            cr.query(
                ContactsContract.Contacts.CONTENT_URI,
                arrayOf(
                    ContactsContract.Contacts.DISPLAY_NAME_PRIMARY,
                    ContactsContract.Contacts.PHOTO_URI,
                    ContactsContract.Contacts.STARRED,
                    ContactsContract.Contacts.CUSTOM_RINGTONE,
                    ContactsContract.Contacts.SEND_TO_VOICEMAIL
                ),
                "${ContactsContract.Contacts._ID} = ?",
                arrayOf(contactId),
                null
            )?.use { c ->
                if (c.moveToFirst()) {
                    displayName = c.getString(0).orEmpty()
                    photoUri = c.getString(1)
                    starred = c.getInt(2) == 1
                    ringtoneUri = c.getString(3)
                    sendToVoicemail = c.getInt(4) == 1
                } else {
                    promise.resolve(null)
                    return
                }
            }

            var givenName = ""
            var familyName = ""
            var middleName = ""
            var prefix = ""
            var suffix = ""
            var phoneticGiven = ""
            var phoneticFamily = ""
            var nickname = ""
            var company = ""
            var jobTitle = ""
            var department = ""
            var notes = ""

            val phones = Arguments.createArray()
            val emails = Arguments.createArray()
            val addresses = Arguments.createArray()
            val websites = Arguments.createArray()
            val ims = Arguments.createArray()
            val events = Arguments.createArray()
            val relations = Arguments.createArray()
            val sips = Arguments.createArray()
            val groups = Arguments.createArray()

            cr.query(
                ContactsContract.Data.CONTENT_URI,
                null,
                "${ContactsContract.Data.CONTACT_ID} = ?",
                arrayOf(contactId),
                null
            )?.use { c ->
                val mimeIdx = c.getColumnIndex(ContactsContract.Data.MIMETYPE)
                while (c.moveToNext()) {
                    val mime = c.getString(mimeIdx) ?: continue
                    when (mime) {
                        StructuredName.CONTENT_ITEM_TYPE -> {
                            givenName = c.getString(c.getColumnIndexOrThrow(StructuredName.GIVEN_NAME)).orEmpty()
                            familyName = c.getString(c.getColumnIndexOrThrow(StructuredName.FAMILY_NAME)).orEmpty()
                            middleName = c.getString(c.getColumnIndexOrThrow(StructuredName.MIDDLE_NAME)).orEmpty()
                            prefix = c.getString(c.getColumnIndexOrThrow(StructuredName.PREFIX)).orEmpty()
                            suffix = c.getString(c.getColumnIndexOrThrow(StructuredName.SUFFIX)).orEmpty()
                            phoneticGiven = c.getString(c.getColumnIndexOrThrow(StructuredName.PHONETIC_GIVEN_NAME)).orEmpty()
                            phoneticFamily = c.getString(c.getColumnIndexOrThrow(StructuredName.PHONETIC_FAMILY_NAME)).orEmpty()
                        }
                        Nickname.CONTENT_ITEM_TYPE -> {
                            nickname = c.getString(c.getColumnIndexOrThrow(Nickname.NAME)).orEmpty()
                        }
                        Organization.CONTENT_ITEM_TYPE -> {
                            company = c.getString(c.getColumnIndexOrThrow(Organization.COMPANY)).orEmpty()
                            jobTitle = c.getString(c.getColumnIndexOrThrow(Organization.TITLE)).orEmpty()
                            department = c.getString(c.getColumnIndexOrThrow(Organization.DEPARTMENT)).orEmpty()
                        }
                        Note.CONTENT_ITEM_TYPE -> {
                            notes = c.getString(c.getColumnIndexOrThrow(Note.NOTE)).orEmpty()
                        }
                        Phone.CONTENT_ITEM_TYPE -> {
                            val num = c.getString(c.getColumnIndexOrThrow(Phone.NUMBER)).orEmpty()
                            val type = c.getInt(c.getColumnIndexOrThrow(Phone.TYPE))
                            val custom = c.getString(c.getColumnIndexOrThrow(Phone.LABEL))
                            val lbl = Phone.getTypeLabel(reactContext.resources, type, custom).toString()
                            phones.pushMap(Arguments.createMap().apply {
                                putString("value", num)
                                putInt("type", type)
                                putString("label", lbl)
                            })
                        }
                        Email.CONTENT_ITEM_TYPE -> {
                            val addr = c.getString(c.getColumnIndexOrThrow(Email.ADDRESS)).orEmpty()
                            val type = c.getInt(c.getColumnIndexOrThrow(Email.TYPE))
                            val custom = c.getString(c.getColumnIndexOrThrow(Email.LABEL))
                            val lbl = Email.getTypeLabel(reactContext.resources, type, custom).toString()
                            emails.pushMap(Arguments.createMap().apply {
                                putString("value", addr)
                                putInt("type", type)
                                putString("label", lbl)
                            })
                        }
                        StructuredPostal.CONTENT_ITEM_TYPE -> {
                            val formatted = c.getString(c.getColumnIndexOrThrow(StructuredPostal.FORMATTED_ADDRESS)).orEmpty()
                            val type = c.getInt(c.getColumnIndexOrThrow(StructuredPostal.TYPE))
                            val custom = c.getString(c.getColumnIndexOrThrow(StructuredPostal.LABEL))
                            val lbl = StructuredPostal.getTypeLabel(reactContext.resources, type, custom).toString()
                            addresses.pushMap(Arguments.createMap().apply {
                                putString("value", formatted)
                                putInt("type", type)
                                putString("label", lbl)
                            })
                        }
                        Website.CONTENT_ITEM_TYPE -> {
                            c.getString(c.getColumnIndexOrThrow(Website.URL))?.let { websites.pushString(it) }
                        }
                        Event.CONTENT_ITEM_TYPE -> {
                            val date = c.getString(c.getColumnIndexOrThrow(Event.START_DATE)).orEmpty()
                            val type = c.getInt(c.getColumnIndexOrThrow(Event.TYPE))
                            val custom = c.getString(c.getColumnIndexOrThrow(Event.LABEL))
                            val lbl = Event.getTypeLabel(reactContext.resources, type, custom).toString()
                            events.pushMap(Arguments.createMap().apply {
                                putString("date", date)
                                putInt("type", type)
                                putString("label", lbl)
                            })
                        }
                        Relation.CONTENT_ITEM_TYPE -> {
                            val name = c.getString(c.getColumnIndexOrThrow(Relation.NAME)).orEmpty()
                            val type = c.getInt(c.getColumnIndexOrThrow(Relation.TYPE))
                            val custom = c.getString(c.getColumnIndexOrThrow(Relation.LABEL))
                            val lbl = Relation.getTypeLabel(reactContext.resources, type, custom).toString()
                            relations.pushMap(Arguments.createMap().apply {
                                putString("value", name)
                                putInt("type", type)
                                putString("label", lbl)
                            })
                        }
                    }
                }
            }

            val map = Arguments.createMap().apply {
                putString("id", contactId)
                putString("name", displayName)
                putString("givenName", givenName)
                putString("familyName", familyName)
                putString("middleName", middleName)
                putString("prefix", prefix)
                putString("suffix", suffix)
                putString("phoneticGiven", phoneticGiven)
                putString("phoneticFamily", phoneticFamily)
                putString("nickname", nickname)
                putString("company", company)
                putString("jobTitle", jobTitle)
                putString("department", department)
                putString("notes", notes)
                putString("photoUri", photoUri)
                putBoolean("starred", starred)
                putString("ringtoneUri", ringtoneUri)
                putBoolean("sendToVoicemail", sendToVoicemail)
                putString("accountName", null)
                putString("accountType", null)
                putArray("phones", phones)
                putArray("emails", emails)
                putArray("addresses", addresses)
                putArray("websites", websites)
                putArray("ims", ims)
                putArray("events", events)
                putArray("relations", relations)
                putArray("sips", sips)
                putArray("groups", groups)
            }
            promise.resolve(map)
        } catch (e: Exception) {
            promise.resolve(null)
        }
    }

    @ReactMethod
    fun lookupNumber(number: String, promise: Promise) {
        try {
            val uri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number))
            reactContext.contentResolver.query(
                uri,
                arrayOf(
                    ContactsContract.PhoneLookup.CONTACT_ID,
                    ContactsContract.PhoneLookup.DISPLAY_NAME,
                    ContactsContract.PhoneLookup.PHOTO_URI,
                    ContactsContract.PhoneLookup.TYPE,
                    ContactsContract.PhoneLookup.LABEL
                ),
                null,
                null,
                null
            )?.use { c ->
                if (c.moveToFirst()) {
                    val type = c.getInt(3)
                    val custom = c.getString(4)
                    val lbl = Phone.getTypeLabel(reactContext.resources, type, custom).toString()
                    promise.resolve(Arguments.createMap().apply {
                        putString("contactId", c.getString(0))
                        putString("name", c.getString(1))
                        putString("photoUri", c.getString(2))
                        putString("label", lbl)
                    })
                    return
                }
            }
            promise.resolve(null)
        } catch (e: Exception) {
            promise.resolve(null)
        }
    }

    @ReactMethod
    fun toggleStarred(contactId: String, starred: Boolean, promise: Promise) {
        try {
            val values = ContentValues().apply {
                put(ContactsContract.Contacts.STARRED, if (starred) 1 else 0)
            }
            val updated = reactContext.contentResolver.update(
                ContactsContract.Contacts.CONTENT_URI,
                values,
                "${ContactsContract.Contacts._ID} = ?",
                arrayOf(contactId)
            )
            promise.resolve(updated > 0)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun setSendToVoicemail(contactId: String, enabled: Boolean, promise: Promise) {
        try {
            val values = ContentValues().apply {
                put(ContactsContract.Contacts.SEND_TO_VOICEMAIL, if (enabled) 1 else 0)
            }
            val updated = reactContext.contentResolver.update(
                ContactsContract.Contacts.CONTENT_URI,
                values,
                "${ContactsContract.Contacts._ID} = ?",
                arrayOf(contactId)
            )
            promise.resolve(updated > 0)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun deleteContact(contactId: String, promise: Promise) {
        try {
            val uri = ContentUris.withAppendedId(ContactsContract.Contacts.CONTENT_URI, contactId.toLong())
            val deleted = reactContext.contentResolver.delete(uri, null, null)
            promise.resolve(deleted > 0)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun saveContact(data: ReadableMap, promise: Promise) {
        try {
            val cr = reactContext.contentResolver
            val existingId = if (data.hasKey("id") && !data.isNull("id")) data.getString("id") else null
            val ops = ArrayList<ContentProviderOperation>()

            var rawContactId: Long? = null
            val writableRawIds = ArrayList<Long>()
            if (existingId != null) {
                cr.query(
                    ContactsContract.RawContacts.CONTENT_URI,
                    arrayOf(
                        ContactsContract.RawContacts._ID,
                        ContactsContract.RawContacts.ACCOUNT_TYPE
                    ),
                    "${ContactsContract.RawContacts.CONTACT_ID} = ? AND ${ContactsContract.RawContacts.DELETED} = 0",
                    arrayOf(existingId),
                    null
                )?.use { c ->
                    var firstId: Long? = null
                    while (c.moveToNext()) {
                        val id = c.getLong(0)
                        val accType = c.getString(1).orEmpty()
                        if (firstId == null) firstId = id
                        val isThirdPartyReadOnly = accType.startsWith("com.whatsapp") ||
                            accType.startsWith("org.telegram") ||
                            accType.startsWith("com.google.android.apps.tachyon") ||
                            accType.startsWith("org.thoughtcrime")
                        if (!isThirdPartyReadOnly) {
                            writableRawIds.add(id)
                            if (rawContactId == null) rawContactId = id
                        }
                    }
                    if (rawContactId == null) rawContactId = firstId
                }
            }

            val hasNewPhoto = data.hasKey("photoBase64") && !data.isNull("photoBase64") &&
                data.getString("photoBase64").orEmpty().isNotEmpty()

            if (rawContactId != null) {
                val editableMimes = mutableListOf(
                    StructuredName.CONTENT_ITEM_TYPE,
                    Nickname.CONTENT_ITEM_TYPE,
                    Organization.CONTENT_ITEM_TYPE,
                    Note.CONTENT_ITEM_TYPE,
                    Phone.CONTENT_ITEM_TYPE,
                    Email.CONTENT_ITEM_TYPE,
                    StructuredPostal.CONTENT_ITEM_TYPE,
                    Website.CONTENT_ITEM_TYPE
                )
                if (hasNewPhoto) editableMimes.add(Photo.CONTENT_ITEM_TYPE)
                val placeholders = editableMimes.joinToString(",") { "?" }
                val idsToClean = if (writableRawIds.isNotEmpty()) writableRawIds else listOf(rawContactId!!)
                for (rid in idsToClean) {
                    val sel = "${ContactsContract.Data.RAW_CONTACT_ID} = ? AND ${ContactsContract.Data.MIMETYPE} IN ($placeholders)"
                    val args = arrayOf(rid.toString(), *editableMimes.toTypedArray())
                    ops.add(
                        ContentProviderOperation.newDelete(ContactsContract.Data.CONTENT_URI)
                            .withSelection(sel, args)
                            .build()
                    )
                }
            } else {
                val accName = if (data.hasKey("accountName") && !data.isNull("accountName")) data.getString("accountName") else null
                val accType = if (data.hasKey("accountType") && !data.isNull("accountType")) data.getString("accountType") else null
                ops.add(
                    ContentProviderOperation.newInsert(ContactsContract.RawContacts.CONTENT_URI)
                        .withValue(ContactsContract.RawContacts.ACCOUNT_NAME, accName)
                        .withValue(ContactsContract.RawContacts.ACCOUNT_TYPE, accType)
                        .build()
                )
            }

            fun addDataOp(): ContentProviderOperation.Builder {
                val b = ContentProviderOperation.newInsert(ContactsContract.Data.CONTENT_URI)
                if (rawContactId != null) {
                    b.withValue(ContactsContract.Data.RAW_CONTACT_ID, rawContactId)
                } else {
                    b.withValueBackReference(ContactsContract.Data.RAW_CONTACT_ID, 0)
                }
                return b
            }

            if (hasNewPhoto) {
                try {
                    val bytes = Base64.decode(data.getString("photoBase64"), Base64.DEFAULT)
                    ops.add(
                        addDataOp()
                            .withValue(ContactsContract.Data.MIMETYPE, Photo.CONTENT_ITEM_TYPE)
                            .withValue(Photo.PHOTO, bytes)
                            .build()
                    )
                } catch (_: Exception) {}
            }

            val given = data.getString("givenName").orEmpty()
            val family = data.getString("familyName").orEmpty()
            val fullDisplay = listOf(given, family).filter { it.isNotBlank() }.joinToString(" ")
            if (given.isNotEmpty() || family.isNotEmpty()) {
                ops.add(
                    addDataOp()
                        .withValue(ContactsContract.Data.MIMETYPE, StructuredName.CONTENT_ITEM_TYPE)
                        .withValue(StructuredName.DISPLAY_NAME, fullDisplay)
                        .withValue(StructuredName.GIVEN_NAME, given)
                        .withValue(StructuredName.FAMILY_NAME, family)
                        .build()
                )
            }

            val nick = data.getString("nickname").orEmpty()
            if (nick.isNotEmpty()) {
                ops.add(
                    addDataOp()
                        .withValue(ContactsContract.Data.MIMETYPE, Nickname.CONTENT_ITEM_TYPE)
                        .withValue(Nickname.NAME, nick)
                        .build()
                )
            }

            val company = data.getString("company").orEmpty()
            val title = data.getString("jobTitle").orEmpty()
            if (company.isNotEmpty() || title.isNotEmpty()) {
                ops.add(
                    addDataOp()
                        .withValue(ContactsContract.Data.MIMETYPE, Organization.CONTENT_ITEM_TYPE)
                        .withValue(Organization.COMPANY, company)
                        .withValue(Organization.TITLE, title)
                        .build()
                )
            }

            val notes = data.getString("notes").orEmpty()
            if (notes.isNotEmpty()) {
                ops.add(
                    addDataOp()
                        .withValue(ContactsContract.Data.MIMETYPE, Note.CONTENT_ITEM_TYPE)
                        .withValue(Note.NOTE, notes)
                        .build()
                )
            }

            data.getArray("phones")?.let { arr ->
                for (i in 0 until arr.size()) {
                    val item = arr.getMap(i) ?: continue
                    val value = item.getString("value").orEmpty()
                    if (value.isNotEmpty()) {
                        ops.add(
                            addDataOp()
                                .withValue(ContactsContract.Data.MIMETYPE, Phone.CONTENT_ITEM_TYPE)
                                .withValue(Phone.NUMBER, value)
                                .withValue(Phone.TYPE, if (item.hasKey("type")) item.getInt("type") else Phone.TYPE_MOBILE)
                                .build()
                        )
                    }
                }
            }

            data.getArray("emails")?.let { arr ->
                for (i in 0 until arr.size()) {
                    val item = arr.getMap(i) ?: continue
                    val value = item.getString("value").orEmpty()
                    if (value.isNotEmpty()) {
                        ops.add(
                            addDataOp()
                                .withValue(ContactsContract.Data.MIMETYPE, Email.CONTENT_ITEM_TYPE)
                                .withValue(Email.ADDRESS, value)
                                .withValue(Email.TYPE, if (item.hasKey("type")) item.getInt("type") else Email.TYPE_HOME)
                                .build()
                        )
                    }
                }
            }

            data.getArray("addresses")?.let { arr ->
                for (i in 0 until arr.size()) {
                    val item = arr.getMap(i) ?: continue
                    val value = item.getString("value").orEmpty()
                    if (value.isNotEmpty()) {
                        ops.add(
                            addDataOp()
                                .withValue(ContactsContract.Data.MIMETYPE, StructuredPostal.CONTENT_ITEM_TYPE)
                                .withValue(StructuredPostal.FORMATTED_ADDRESS, value)
                                .withValue(StructuredPostal.TYPE, StructuredPostal.TYPE_HOME)
                                .build()
                        )
                    }
                }
            }

            data.getArray("websites")?.let { arr ->
                for (i in 0 until arr.size()) {
                    val value = arr.getString(i).orEmpty()
                    if (value.isNotEmpty()) {
                        ops.add(
                            addDataOp()
                                .withValue(ContactsContract.Data.MIMETYPE, Website.CONTENT_ITEM_TYPE)
                                .withValue(Website.URL, value)
                                .build()
                        )
                    }
                }
            }

            val results = cr.applyBatch(ContactsContract.AUTHORITY, ops)
            if (existingId != null) {
                promise.resolve(existingId)
            } else {
                val rawUri = results.firstOrNull()?.uri
                val newRawId = rawUri?.lastPathSegment
                var newContactId: String? = null
                if (newRawId != null) {
                    cr.query(
                        ContactsContract.RawContacts.CONTENT_URI,
                        arrayOf(ContactsContract.RawContacts.CONTACT_ID),
                        "${ContactsContract.RawContacts._ID} = ?",
                        arrayOf(newRawId),
                        null
                    )?.use { c ->
                        if (c.moveToFirst()) newContactId = c.getString(0)
                    }
                }
                promise.resolve(newContactId)
            }
        } catch (e: Exception) {
            promise.resolve(null)
        }
    }

    @ReactMethod
    fun getAccounts(promise: Promise) {
        try {
            val counts = mutableMapOf<String, MutableMap<String, Any>>()
            reactContext.contentResolver.query(
                ContactsContract.RawContacts.CONTENT_URI,
                arrayOf(ContactsContract.RawContacts.ACCOUNT_NAME, ContactsContract.RawContacts.ACCOUNT_TYPE),
                "${ContactsContract.RawContacts.DELETED} = 0",
                null,
                null
            )?.use { c ->
                while (c.moveToNext()) {
                    val name = c.getString(0) ?: "Device"
                    val type = c.getString(1) ?: "local"
                    val key = "$type:$name"
                    val entry = counts.getOrPut(key) {
                        mutableMapOf(
                            "key" to key,
                            "name" to name,
                            "type" to type,
                            "label" to if (type == "local") "Device" else type.substringAfterLast('.'),
                            "count" to 0
                        )
                    }
                    entry["count"] = (entry["count"] as Int) + 1
                }
            }
            val arr = Arguments.createArray()
            counts.values.forEach { entry ->
                arr.pushMap(Arguments.createMap().apply {
                    putString("key", entry["key"] as String)
                    putString("name", entry["name"] as String)
                    putString("type", entry["type"] as String)
                    putString("label", entry["label"] as String)
                    putInt("count", entry["count"] as Int)
                })
            }
            promise.resolve(arr)
        } catch (e: Exception) {
            promise.resolve(Arguments.createArray())
        }
    }

    @ReactMethod
    fun shareContactVcf(contactId: String, promise: Promise) {
        try {
            val cr = reactContext.contentResolver
            var lookupKey: String? = null
            cr.query(
                ContactsContract.Contacts.CONTENT_URI,
                arrayOf(ContactsContract.Contacts.LOOKUP_KEY),
                "${ContactsContract.Contacts._ID} = ?",
                arrayOf(contactId),
                null
            )?.use { c ->
                if (c.moveToFirst()) lookupKey = c.getString(0)
            }
            if (lookupKey == null) {
                promise.resolve(false)
                return
            }
            val vcardUri = Uri.withAppendedPath(ContactsContract.Contacts.CONTENT_VCARD_URI, lookupKey)
            val vcfText = cr.openInputStream(vcardUri)?.bufferedReader()?.use { it.readText() } ?: ""
            val outFile = File(reactContext.cacheDir, "contact_$contactId.vcf")
            outFile.writeText(vcfText)
            val shareUri = FileProvider.getUriForFile(reactContext, "${reactContext.packageName}.files", outFile)
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "text/x-vcard"
                putExtra(Intent.EXTRA_STREAM, shareUri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactContext.startActivity(Intent.createChooser(intent, "Share contact").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            promise.resolve(true)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun pickContactPhoto(promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.resolve(null)
            return
        }
        photoPromise = promise
        val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
            type = "image/*"
            addCategory(Intent.CATEGORY_OPENABLE)
        }
        activity.startActivityForResult(Intent.createChooser(intent, "Select profile photo"), REQ_PHOTO)
    }

    @ReactMethod
    fun pickRingtone(currentUri: String?, promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.resolve(currentUri)
            return
        }
        ringtonePromise = promise
        val intent = Intent(RingtoneManager.ACTION_RINGTONE_PICKER).apply {
            putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_RINGTONE)
            putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, currentUri?.let { Uri.parse(it) })
        }
        activity.startActivityForResult(intent, REQ_RINGTONE)
    }

    @ReactMethod
    fun pickBackupFolder(promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.resolve(null)
            return
        }
        folderPromise = promise
        activity.startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT_TREE), REQ_FOLDER)
    }

    @ReactMethod
    fun exportContactsVcf(promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.resolve(0)
            return
        }
        exportPromise = promise
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "text/x-vcard"
            putExtra(Intent.EXTRA_TITLE, "contacts.vcf")
        }
        activity.startActivityForResult(intent, REQ_EXPORT)
    }

    @ReactMethod
    fun importContactsVcf(promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.resolve(0)
            return
        }
        importPromise = promise
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "text/x-vcard"
        }
        activity.startActivityForResult(intent, REQ_IMPORT)
    }

    @ReactMethod
    fun runBackupNow(folderUri: String, keep: Int, promise: Promise) {
        try {
            val treeUri = Uri.parse(folderUri)
            val dir = DocumentFile.fromTreeUri(reactContext, treeUri)
            if (dir == null || !dir.canWrite()) {
                promise.resolve(Arguments.createMap().apply {
                    putInt("count", 0)
                    putString("file", null)
                    putString("error", "No write permission to folder")
                })
                return
            }
            val vcf = buildAllContactsVcf()
            if (vcf.second == 0) {
                promise.resolve(Arguments.createMap().apply {
                    putInt("count", 0)
                    putString("file", null)
                    putString("error", "No contacts to back up")
                })
                return
            }
            val stamp = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
            val fileName = "contacts-$stamp.vcf"
            dir.findFile(fileName)?.delete()
            val outDoc = dir.createFile("text/x-vcard", fileName)
            if (outDoc == null) {
                promise.resolve(Arguments.createMap().apply {
                    putInt("count", 0)
                    putString("file", null)
                    putString("error", "Could not create backup file")
                })
                return
            }
            reactContext.contentResolver.openOutputStream(outDoc.uri)?.use {
                it.write(vcf.first.toByteArray())
            }
            if (keep > 0) {
                val backups = dir.listFiles()
                    .filter { it.name?.startsWith("contacts-") == true && it.name?.endsWith(".vcf") == true }
                    .sortedByDescending { it.name }
                backups.drop(keep).forEach { it.delete() }
            }
            promise.resolve(Arguments.createMap().apply {
                putInt("count", vcf.second)
                putString("file", fileName)
                putString("error", null)
            })
        } catch (e: Exception) {
            promise.resolve(Arguments.createMap().apply {
                putInt("count", 0)
                putString("file", null)
                putString("error", e.message ?: "Backup failed")
            })
        }
    }

    private fun buildAllContactsVcf(): Pair<String, Int> {
        val sb = StringBuilder()
        var count = 0
        val cr = reactContext.contentResolver
        cr.query(
            ContactsContract.Contacts.CONTENT_URI,
            arrayOf(ContactsContract.Contacts.LOOKUP_KEY),
            null,
            null,
            null
        )?.use { c ->
            while (c.moveToNext()) {
                val key = c.getString(0) ?: continue
                val uri = Uri.withAppendedPath(ContactsContract.Contacts.CONTENT_VCARD_URI, key)
                cr.openInputStream(uri)?.bufferedReader()?.use { r ->
                    sb.append(r.readText()).append("\n")
                    count++
                }
            }
        }
        return sb.toString() to count
    }

    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
        when (requestCode) {
            REQ_RINGTONE -> {
                val uri = if (resultCode == Activity.RESULT_OK) {
                    @Suppress("DEPRECATION")
                    data?.getParcelableExtra<Uri>(RingtoneManager.EXTRA_RINGTONE_PICKED_URI)?.toString()
                } else null
                ringtonePromise?.resolve(uri)
                ringtonePromise = null
            }
            REQ_FOLDER -> {
                val uri = if (resultCode == Activity.RESULT_OK) data?.data else null
                if (uri != null) {
                    val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                    try { reactContext.contentResolver.takePersistableUriPermission(uri, flags) } catch (_: Exception) {}
                    val doc = DocumentFile.fromTreeUri(reactContext, uri)
                    folderPromise?.resolve(Arguments.createMap().apply {
                        putString("uri", uri.toString())
                        putString("name", doc?.name ?: uri.lastPathSegment ?: "Backup folder")
                    })
                } else {
                    folderPromise?.resolve(null)
                }
                folderPromise = null
            }
            REQ_EXPORT -> {
                val uri = if (resultCode == Activity.RESULT_OK) data?.data else null
                if (uri != null) {
                    val vcf = buildAllContactsVcf()
                    reactContext.contentResolver.openOutputStream(uri)?.use { it.write(vcf.first.toByteArray()) }
                    exportPromise?.resolve(vcf.second)
                } else {
                    exportPromise?.resolve(0)
                }
                exportPromise = null
            }
            REQ_IMPORT -> {
                val uri = if (resultCode == Activity.RESULT_OK) data?.data else null
                if (uri != null) {
                    val intent = Intent(Intent.ACTION_VIEW).apply {
                        setDataAndType(uri, "text/x-vcard")
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    try { reactContext.startActivity(intent) } catch (_: Exception) {}
                    importPromise?.resolve(1)
                } else {
                    importPromise?.resolve(0)
                }
                importPromise = null
            }
            REQ_PHOTO -> {
                val uri = if (resultCode == Activity.RESULT_OK) data?.data else null
                if (uri != null) {
                    try {
                        val bmp = reactContext.contentResolver.openInputStream(uri)?.use {
                            BitmapFactory.decodeStream(it)
                        }
                        if (bmp != null) {
                            val maxDim = 512
                            val scale = minOf(maxDim.toFloat() / bmp.width, maxDim.toFloat() / bmp.height, 1f)
                            val scaled = Bitmap.createScaledBitmap(
                                bmp,
                                (bmp.width * scale).toInt().coerceAtLeast(1),
                                (bmp.height * scale).toInt().coerceAtLeast(1),
                                true
                            )
                            val baos = ByteArrayOutputStream()
                            scaled.compress(Bitmap.CompressFormat.JPEG, 85, baos)
                            val b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
                            photoPromise?.resolve(Arguments.createMap().apply {
                                putString("uri", uri.toString())
                                putString("base64", b64)
                            })
                        } else {
                            photoPromise?.resolve(null)
                        }
                    } catch (_: Exception) {
                        photoPromise?.resolve(null)
                    }
                } else {
                    photoPromise?.resolve(null)
                }
                photoPromise = null
            }
        }
    }

    override fun onNewIntent(intent: Intent) {}

    companion object {
        private const val REQ_RINGTONE = 4102
        private const val REQ_FOLDER = 4103
        private const val REQ_EXPORT = 4104
        private const val REQ_IMPORT = 4105
        private const val REQ_PHOTO = 4106
    }
}
