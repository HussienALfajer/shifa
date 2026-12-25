package app.shifa.patient

import android.app.ActivityManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.CalendarContract
import android.provider.Settings
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel

// What the app asks Android itself (lib/src/app/phone.dart): the API level, so that a phone the
// newest version does not run on is told so instead of being asked to update, the phone's name, its
// lock, whether it stops the app to save battery, its settings pages, and two hand-overs to other
// apps, which need no permission: the patient saves or sends it there.
class MainActivity : FlutterActivity() {
    private val lock = PhoneLock(this)
    private var links: MethodChannel? = null

    override fun cleanUpFlutterEngine(flutterEngine: FlutterEngine) {
        lock.leave()
        super.cleanUpFlutterEngine(flutterEngine)
    }

    @Deprecated("FlutterActivity hears it this way")
    override fun onActivityResult(
        requestCode: Int,
        resultCode: Int,
        data: Intent?,
    ) {
        if (!lock.closed(requestCode, resultCode)) super.onActivityResult(requestCode, resultCode, data)
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        links = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "shifa/links").apply {
            setMethodCallHandler { call, result ->
                if (call.method == "startedBy") result.success(linkOf(intent)) else result.notImplemented()
            }
        }
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "shifa/phone")
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "sdk" -> result.success(Build.VERSION.SDK_INT)
                    "model" -> result.success(model())
                    "brand" -> result.success(brand())
                    "battery" -> result.success(battery())
                    "lockAvailable" -> result.success(lock.available())
                    "unlock" -> lock.unlock(call.argument<String>("reason")!!, result)
                    "noticeSettings" -> result.success(opens(noticeSettings()) || opens(settings()))
                    "calendar" -> result.success(opens(calendarEvent(call)))
                    "settings" -> result.success(opens(settings()))
                    "forgetPushes" -> result.success(forgetPushes())
                    "share" -> result.success(opens(shared(call)))
                    else -> result.notImplemented()
                }
            }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        linkOf(intent)?.let { links?.invokeMethod("opened", it) }
    }

    // The address of the public site that opened the app (lib/src/app/links.dart), once: Android
    // gives the same intent again when the app is opened from the list of recent ones.
    private fun linkOf(intent: Intent): String? {
        val again = intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
        if (intent.action != Intent.ACTION_VIEW || again) return null
        return intent.dataString.also { intent.action = Intent.ACTION_MAIN }
    }

    private fun calendarEvent(call: MethodCall) =
        Intent(Intent.ACTION_INSERT, CalendarContract.Events.CONTENT_URI)
            .putExtra(CalendarContract.Events.TITLE, call.argument<String>("title"))
            .putExtra(CalendarContract.Events.EVENT_LOCATION, call.argument<String>("place"))
            .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, call.argument<Long>("start"))
            .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, call.argument<Long>("end"))

    private fun shared(call: MethodCall) = Intent.createChooser(
        Intent(Intent.ACTION_SEND)
            .setType("text/plain")
            .putExtra(Intent.EXTRA_TEXT, call.argument<String>("text")),
        null,
    )

    // The app's own page in Android's settings, where a permission that was refused for good is given.
    private fun settings() = Intent(
        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
        Uri.fromParts("package", packageName, null),
    )

    // This app's notifications, whose switch is one level deeper than its own page.
    private fun noticeSettings() = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
            .putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
    } else {
        settings()
    }

    // Whether the phone lets the app work while it is not in front. Nothing is asked for: the guide
    // tells the patient where to change it.
    private fun battery(): String {
        val activity = getSystemService(ACTIVITY_SERVICE) as ActivityManager
        val power = getSystemService(POWER_SERVICE) as PowerManager
        return when {
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && activity.isBackgroundRestricted -> "restricted"
            power.isIgnoringBatteryOptimizations(packageName) -> "free"
            else -> "unknown"
        }
    }

    // «samsung»: whose battery guide fits. The brand, not the maker: a Redmi is made by Xiaomi.
    private fun brand(): String? =
        Build.BRAND
            .lowercase()
            .trim()
            .take(40)
            .ifEmpty { null }

    // firebase_messaging keeps the last hundred messages, to know which one was pressed: with their
    // ids and plain words, in a file of its own (FlutterFirebaseMessagingStore).
    private fun forgetPushes(): Boolean = getSharedPreferences(
        "io.flutter.plugins.firebase.messaging",
        MODE_PRIVATE,
    ).edit().clear().commit()

    private fun opens(intent: Intent): Boolean = try {
        startActivity(intent)
        true
    } catch (_: ActivityNotFoundException) {
        false
    }

    // What «أجهزتي» calls this phone: «Samsung SM-A155F». Some makers begin the model with their
    // own name already.
    private fun model(): String {
        val maker = Build.MANUFACTURER.replaceFirstChar { it.uppercase() }
        val model = if (Build.MODEL.startsWith(maker, ignoreCase = true)) Build.MODEL else "$maker ${Build.MODEL}"
        return model.trim().take(80)
    }
}
