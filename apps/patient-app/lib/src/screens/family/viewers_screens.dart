import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/family/family_repository.dart';
import 'package:patient_app/src/screens/family/charts_screens.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/sheets.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «من يرى ملفي من عائلتي».
class ViewersScreen extends ConsumerStatefulWidget {
  /// Whom the holder let see their file.
  const new({super.key});

  @override
  ConsumerState<ViewersScreen> createState() => _ViewersScreenState();
}

class _ViewersScreenState extends ConsumerState<ViewersScreen> with Pressing {
  /// The name they gave themselves, or what they call the holder.
  String _name(FileViewer viewer) =>
      viewer.name ??
      context.words.patientAppViewerUnnamed(who: viewer.relation.name);

  Future<void> _end(FileViewer viewer) async {
    final words = context.words;
    final yes = await confirmSheet(
      context,
      title: words.patientAppViewerEndTitle(name: _name(viewer)),
      body: [Say(words.patientAppViewerEndText)],
      confirm: words.patientAppViewerEndConfirm,
    );
    if (!yes || !mounted) return;
    await press(
      name: viewer.id,
      () => ref.read(fileViewersProvider.notifier).end(viewer),
    );
    ref.read(accountProvider.notifier).refresh().ignore();
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    void give() => context.push(Routes.viewersGive);
    return AppPage(
      title: words.patientAppViewersTitle,
      fallback: Routes.account,
      children: switch (ref.watch(fileViewersProvider)) {
        AsyncData(value: (viewers: [], missing: [])) => [
          ShifaEmptyState(
            glyph: ShifaGlyphs.lock,
            title: words.patientAppViewersNone,
            text: words.patientAppViewersNoneText,
            action: ShifaButton(
              label: words.patientAppViewersGive,
              onPressed: give,
            ),
          ),
        ],
        AsyncData(:final value) => [
          if (value.missing.isNotEmpty) MissingClinics(value.missing),
          if (value.viewers.isNotEmpty) ...[
            ShifaRowList(
              rows: [for (final viewer in value.viewers) _row(viewer)],
            ),
            Say.small(words.patientAppViewersOnly),
          ],
          MainButton.second(
            words.patientAppViewersAdd,
            give,
            glyph: ShifaGlyphs.add,
          ),
        ],
        AsyncError(:final error) => [
          FailedNotice(
            error: AppError.from(error),
            onRetry: () async => ref.invalidate(fileViewersProvider),
          ),
        ],
        _ => const [Shapes(count: 1)],
      },
    );
  }

  ShifaRow _row(FileViewer viewer) {
    final words = context.words;
    final name = _name(viewer);
    final date = ltr(dateText(clinicTime(viewer.since)));
    return ShifaRow(
      title: name,
      subtitle: viewer.fromOwnPhone
          ? words.patientAppViewerByPhone(date: date)
          : words.patientAppViewerAtClinic(date: date),
      leading: ShifaAvatar(name: name, decorative: true),
      chevron: false,
      end: ShifaButton(
        label: words.patientAppViewerEnd,
        variant: ShifaButtonVariant.ghost,
        loading: pressed == viewer.id,
        onPressed: () => _end(viewer),
      ),
    );
  }
}

/// «افتح ملفك لشخص من عائلتك»: what they will see, then the code to read out.
class GiveConsentScreen extends ConsumerStatefulWidget {
  /// Before the code.
  const new({super.key});

  @override
  ConsumerState<GiveConsentScreen> createState() => _GiveConsentScreenState();
}

class _GiveConsentScreenState extends ConsumerState<GiveConsentScreen>
    with Pressing {
  String? _code;

  Future<void> _give() => press(
    () async {
      final given = await ref.read(familyRepositoryProvider).giveConsentCode();
      _code = given.code;
    },
    onError: (error) {
      if (!isRefused(error, 'no_own_chart')) return false;
      ref
          .read(messageProvider.notifier)
          .say(
            Message(
              context.words.patientAppGiveNoChart,
              tone: ShifaSnackbarTone.error,
            ),
          );
      return true;
    },
  );

  Future<void> _stop() async {
    final stopped = await press(
      ref.read(familyRepositoryProvider).endConsentCode,
      name: 'stop',
    );
    if (stopped && mounted) setState(() => _code = null);
  }

  void _done() {
    ref.invalidate(fileViewersProvider);
    unawaited(ref.read(accountProvider.notifier).refresh());
    goBack(context, fallback: Routes.viewers);
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final code = _code;
    if (code != null) return _codePage(code);
    return AppPage(
      title: words.patientAppGiveTitle,
      fallback: Routes.viewers,
      foot: [
        MainButton(words.patientAppGiveAgree, _give, busy: busy),
        MainButton.light(
          words.patientAppUndo,
          busy ? null : () => goBack(context, fallback: Routes.viewers),
        ),
      ],
      children: [
        Say(words.patientAppGiveIntro),
        Stacked(
          children: [
            Say.heading(words.patientAppGiveSees),
            ShifaFacts(
              facts: [
                ShifaFact(ShifaGlyphs.document, words.patientAppGivePapers),
                ShifaFact(ShifaGlyphs.drop, words.patientAppGiveHealth),
              ],
            ),
          ],
        ),
        Say.quiet(words.patientAppGiveEnds),
      ],
    );
  }

  Widget _codePage(String code) {
    final words = context.words;
    return AppPage(
      title: words.patientAppGiveCodeTitle,
      onBack: _done,
      foot: [
        MainButton(words.patientAppDone, busy ? null : _done),
        MainButton.light(
          words.patientAppGiveCodeStop,
          _stop,
          busy: pressed == 'stop',
        ),
      ],
      children: [
        Center(
          child: ShifaCodeCells(code: code, label: words.patientAppCodeLabel),
        ),
        Say.small(words.patientAppClaimMinutes(count: 10), centred: true),
        Say(words.patientAppGiveCodeText, centred: true),
      ],
    );
  }
}
