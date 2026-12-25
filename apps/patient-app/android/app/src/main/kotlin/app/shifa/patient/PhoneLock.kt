package app.shifa.patient

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_WEAK
import android.hardware.biometrics.BiometricManager.Authenticators.DEVICE_CREDENTIAL
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import io.flutter.plugin.common.MethodChannel

private const val REQUEST = 4201

// Asks for the phone's own fingerprint, face or code before «ملفي» (lib/src/app/phone_lock.dart).
// The framework does it all: the app never sees what was typed or touched, only yes or no.
class PhoneLock(private val activity: Activity) {
    private var waiting: MethodChannel.Result? = null
    private var prompt: CancellationSignal? = null

    private val keyguard
        get() = activity.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager

    /** Whether the phone has a code, a pattern or a fingerprint at all. */
    fun available(): Boolean = keyguard.isDeviceSecure

    fun unlock(
        reason: String,
        result: MethodChannel.Result,
    ) {
        // A second press while the system asks: the first one is still being answered.
        if (waiting != null) return result.success(false)
        if (!available()) return result.success(false)
        waiting = result
        // The prompt that takes the code too is whole from Android 11; before it, the system's own
        // screen asks.
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) ask(reason) else askOnItsScreen(reason)
        } catch (_: RuntimeException) {
            // Whatever the phone refuses, the file stays closed and the app goes on.
            answer(false)
        }
    }

    private fun ask(reason: String) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return
        val signal = CancellationSignal().also { prompt = it }
        BiometricPrompt
            .Builder(activity)
            .setTitle(reason)
            .setAllowedAuthenticators(BIOMETRIC_WEAK or DEVICE_CREDENTIAL)
            .build()
            .authenticate(
                signal,
                activity.mainExecutor,
                object : BiometricPrompt.AuthenticationCallback() {
                    override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult?) = answer(true)

                    // A finger that did not match is not the end: the prompt stays. An error is.
                    override fun onAuthenticationError(
                        code: Int,
                        words: CharSequence?,
                    ) = answer(false)
                },
            )
    }

    @Suppress("DEPRECATION")
    private fun askOnItsScreen(reason: String) {
        val screen = keyguard.createConfirmDeviceCredentialIntent(reason, null)
        if (screen == null) answer(false) else activity.startActivityForResult(screen, REQUEST)
    }

    /** The system's screen has closed; false when it was another one. */
    fun closed(
        request: Int,
        code: Int,
    ): Boolean {
        if (request != REQUEST) return false
        answer(code == Activity.RESULT_OK)
        return true
    }

    /** The activity goes: nobody answers any more. */
    fun leave() {
        prompt?.cancel()
        answer(false)
    }

    private fun answer(open: Boolean) {
        waiting?.success(open)
        waiting = null
        prompt = null
    }
}
