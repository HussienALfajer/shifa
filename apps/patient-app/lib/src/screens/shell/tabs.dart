import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/screens/shell/shell_screen.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «الرئيسية», with the inbox under the bell. Its content is A-11b-05's.
class HomeTab extends StatelessWidget {
  /// The first tab.
  const new({super.key});

  @override
  Widget build(BuildContext context) => TabFrame(
    title: context.words.patientAppName,
    actions: const [_Bell()],
    child: const NotYet(glyph: ShifaGlyphs.home),
  );
}

/// «مواعيدي». Its content is A-11b-05's.
class AppointmentsTab extends StatelessWidget {
  /// The second tab.
  const new({super.key});

  @override
  Widget build(BuildContext context) => TabFrame(
    title: context.words.patientAppTabAppointments,
    actions: const [_Bell()],
    child: const NotYet(glyph: ShifaGlyphs.calendar),
  );
}

/// «بحث». Its content is A-11b-05's.
class SearchTab extends StatelessWidget {
  /// The third tab.
  const new({super.key});

  @override
  Widget build(BuildContext context) => TabFrame(
    title: context.words.patientAppTabSearch,
    actions: const [_Bell()],
    child: const NotYet(glyph: ShifaGlyphs.search),
  );
}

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

/// «حسابي»: for now what the app is made of; the rest is A-11b-05's.
class AccountTab extends StatelessWidget {
  /// The fifth tab.
  const new({super.key});

  @override
  Widget build(BuildContext context) => TabFrame(
    title: context.words.patientAppTabAccount,
    actions: const [_Bell()],
    child: Column(
      spacing: context.shifa.spacing.space6,
      children: [
        const NotYet(glyph: ShifaGlyphs.person),
        ShifaRowList(
          rows: [
            ShifaRow(
              title: context.words.patientAppAboutTitle,
              leading: const ShifaIconBox(ShifaGlyphs.info),
              onPressed: () => context.go(Routes.about),
            ),
          ],
        ),
      ],
    ),
  );
}

/// The way to the inbox, on the tabs drawn with it (all but «ملفي»).
class _Bell extends StatelessWidget {
  const new();

  @override
  Widget build(BuildContext context) => ShifaIconButton(
    glyph: ShifaGlyphs.bell,
    label: context.words.patientAppInboxOpen,
    onPressed: () => context.push(Routes.inbox),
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

/// «الإشعارات», under the bell. Its content is A-11b-05's.
class InboxScreen extends StatelessWidget {
  /// The inbox.
  const new({super.key});

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final spacing = context.shifa.spacing;
    return Column(
      children: [
        ShifaAppBar(
          title: words.patientAppInboxTitle,
          backLabel: words.patientAppBack,
          onBack: () => context.pop(),
        ),
        Expanded(
          child: SingleChildScrollView(
            padding: EdgeInsetsDirectional.symmetric(
              horizontal: spacing.space4,
              vertical: spacing.space5,
            ),
            child: ShifaEmptyState(
              glyph: ShifaGlyphs.bell,
              title: words.patientAppNotYetTitle,
              text: words.patientAppNotificationsNotYetText,
            ),
          ),
        ),
      ],
    );
  }
}
