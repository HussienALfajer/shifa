package app.shifa.patient

import android.content.Intent
import android.os.Build
import android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
import android.view.WindowManager.LayoutParams.FLAG_SECURE
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel

// What only Android itself knows or does (lib/src/app/phone*.dart): the API level, so that a phone
// the newest version does not run on is told so instead of being asked to update, the phone's name,
// its lock, a page of a paper, and the share sheet.
class MainActivity : FlutterActivity() {
    private val lock = PhoneLock(this)
    private var pages: PaperPages? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        SharedPapers.clear(this)
        pages = PaperPages(applicationContext)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "shifa/phone")
            .setMethodCallHandler(::answer)
    }

    override fun cleanUpFlutterEngine(flutterEngine: FlutterEngine) {
        lock.leave()
        pages?.close()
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

    private fun answer(
        call: MethodCall,
        result: MethodChannel.Result,
    ) {
        when (call.method) {
            "sdk" -> result.success(Build.VERSION.SDK_INT)
            "model" -> result.success(model())
            "lockAvailable" -> result.success(lock.available())
            "unlock" -> lock.unlock(call.argument<String>("reason")!!, result)
            // Not in the list of open apps, nor in a screenshot.
            "cover" -> flag(FLAG_SECURE, call, result)
            "stayLit" -> flag(FLAG_KEEP_SCREEN_ON, call, result)
            "page" ->
                pages!!.page(
                    call.argument<ByteArray>("pdf")!!,
                    call.argument<Int>("index")!!,
                    call.argument<Int>("width")!!,
                    result,
                )
            "share" -> {
                SharedPapers.send(
                    this,
                    call.argument<ByteArray>("bytes")!!,
                    call.argument<String>("name")!!,
                    call.argument<String>("mime")!!,
                )
                result.success(null)
            }
            "shareWords" -> {
                val send =
                    Intent(Intent.ACTION_SEND)
                        .setType("text/plain")
                        .putExtra(Intent.EXTRA_TEXT, call.argument<String>("words")!!)
                startActivity(Intent.createChooser(send, null))
                result.success(null)
            }
            else -> result.notImplemented()
        }
    }

    private fun flag(
        flag: Int,
        call: MethodCall,
        result: MethodChannel.Result,
    ) {
        if (call.argument<Boolean>("on")!!) window.addFlags(flag) else window.clearFlags(flag)
        result.success(null)
    }

    // What «أجهزتي» calls this phone: «Samsung SM-A155F». Some makers begin the model with their
    // own name already.
    private fun model(): String {
        val maker = Build.MANUFACTURER.replaceFirstChar { it.uppercase() }
        val model = if (Build.MODEL.startsWith(maker, ignoreCase = true)) Build.MODEL else "$maker ${Build.MODEL}"
        return model.trim().take(80)
    }
}
