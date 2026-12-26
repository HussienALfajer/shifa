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
    this.onWhatsApp,
    this.onPaper,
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

  /// Proves the number by its own WhatsApp, which does not wait; null where
  /// that opens nothing.
  final VoidCallback? onWhatsApp;

  /// Shows reception a paper, once it was stopped; null where there is no
  /// such way.
  final VoidCallback? onPaper;

  /// How long an account that opened stays there to be fetched.
  static const _openFor = Duration(days: 1);

  /// The screen before, when there is none.
  final String fallback;

  /// In place of the screen before.
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final now = ref.watch(nowProvider)();
    final at = opensAt ?? now;
    return AppPage(
      title: said.title,
      fallback: fallback,
      onBack: onBack,
      foot: [
        ...switch (check) {
          IdentityCheck.waiting => [
            if (onWhatsApp != null)
              MainButton.light(words.patientAppOpensNow, onWhatsApp),
          ],
          IdentityCheck.expired => [MainButton(words.patientAppRetry, onAgain)],
          IdentityCheck.stopped when onWhatsApp != null => [
            MainButton(words.patientAppOpensProve, onWhatsApp),
            if (onPaper != null)
              MainButton.light(words.patientAppShowReceptionCode, onPaper),
          ],
          // The same clinic would refuse it again: not the first thing to do.
          IdentityCheck.stopped => [
            MainButton.light(words.patientAppRecoverAgain, onAgain),
          ],
        },
      ],
      children: [
        switch (check) {
          IdentityCheck.waiting => OneThing(
            glyph: ShifaGlyphs.clock,
            title: said.opens(words.said(at, now)),
            lines: [
              said.opensText,
              words.patientAppRecoverOpensStay(
                when: words.dated(at.add(_openFor)),
              ),
            ],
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
