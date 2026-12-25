import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/phone_lock.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/start.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/core/typed.dart';
import 'package:patient_app/src/data/account/kept_recovery.dart';
import 'package:patient_app/src/data/family/family_repository.dart';
import 'package:patient_app/src/screens/account/lock_screens.dart';
import 'package:patient_app/src/screens/family/charts_screens.dart';
import 'package:patient_app/src/screens/family/person_form.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/words.dart';

/// «عرّفنا بنفسك»: the holder of a new account.
class MeScreen extends ConsumerStatefulWidget {
  /// After the first sign-in.
  const new({super.key});

  @override
  ConsumerState<MeScreen> createState() => _MeScreenState();
}

class _MeScreenState extends ConsumerState<MeScreen> with Pressing {
  final _form = PersonForm();

  @override
  void initState() {
    super.initState();
    unawaited(_goOnRecovering());
  }

  /// An older account may be on its way here for a day (criterion 10).
  Future<void> _goOnRecovering() async {
    final kept = await KeptRecovery.of(ref.read(storeProvider), _now());
    if (kept != null && mounted) await context.push(Routes.recover);
  }

  DateTime _now() => ref.read(nowProvider)();

  @override
  void dispose() {
    _form.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final draft = _form.read(clinicTime(ref.read(nowProvider)()));
    if (draft == null) return;
    final router = GoRouter.of(context);
    await press(
      () async {
        final family = ref.read(familyRepositoryProvider);
        await family.saveSelf(draft, version: 0);
        // Before the family is known to have a holder: that leaves this
        // screen, and the charts found come first.
        final next = await _next(family);
        await ref.read(familyProvider.notifier).refresh();
        router.go(next);
      },
      onError: (error) {
        if (isRefused(error, 'stale')) {
          // Saved already: the answer was lost.
          ref.read(familyProvider.notifier).refresh().ignore();
          return true;
        }
        if (!isRefused(error, 'validation_failed')) return false;
        _form.wrongName = true;
        return true;
      },
    );
  }

  Future<String> _next(FamilyRepository family) async {
    try {
      final (charts, _) = await family.chartsOnMyNumber();
      if (charts.any((c) => c.status == FoundChartStatus.free)) {
        return Routes.found;
      }
    } on AppError {
      // They are offered again under «عائلتي».
    }
    final after = ref.read(afterSignInProvider);
    return after;
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return AppPage(
      title: words.patientAppMeTitle,
      root: true,
      foot: [
        MainButton(words.patientAppContinue, _save, busy: busy),
        MainButton.light(
          words.patientAppMeHadAccount,
          busy ? null : () => context.push(Routes.recover),
        ),
      ],
      children: [
        PersonFields(
          _form,
          withRelation: false,
          dateHelper: words.patientAppMeDateHelp,
        ),
      ],
    );
  }
}

/// «وجدنا ملفين على رقمك»: once, right after the first sign-in.
class FoundScreen extends ConsumerWidget {
  /// The charts on the number.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final found = ref.watch(foundChartsProvider);
    final charts = found.value?.charts;
    final open = charts?.where((c) => c.status != FoundChartStatus.linked);
    final canLock = ref.watch(lockAvailableProvider).value ?? false;
    final locked = ref.watch(fileLockSettingProvider) ?? true;
    void on() => context.go(
      canLock && !locked ? Routes.lockOffer : ref.read(afterSignInProvider),
    );
    return AppPage(
      title: charts == null
          ? words.patientAppChartsTitle
          : words.patientAppFoundTitle(count: charts.length),
      onBack: on,
      foot: [
        if (open != null && open.isEmpty)
          MainButton(words.patientAppContinue, on)
        else
          MainButton.light(words.patientAppNotNow, on),
      ],
      children: [
        if (charts != null) ...[
          Say(words.patientAppFoundText),
          FoundCharts(charts),
          Say.small(words.patientAppFoundFirstName),
        ] else if (found.hasError)
          FailedNotice(
            error: AppError.from(found.error!),
            onRetry: () async => ref.invalidate(foundChartsProvider),
          )
        else
          const Shapes(count: 2),
      ],
    );
  }
}

/// «حسابك قيد الحذف»: all that answers during the fourteen days.
class RestoreScreen extends ConsumerStatefulWidget {
  /// Before the account goes.
  const new({super.key});

  @override
  ConsumerState<RestoreScreen> createState() => _RestoreScreenState();
}

class _RestoreScreenState extends ConsumerState<RestoreScreen> with Pressing {
  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final account = ref.watch(accountProvider.notifier);
    final deletesOn = ref.watch(accountProvider).value?.deletesOn;
    return AppPage(
      title: words.patientAppRestoreTitle,
      root: true,
      foot: [
        MainButton(
          words.patientAppRestore,
          () => press(account.restore),
          busy: pressed == 'main',
        ),
        MainButton.light(
          words.patientAppRestoreNot,
          () => press(account.signOut, name: 'out'),
          busy: pressed == 'out',
        ),
      ],
      children: [
        if (deletesOn != null)
          Say(
            words.patientAppRestoreWhen(
              date: ltr(typedDateOf(clinicTime(deletesOn))),
            ),
          )
        else
          Say(words.patientAppRestoreSoon),
        Say.quiet(words.patientAppRestoreText),
      ],
    );
  }
}
