package app.shifa.patient

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.system.Os
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.io.FileDescriptor
import java.io.FileOutputStream
import java.io.FileInputStream
import java.nio.ByteBuffer
import java.util.concurrent.Executors

// Wider than any phone's screen, and few enough pixels for a phone with 2 GB of memory.
private const val WIDEST = 2000
private const val TALLEST = 6000

// Draws a page of a paper with Android's own renderer (lib/src/app/paper_pages.dart). The renderer
// reads a file, and the paper must not lie readable on the phone: from Android 11 the file is in
// memory only, and before that its name is erased before a byte is written.
class PaperPages(private val context: Context) {
    private val worker = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())

    fun page(
        pdf: ByteArray,
        index: Int,
        width: Int,
        result: MethodChannel.Result,
    ) {
        worker.execute {
            val drawn = runCatching { draw(pdf, index, width) }
            main.post {
                // No detail: a renderer's message could name what it read.
                drawn.fold(result::success) { result.error("unreadable", null, null) }
            }
        }
    }

    fun close() = worker.shutdown()

    private fun draw(
        pdf: ByteArray,
        index: Int,
        width: Int,
    ): Map<String, Any> =
        unnamed(pdf).use { file ->
            PdfRenderer(file).use { paper ->
                paper.openPage(index).use { page ->
                    val across = width.coerceIn(1, WIDEST)
                    val down = (across.toLong() * page.height / page.width).toInt().coerceIn(1, TALLEST)
                    val picture = Bitmap.createBitmap(across, down, Bitmap.Config.ARGB_8888)
                    picture.eraseColor(Color.WHITE)
                    page.render(picture, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                    val pixels = ByteBuffer.allocate(picture.byteCount)
                    picture.copyPixelsToBuffer(pixels)
                    picture.recycle()
                    mapOf(
                        "pages" to paper.pageCount,
                        "width" to across,
                        "height" to down,
                        "pixels" to pixels.array(),
                    )
                }
            }
        }

    private fun unnamed(pdf: ByteArray): ParcelFileDescriptor {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val memory = Os.memfd_create("paper", 0)
            return try {
                fill(FileOutputStream(memory), memory, pdf)
            } finally {
                Os.close(memory)
            }
        }
        val file = File.createTempFile("paper", null, context.cacheDir)
        val open = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_WRITE)
        return open.use {
            check(file.delete())
            fill(FileOutputStream(it.fileDescriptor), it.fileDescriptor, pdf)
        }
    }

    // The renderer owns what it is given, so it gets a copy of the descriptor.
    private fun fill(
        out: FileOutputStream,
        file: FileDescriptor,
        pdf: ByteArray,
    ): ParcelFileDescriptor {
        out.write(pdf)
        FileInputStream(file).channel.position(0)
        return ParcelFileDescriptor.dup(file)
    }
}
