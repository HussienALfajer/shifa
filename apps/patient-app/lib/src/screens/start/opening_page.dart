import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/account/account_repository.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// What an [OpeningPage] says.
typedef OpeningWords = ({
  String title,
  String Function(String when) opens,
  String opensText,
  String lateTitle,
  String lateText,
  String usedTitle,
  String usedText,
});

/// An account that opens here a day after reception's word, unless somebody
/// uses it on another phone until then.
class OpeningPage extends ConsumerWidget {
  /// Opens at [opensAt]; null once it does not any more.
  const new(
    this.opensAt, {
    required this.check,
    required this.said,
    required this.onAgain,
    this.fallback = Routes.home,
    this.onBack,
    super.key,
  });

  /// When.
  final DateTime? opensAt;

  /// How it stands.
  final IdentityCheck check;

  /// In which words.
  final OpeningWords said;

  /// Starts over.
  final VoidCallback onAgain;

  /// The screen before, when there is none.
  final String fallback;

  /// In place of the screen before.
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final now = ref.watch(nowProvider)();
    return AppPage(
      title: said.title,
      fallback: fallback,
      onBack: onBack,
      foot: [
        if (check != IdentityCheck.waiting)
          MainButton(words.patientAppRetry, onAgain),
      ],
      children: [
        switch (check) {
          IdentityCheck.waiting => OneThing(
            glyph: ShifaGlyphs.clock,
            title: said.opens(words.at(opensAt ?? now, now)),
            lines: [said.opensText, words.patientAppRecoverOpensStay],
          ),
          IdentityCheck.expired => ShifaNotice(
            tone: ShifaStatusTone.warning,
            glyph: ShifaGlyphs.clock,
            title: said.lateTitle,
            text: said.lateText,
          ),
          IdentityCheck.stopped => ShifaNotice(
            tone: ShifaStatusTone.danger,
            glyph: ShifaGlyphs.error,
            title: said.usedTitle,
            text: said.usedText,
          ),
        },
      ],
    );
  }
}
