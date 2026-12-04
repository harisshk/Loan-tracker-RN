const {
  withAndroidManifest,
  withMainApplication,
  withDangerousMod,
} = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const SMS_PERMISSIONS = [
  'android.permission.READ_SMS',
  'android.permission.RECEIVE_SMS',
];

function addPermissionsAndReceiver(config) {
  return withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    manifest['uses-permission'] = manifest['uses-permission'] || [];

    for (const perm of SMS_PERMISSIONS) {
      const exists = manifest['uses-permission'].some(
        (p) => p?.$?.['android:name'] === perm
      );
      if (!exists) {
        manifest['uses-permission'].push({ $: { 'android:name': perm } });
      }
    }

    const app = manifest.application?.[0];
    if (app) {
      app.receiver = app.receiver || [];
      const receiverName = '.SmsSyncReceiver';
      const hasReceiver = app.receiver.some(
        (r) => r?.$?.['android:name'] === receiverName
      );
      if (!hasReceiver) {
        app.receiver.push({
          $: {
            'android:name': receiverName,
            'android:exported': 'true',
            'android:permission': 'android.permission.BROADCAST_SMS',
          },
          'intent-filter': [
            {
              action: [
                {
                  $: {
                    'android:name': 'android.provider.Telephony.SMS_RECEIVED',
                  },
                },
              ],
            },
          ],
        });
      }
    }

    return mod;
  });
}

function registerPackageInMainApplication(config) {
  return withMainApplication(config, (mod) => {
    let contents = mod.modResults.contents;
    if (contents.includes('SmsSyncPackage()')) {
      return mod;
    }

    const pkgName = mod.android?.package || 'com.hkumardev.veloflow';
    if (!contents.includes(`import ${pkgName}.SmsSyncPackage`)) {
      contents = contents.replace(
        /(package\s+[^\n]+\n)/,
        `$1\nimport ${pkgName}.SmsSyncPackage\n`
      );
    }

    // Expo SDK 52+ Kotlin MainApplication pattern: PackageList(this).packages.apply { ... }
    if (contents.includes('PackageList(this).packages.apply {')) {
      contents = contents.replace(
        'PackageList(this).packages.apply {',
        'PackageList(this).packages.apply {\n              add(SmsSyncPackage())'
      );
    } else if (contents.includes('PackageList(this).packages')) {
      contents = contents.replace(
        'PackageList(this).packages',
        'PackageList(this).packages.apply { add(SmsSyncPackage()) }'
      );
    }

    mod.modResults.contents = contents;
    return mod;
  });
}

function writeKotlinSources(config) {
  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const pkgName = mod.android?.package || 'com.hkumardev.veloflow';
      const pkgPath = pkgName.replace(/\./g, '/');
      const targetDir = path.join(
        mod.modRequest.platformProjectRoot,
        'app/src/main/java',
        pkgPath
      );

      fs.mkdirSync(targetDir, { recursive: true });

      const moduleKt = `package ${pkgName}

import android.Manifest
import android.content.pm.PackageManager
import android.net.Uri
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

class SmsSyncModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    init {
        activeContext = reactContext
    }

    override fun getName(): String = "SmsSyncModule"

    @ReactMethod
    fun addListener(eventName: String) {
        // Required for NativeEventEmitter
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Required for NativeEventEmitter
    }

    @ReactMethod
    fun readInboxSince(sinceMs: Double, promise: Promise) {
        val hasPerm = ContextCompat.checkSelfPermission(
            reactContext,
            Manifest.permission.READ_SMS
        ) == PackageManager.PERMISSION_GRANTED

        if (!hasPerm) {
            promise.reject("PERMISSION_DENIED", "READ_SMS permission not granted")
            return
        }

        Thread {
            try {
                val results = Arguments.createArray()
                val uri = Uri.parse("content://sms/inbox")
                val projection = arrayOf("_id", "address", "body", "date")
                val selection = "date >= ?"
                val selectionArgs = arrayOf(sinceMs.toLong().toString())
                val sortOrder = "date ASC LIMIT 200"

                reactContext.contentResolver.query(
                    uri,
                    projection,
                    selection,
                    selectionArgs,
                    sortOrder
                )?.use { cursor ->
                    val idIdx = cursor.getColumnIndexOrThrow("_id")
                    val addrIdx = cursor.getColumnIndexOrThrow("address")
                    val bodyIdx = cursor.getColumnIndexOrThrow("body")
                    val dateIdx = cursor.getColumnIndexOrThrow("date")

                    while (cursor.moveToNext()) {
                        val map = Arguments.createMap()
                        map.putString("id", cursor.getString(idIdx) ?: "")
                        map.putString("address", cursor.getString(addrIdx) ?: "")
                        map.putString("body", cursor.getString(bodyIdx) ?: "")
                        map.putDouble("date", cursor.getLong(dateIdx).toDouble())
                        results.pushMap(map)
                    }
                }
                promise.resolve(results)
            } catch (e: Exception) {
                promise.reject("SMS_READ_ERROR", e.message, e)
            }
        }.start()
    }

    companion object {
        @Volatile
        private var activeContext: ReactApplicationContext? = null

        fun emitSms(address: String, body: String, timestampMs: Long) {
            val ctx = activeContext ?: return
            if (!ctx.hasActiveReactInstance()) return
            try {
                val params = Arguments.createMap().apply {
                    putString("address", address)
                    putString("body", body)
                    putDouble("date", timestampMs.toDouble())
                }
                ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit("onSmsReceived", params)
            } catch (_: Exception) {
            }
        }
    }
}
`;

      const packageKt = `package ${pkgName}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class SmsSyncPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
        return listOf(SmsSyncModule(reactContext))
    }

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
        return emptyList()
    }
}
`;

      const receiverKt = `package ${pkgName}

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony

class SmsSyncReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
        if (messages.isEmpty()) return

        val address = messages[0].originatingAddress ?: ""
        val timestamp = messages[0].timestampMillis
        val fullBody = buildString {
            for (msg in messages) {
                append(msg.messageBody ?: "")
            }
        }

        if (fullBody.isNotBlank()) {
            SmsSyncModule.emitSms(address, fullBody, timestamp)
        }
    }
}
`;

      fs.writeFileSync(path.join(targetDir, 'SmsSyncModule.kt'), moduleKt, 'utf8');
      fs.writeFileSync(path.join(targetDir, 'SmsSyncPackage.kt'), packageKt, 'utf8');
      fs.writeFileSync(path.join(targetDir, 'SmsSyncReceiver.kt'), receiverKt, 'utf8');

      return mod;
    },
  ]);
}

module.exports = function withAndroidSmsSync(config) {
  config = addPermissionsAndReceiver(config);
  config = registerPackageInMainApplication(config);
  config = writeKotlinSources(config);
  return config;
};
