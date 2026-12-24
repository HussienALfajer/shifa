import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

/// Loads the app's Arabic font, so that text has its real size in a test.
Future<void> loadShifaFonts() async {
  final loader = FontLoader('packages/shifa_ui/Shifa Sans Arabic');
  for (final weight in const [400, 500, 600, 700]) {
    loader.addFont(
      rootBundle.load(
        'packages/shifa_ui/fonts/ibm-plex-sans-arabic-$weight.ttf',
      ),
    );
  }
  await loader.load();
}

/// Writes what the screen shows to the folder `SHIFA_PICTURES`, for a person
/// to look at; nothing without it. Never compared, never committed.
Future<void> savePicture(WidgetTester tester, String name) async {
  final folder = Platform.environment['SHIFA_PICTURES'];
  if (folder == null) return;
  final view = tester.binding.renderViews.single;
  final layer = view.debugLayer! as OffsetLayer;
  await tester.runAsync(() async {
    final image = await layer.toImage(view.paintBounds, pixelRatio: 2);
    final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
    image.dispose();
    await File('$folder/$name.png').writeAsBytes(bytes!.buffer.asUint8List());
  });
}
