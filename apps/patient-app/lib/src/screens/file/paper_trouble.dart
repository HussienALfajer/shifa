import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/opened_paper.dart';
import 'package:patient_app/src/app/phone.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/system/gate_screens.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// While a paper is on its way.
class PaperFetching extends StatelessWidget {
  /// A mouth when [isMouth].
  const new({required this.isMouth, super.key});

  /// Not a paper but «مخطط أسناني».
  final bool isMouth;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final spacing = context.shifa.spacing;
    return Semantics(
      liveRegion: true,
      child: ShifaCard(
        child: SizedBox(
          width: double.infinity,
          child: Column(
            spacing: spacing.space3,
            children: [
              ShifaSpinner(size: spacing.space6),
              Say(
                isMouth
                    ? words.patientFileMouthFetching
                    : words.patientFileFetching,
                centred: true,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Why a paper is not shown, and what can be done about it.
class PaperTroubleNotice extends ConsumerWidget {
  /// For [trouble].
  const new(
    this.trouble, {
    required this.isMouth,
    required this.error,
    required this.phone,
    required this.onRetry,
    super.key,
  });

  /// What happened.
  final PaperTrouble trouble;

  /// Not a paper but «مخطط أسناني».
  final bool isMouth;

  /// Behind [PaperTrouble.failed].
  final AppError? error;

  /// The clinic's, when it is known.
  final String? phone;

  /// Tries again.
  final Future<void> Function() onRetry;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final again = MainButton(
      words.patientFileDownloadAgain,
      () => unawaited(onRetry()),
    );
    switch (trouble) {
      case PaperTrouble.withdrawn || PaperTrouble.gone:
        final phone = this.phone;
        final isWithdrawn = trouble == PaperTrouble.withdrawn;
        return ShifaEmptyState(
          glyph: ShifaGlyphs.eyeOff,
          title: isMouth
              ? words.patientFileMouthGoneTitle
              : words.patientFileGoneTitle,
          text: !isWithdrawn
              ? words.patientFileGoneText
              : isMouth
              ? words.patientFileMouthWithdrawnText
              : words.patientFileWithdrawnText,
          action: phone == null
              ? null
              : MainButton.second(
                  words.patientFileCallClinic,
                  () => unawaited(_call(ref.read(phoneProvider), phone)),
                  glyph: ShifaGlyphs.phone,
                ),
        );
      case PaperTrouble.offline:
        return ShifaEmptyState(
          glyph: ShifaGlyphs.offline,
          title: isMouth
              ? words.patientFileMouthOfflineTitle
              : words.patientFileOfflinePaperTitle,
          text: isMouth
              ? words.patientFileMouthOfflineText
              : words.patientFileOfflinePaperText,
          action: isMouth
              ? MainButton.second(
                  words.patientAppRetry,
                  () => unawaited(onRetry()),
                )
              : again,
        );
      case PaperTrouble.broken || PaperTrouble.slow:
        return ShifaEmptyState(
          glyph: ShifaGlyphs.warning,
          title: words.patientFileBrokenTitle,
          text: trouble == PaperTrouble.broken
              ? words.patientFileBrokenText
              : words.patientFileSlowText,
          action: again,
        );
      case PaperTrouble.newer:
        return ShifaEmptyState(
          glyph: ShifaGlyphs.download,
          title: words.patientFilePaperUnknown,
          text: words.patientFileUpdateText,
          action: MainButton(
            words.patientFileUpdateGo,
            () => unawaited(updateApp(ref)),
          ),
        );
      case PaperTrouble.failed:
        if (isMouth) {
          return ShifaEmptyState(
            glyph: ShifaGlyphs.warning,
            title: words.patientFileMouthFailedTitle,
            text:
                '${words.patientFileMouthFailedText} '
                '${errorWords(words, error ?? const ServerError())}',
            action: MainButton(
              words.patientAppRetry,
              () => unawaited(onRetry()),
            ),
          );
        }
        return FailedNotice(
          error: error ?? const ServerError(),
          onRetry: onRetry,
        );
    }
  }

  static Future<void> _call(Phone phone, String number) =>
      phone.open(Uri(scheme: 'tel', path: number));
}
