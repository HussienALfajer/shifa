import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/phone_lock.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/start.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/core/typed.dart';
import 'package:patient_app/src/data/account/account_repository.dart';
import 'package:patient_app/src/data/account/phone_proof.dart';
import 'package:patient_app/src/data/family/family_repository.dart';
import 'package:patient_app/src/screens/account/lock_screens.dart';
import 'package:patient_app/src/screens/every.dart';
import 'package:patient_app/src/screens/family/charts_screens.dart';
import 'package:patient_app/src/screens/family/person_form.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/start/holder_steps.dart';
import 'package:patient_app/src/screens/start/proof_views.dart';
import 'package:patient_app/src/screens/start/sign_in_screen.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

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

/// «استعد حسابك القديم»: from the number that was lost to this one.
class RecoverScreen extends ConsumerStatefulWidget {
  /// Asks for the old number, then shows reception a code.
  const new({super.key});

  @override
  ConsumerState<RecoverScreen> createState() => _RecoverScreenState();
}

class _RecoverScreenState extends ConsumerState<RecoverScreen> with Pressing {
  final _phone = TextEditingController();
  PhoneCountry _country = PhoneCountry.syria;
  bool _wrong = false;
  (String, CounterCode)? _shown;
  IdentityCheck _check = IdentityCheck.waiting;

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  Future<void> _start() async {
    final phone = mobileNumber(_phone.text, _country);
    setState(() => _wrong = phone == null);
    if (phone == null) return;
    await press(
      () async {
        _shown = await ref.read(accountRepositoryProvider).startRecovery(phone);
        _check = IdentityCheck.waiting;
      },
      onError: (error) {
        final words = context.words;
        final said = isRefused(error, 'not_empty')
            ? words.patientAppRecoverNotEmpty
            : isRefused(error, 'claim_stopped')
            ? words.patientAppIdentityStopped
            : null;
        if (said == null) return false;
        ref
            .read(messageProvider.notifier)
            .say(Message(said, tone: ShifaSnackbarTone.error));
        return true;
      },
    );
  }

  Future<void> _ask() async {
    final id = _shown?.$1;
    if (id == null || _check != IdentityCheck.waiting) return;
    try {
      final (state, token) = await ref
          .read(accountRepositoryProvider)
          .recovery(id);
      if (!mounted || _shown?.$1 != id) return;
      switch (state) {
        case RecoveryState.waiting:
          return;
        case RecoveryState.expired:
          setState(() => _check = IdentityCheck.expired);
        case RecoveryState.stopped:
          setState(() => _check = IdentityCheck.stopped);
        case RecoveryState.done:
          if (token != null) await _open(token);
      }
    } on AppError {
      // Asked again in a moment.
    }
  }

  /// The older account is here, in place of this empty one.
  Future<void> _open(String token) async {
    final router = GoRouter.of(context);
    final family = ref.read(familyProvider.notifier);
    final account = ref.read(accountProvider.notifier);
    await ref.read(appGateProvider.notifier).openSession(token);
    await family.refresh();
    await account.refresh();
    router.go(Routes.home);
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    if (_shown case (_, final code)?) {
      return Every(
        SignInScreen.period,
        onTick: _ask,
        child: IdentityCodePage(
          code,
          check: _check,
          scan: words.patientAppRecoverScan,
          onBack: () => setState(() => _shown = null),
          onAgain: _start,
          busy: busy,
        ),
      );
    }
    return AppPage(
      title: words.patientAppRecoverTitle,
      fallback: Routes.me,
      foot: [MainButton(words.patientAppShowReceptionCode, _start, busy: busy)],
      children: [
        Say(words.patientAppRecoverIntro),
        PhoneFields(
          controller: _phone,
          country: _country,
          onCountry: (country) => setState(() => _country = country),
          label: words.patientAppRecoverPhone,
          wrong: _wrong,
          onSubmitted: _start,
        ),
        Say.quiet(words.patientAppRecoverText),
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
