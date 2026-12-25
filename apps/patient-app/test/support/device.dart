import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:patient_app/src/app/phone_lock.dart';
import 'package:patient_app/src/app/phone_screen.dart';

/// The parts of a phone that a test sets and looks at.
class FakeDevice implements PhoneLock, PhoneScreen, PaperTools {
  /// Whether the phone has a lock.
  bool hasLock = true;

  /// Whether the patient passes it.
  bool passes = true;

  /// The titles the lock was asked under.
  final asked = <String>[];

  /// Whether the app is hidden in the list of open apps.
  bool covered = false;

  /// Whether the screen is kept lit.
  bool lit = false;

  /// The pages of every PDF; 0 for one that cannot be drawn.
  int pages = 1;

  /// What was given to the share sheet.
  final shared = <({String name, String mediaType, Uint8List bytes})>[];

  /// In place of the real ones.
  List<Override> get overrides => [
    phoneLockProvider.overrideWithValue(this),
    phoneScreenProvider.overrideWithValue(this),
    paperToolsProvider.overrideWithValue(this),
  ];

  @override
  Future<bool> available() async => hasLock;

  @override
  Future<bool> unlock(String reason) async {
    asked.add(reason);
    return hasLock && passes;
  }

  @override
  Future<void> cover({required bool on}) async => covered = on;

  @override
  Future<void> stayLit({required bool on}) async => lit = on;

  @override
  Future<PdfPage> page(
    Uint8List pdf, {
    required int index,
    required int width,
  }) async {
    if (index >= pages) throw PlatformException(code: 'unreadable');
    // An A5 sheet with a few lines on it, small: a test draws many.
    const size = ui.Size(148, 210);
    final recorder = ui.PictureRecorder();
    final canvas = ui.Canvas(recorder)
      ..drawRect(
        ui.Offset.zero & size,
        ui.Paint()..color = const ui.Color(0xFFFFFFFF),
      );
    for (var line = 1; line < 8; line++) {
      canvas.drawRect(
        ui.Rect.fromLTWH(20, line * 20, 108, 3),
        ui.Paint()..color = const ui.Color(0xFF333333),
      );
    }
    final picture = recorder.endRecording();
    final image = picture.toImageSync(148, 210);
    picture.dispose();
    return PdfPage(pages: pages, picture: image);
  }

  /// The words given to the share sheet.
  final said = <String>[];

  @override
  Future<void> shareWords(String words) async => said.add(words);

  @override
  Future<void> share(
    Uint8List bytes, {
    required String name,
    required String mediaType,
  }) async => shared.add((name: name, mediaType: mediaType, bytes: bytes));
}
