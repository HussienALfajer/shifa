package app.shifa.patient

import android.os.Build
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

// What the app asks Android itself (lib/src/app/phone.dart): the API level, so that a phone the
// newest version does not run on is told so instead of being asked to update, and the phone's name.
class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "shifa/phone")
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "sdk" -> result.success(Build.VERSION.SDK_INT)
                    "model" -> result.success(model())
                    else -> result.notImplemented()
                }
            }
    }

    // What «أجهزتي» calls this phone: «Samsung SM-A155F». Some makers begin the model with their
    // own name already.
    private fun model(): String {
        val maker = Build.MANUFACTURER.replaceFirstChar { it.uppercase() }
        val model = if (Build.MODEL.startsWith(maker, ignoreCase = true)) Build.MODEL else "$maker ${Build.MODEL}"
        return model.trim().take(80)
    }
}
