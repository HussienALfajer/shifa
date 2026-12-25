import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The way to the inbox, on the tabs drawn with it (all but «ملفي»).
class InboxBell extends StatelessWidget {
  /// The bell.
  const new({super.key});

  @override
  Widget build(BuildContext context) => ShifaIconButton(
    glyph: ShifaGlyphs.bell,
    label: context.words.patientAppInboxOpen,
    onPressed: () => context.push(Routes.inbox),
  );
}
