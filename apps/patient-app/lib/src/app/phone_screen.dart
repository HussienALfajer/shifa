import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/phone_lock.dart';

/// The phone's screen while something particular is on it.
abstract interface class PhoneScreen {
  /// Hides the app in the list of open apps (criterion 5), or no longer.
  Future<void> cover({required bool on});

  /// Keeps the screen lit (criterion 61), or no longer.
  Future<void> stayLit({required bool on});
}

/// The real [PhoneScreen].
class AndroidPhoneScreen implements PhoneScreen {
  /// Tells Android.
  const new();

  @override
  Future<void> cover({required bool on}) =>
      phoneChannel.invokeMethod<void>('cover', {'on': on});

  @override
  Future<void> stayLit({required bool on}) =>
      phoneChannel.invokeMethod<void>('stayLit', {'on': on});
}

/// The phone's screen.
final phoneScreenProvider = Provider<PhoneScreen>(
  (_) => const AndroidPhoneScreen(),
);

/// A drawn page of a PDF.
class PdfPage {
  /// One of [pages].
  const new({required this.pages, required this.picture});

  /// How many the document has.
  final int pages;

  /// The page itself; whoever shows it disposes of it.
  final ui.Image picture;
}

/// What the phone does with a paper.
abstract interface class PaperTools {
  /// Draws the page [index] of [pdf], [width] pixels across. Throws a
  /// [PlatformException] when it is no PDF.
  Future<PdfPage> page(Uint8List pdf, {required int index, required int width});

  /// Opens the phone's share sheet with [bytes] as a file called [name].
  Future<void> share(
    Uint8List bytes, {
    required String name,
    required String mediaType,
  });

  /// Opens the phone's share sheet with [words].
  Future<void> shareWords(String words);
}

/// The real [PaperTools].
class AndroidPaperTools implements PaperTools {
  /// Asks Android.
  const new();

  @override
  Future<PdfPage> page(
    Uint8List pdf, {
    required int index,
    required int width,
  }) async {
    final drawn = (await phoneChannel.invokeMapMethod<String, Object>('page', {
      'pdf': pdf,
      'index': index,
      'width': width,
    }))!;
    final picture = Completer<ui.Image>();
    ui.decodeImageFromPixels(
      drawn['pixels']! as Uint8List,
      drawn['width']! as int,
      drawn['height']! as int,
      ui.PixelFormat.rgba8888,
      picture.complete,
    );
    return PdfPage(
      pages: drawn['pages']! as int,
      picture: await picture.future,
    );
  }

  @override
  Future<void> share(
    Uint8List bytes, {
    required String name,
    required String mediaType,
  }) => phoneChannel.invokeMethod<void>('share', {
    'bytes': bytes,
    'name': name,
    'mime': mediaType,
  });

  @override
  Future<void> shareWords(String words) =>
      phoneChannel.invokeMethod<void>('shareWords', {'words': words});
}

/// What the phone does with a paper.
final paperToolsProvider = Provider<PaperTools>(
  (_) => const AndroidPaperTools(),
);
