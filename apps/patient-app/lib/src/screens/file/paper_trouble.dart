import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/opened_paper.dart';
import 'package:patient_app/src/app/phone.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/data/papers/paper.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/system/gate_screens.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// While a paper is on its way.
class PaperFetching extends StatelessWidget {
  /// Of [kind].
  const new({required this.kind, super.key});

  /// What it is, when the list knows.
  final PaperKind? kind;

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
              Say(switch (kind) {
                PaperKind.teeth => words.patientFileMouthFetching,
                PaperKind.plan => words.patientPlanFetching,
                _ => words.patientFileFetching,
              }, centred: true),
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
    required this.kind,
    required this.error,
    required this.phone,
    required this.onRetry,
    super.key,
  });

  /// What happened.
  final PaperTrouble trouble;

  /// What it is, when the list knows: a mouth and a plan are no files.
  final PaperKind? kind;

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
          title: switch (kind) {
            PaperKind.teeth => words.patientFileMouthGoneTitle,
            PaperKind.plan => words.patientPlanGoneTitle,
            _ => words.patientFileGoneTitle,
          },
          text: switch (kind) {
            _ when !isWithdrawn => words.patientFileGoneText,
            PaperKind.teeth => words.patientFileMouthWithdrawnText,
            PaperKind.plan => words.patientPlanWithdrawnText,
            _ => words.patientFileWithdrawnText,
          },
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
          title: switch (kind) {
            PaperKind.teeth => words.patientFileMouthOfflineTitle,
            PaperKind.plan => words.patientPlanOfflineTitle,
            _ => words.patientFileOfflinePaperTitle,
          },
          text: switch (kind) {
            PaperKind.teeth => words.patientFileMouthOfflineText,
            PaperKind.plan => words.patientPlanOfflineText,
            _ => words.patientFileOfflinePaperText,
          },
          action: kind == PaperKind.teeth || kind == PaperKind.plan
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
        final failed = switch (kind) {
          PaperKind.teeth => (
            words.patientFileMouthFailedTitle,
            words.patientFileMouthFailedText,
          ),
          PaperKind.plan => (
            words.patientPlanFailedTitle,
            words.patientPlanFailedText,
          ),
          _ => null,
        };
        if (failed case (final title, final text)) {
          return ShifaEmptyState(
            glyph: ShifaGlyphs.warning,
            title: title,
            text:
                '$text '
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
