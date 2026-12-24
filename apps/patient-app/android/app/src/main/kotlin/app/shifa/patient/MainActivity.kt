package app.shifa.patient

import android.os.Build
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

// One question to Android: its API level, so that a phone the newest version does not run on is
// told so instead of being asked to update (lib/src/app/phone.dart).
class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "shifa/phone")
            .setMethodCallHandler { call, result ->
                if (call.method == "sdk") result.success(Build.VERSION.SDK_INT) else result.notImplemented()
            }
    }
}
