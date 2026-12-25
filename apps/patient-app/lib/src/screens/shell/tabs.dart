import 'package:flutter/widgets.dart';
import 'package:patient_app/src/screens/shell/shell_screen.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «ملفي». Its content is A-11b-06's.
class FileTab extends StatelessWidget {
  /// The fourth tab.
  const new({super.key});

  @override
  Widget build(BuildContext context) => TabFrame(
    title: context.words.patientAppTabFile,
    child: const NotYet(glyph: ShifaGlyphs.document),
  );
}

/// A tab whose slice has not come says so: no made-up content (the app is not
/// handed out before every tab is real).
class NotYet extends StatelessWidget {
  /// Not there yet, under [glyph].
  const new({required this.glyph, super.key});

  /// The tab's picture.
  final ShifaGlyphData glyph;

  @override
  Widget build(BuildContext context) => ShifaEmptyState(
    glyph: glyph,
    title: context.words.patientAppNotYetTitle,
    text: context.words.patientAppNotYetText,
  );
}
