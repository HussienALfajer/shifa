import org.gradle.api.initialization.resolve.RepositoriesMode

// For CI alone: its job copies this file to ~/.gradle/init.d, where Flutter's own Gradle calls read
// it too. Maven Central refuses the runners' network at times (429, runs 51688086543 and
// 52448309052), for longer than a second try waits. Google's mirror of it is asked first; what the
// mirror does not have is looked for where the build says.
fun RepositoryHandler.mirrorFirst() {
    val mirror =
        maven {
            name = "MavenCentralMirror"
            url = uri("https://maven-central.storage-download.googleapis.com/maven2/")
        }
    remove(mirror)
    addFirst(mirror)
}

beforeSettings {
    pluginManagement.repositories.mirrorFirst()
}
settingsEvaluated {
    // A build that names no plugin repository has the portal, but only while none is named at all.
    if (pluginManagement.repositories.size == 1) pluginManagement.repositories.gradlePluginPortal()
    val shared = dependencyResolutionManagement
    if (shared.repositories.isNotEmpty()) shared.repositories.mirrorFirst()
    val perProject = shared.repositoriesMode.get() != RepositoriesMode.FAIL_ON_PROJECT_REPOS
    gradle.beforeProject {
        buildscript.repositories.mirrorFirst()
        if (perProject) repositories.mirrorFirst()
    }
}
