package app.shifa.patient

import android.app.Activity
import android.content.ClipData
import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.database.Cursor
import android.database.MatrixCursor
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.OpenableColumns
import java.io.File
import java.io.FileNotFoundException
import java.util.UUID

private const val FOLDER = "shared"

// The one paper the patient chose to send out of the app, after a warning (criterion 25). It lies
// readable in the app's own cache only until the next one is sent, a paper is taken back, the account leaves
// or the app starts again, under a random address that only the app they chose is allowed to read.
class SharedPapers : ContentProvider() {
    override fun onCreate(): Boolean = true

    // Not exported: only an address granted with FLAG_GRANT_READ_URI_PERMISSION arrives here.
    override fun openFile(
        uri: Uri,
        mode: String,
    ): ParcelFileDescriptor {
        if (mode != "r") throw FileNotFoundException()
        return ParcelFileDescriptor.open(fileOf(uri), ParcelFileDescriptor.MODE_READ_ONLY)
    }

    override fun query(
        uri: Uri,
        projection: Array<out String>?,
        selection: String?,
        selectionArgs: Array<out String>?,
        sortOrder: String?,
    ): Cursor {
        val file = fileOf(uri)
        val columns = projection ?: arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE)
        val row =
            columns.map {
                when (it) {
                    OpenableColumns.DISPLAY_NAME -> file.name
                    OpenableColumns.SIZE -> file.length()
                    else -> null
                }
            }
        return MatrixCursor(columns, 1).apply { addRow(row) }
    }

    override fun getType(uri: Uri): String =
        when (fileOf(uri).extension) {
            "pdf" -> "application/pdf"
            "png" -> "image/png"
            "webp" -> "image/webp"
            else -> "image/jpeg"
        }

    override fun insert(
        uri: Uri,
        values: ContentValues?,
    ): Uri? = null

    override fun update(
        uri: Uri,
        values: ContentValues?,
        selection: String?,
        selectionArgs: Array<out String>?,
    ): Int = 0

    override fun delete(
        uri: Uri,
        selection: String?,
        selectionArgs: Array<out String>?,
    ): Int = 0

    // `/<random>/<name>`, both as [send] made them; anything else is no file of ours.
    private fun fileOf(uri: Uri): File {
        val folder = folder(context ?: throw FileNotFoundException())
        val (id, name) = uri.pathSegments.takeIf { it.size == 2 } ?: throw FileNotFoundException()
        val file = File(File(folder, id), name)
        if (!file.canonicalPath.startsWith(folder.canonicalPath + File.separator)) throw FileNotFoundException()
        if (!file.isFile) throw FileNotFoundException()
        return file
    }

    companion object {
        private fun folder(context: Context) = File(context.cacheDir, FOLDER)

        /** Erases what was sent before. */
        fun clear(context: Context) {
            folder(context).deleteRecursively()
        }

        /** Opens the phone's share sheet with [bytes] as a file called [name]. */
        fun send(
            activity: Activity,
            bytes: ByteArray,
            name: String,
            mime: String,
        ) {
            clear(activity)
            val id = UUID.randomUUID().toString()
            val file = File(File(folder(activity), id).apply { mkdirs() }, File(name).name)
            file.writeBytes(bytes)
            val address =
                Uri
                    .Builder()
                    .scheme("content")
                    .authority("${activity.packageName}.shared")
                    .appendPath(id)
                    .appendPath(file.name)
                    .build()
            val send =
                Intent(Intent.ACTION_SEND)
                    .setType(mime)
                    .putExtra(Intent.EXTRA_STREAM, address)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            // The chooser grants what the clip data holds.
            send.clipData = ClipData.newRawUri(null, address)
            activity.startActivity(Intent.createChooser(send, null))
        }
    }
}
