import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:patient_app/src/app/phone_screen.dart';

/// The parts of a phone that the medical file uses, as a test sets and looks
/// at them.
class FakeDevice implements PhoneScreen, PaperTools {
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
    phoneScreenProvider.overrideWithValue(this),
    paperToolsProvider.overrideWithValue(this),
  ];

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

  @override
  Future<void> share(
    Uint8List bytes, {
    required String name,
    required String mediaType,
  }) async => shared.add((name: name, mediaType: mediaType, bytes: bytes));

  @override
  Future<void> forgetShared() async => shared.clear();
}
