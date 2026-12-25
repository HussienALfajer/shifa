import java.net.URI
import java.util.Base64
import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// The release key never enters the repository (ADR-0026). SHIFA_ANDROID_SIGNING names a properties
// file outside it: storeFile, storePassword, keyAlias, keyPassword.
val signingPath: String? = System.getenv("SHIFA_ANDROID_SIGNING")
// CI and a developer's phone: a release build signed with the debug key. Never handed out.
val debugSigned = System.getenv("SHIFA_ANDROID_DEBUG_SIGNED") == "1"

// The public site this build was given (--dart-define=SHIFA_SITE_URL=…), whose clinics' links the
// app opens. Hosts are never in the repository (ADR-0026).
val siteHost: String =
    (project.findProperty("dart-defines") as String?)
        .orEmpty()
        .split(",")
        .map { String(Base64.getDecoder().decode(it)) }
        .firstOrNull { it.startsWith("SHIFA_SITE_URL=") }
        ?.let { URI(it.substringAfter("=")).host }
        ?: "localhost"

android {
    namespace = "app.shifa.patient"
    // flutter_local_notifications is built against 37; what the app promises Android stays targetSdk.
    compileSdk = maxOf(37, flutter.compileSdkVersion)
    ndkVersion = flutter.ndkVersion

    compileOptions {
        // flutter_local_notifications uses java.time, which older Androids do not have.
        isCoreLibraryDesugaringEnabled = true
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // Cannot change after the first publication: settled with the owner before it (OD-285).
        applicationId = "app.shifa.patient"
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
        manifestPlaceholders["siteHost"] = siteHost
    }

    androidResources {
        // The app is Arabic; the libraries' other languages would only add weight.
        localeFilters += listOf("ar", "en")
    }

    packaging {
        // Native code compressed in the APK and unpacked at install: with the code reader the file
        // is otherwise over its 30 MB (criterion 32), and it is the download that people pay for.
        jniLibs.useLegacyPackaging = true
    }

    signingConfigs {
        if (signingPath != null) {
            create("release") {
                val signing = Properties()
                file(signingPath).inputStream().use { signing.load(it) }
                storeFile = file(signing.getProperty("storeFile"))
                storePassword = signing.getProperty("storePassword")
                keyAlias = signing.getProperty("keyAlias")
                keyPassword = signing.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            signingConfig =
                when {
                    signingPath != null -> signingConfigs.getByName("release")
                    debugSigned -> signingConfigs.getByName("debug")
                    // No key: the check below stops the build with the reason.
                    else -> null
                }
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

gradle.taskGraph.whenReady {
    val release = allTasks.any { it.name.matches(Regex("(package|bundle)Release.*")) }
    if (release && signingPath == null && !debugSigned) {
        throw GradleException(
            "A release needs SHIFA_ANDROID_SIGNING (the properties file of the release key), " +
                "or SHIFA_ANDROID_DEBUG_SIGNED=1 for a build that is never handed out.",
        )
    }
}

dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.5")
}

flutter {
    source = "../.."
}
