import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/app_gate.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/account/account_repository.dart';
import 'package:patient_app/src/data/account/kept_recovery.dart';
import 'package:patient_app/src/screens/every.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/start/holder_steps.dart';
import 'package:patient_app/src/screens/start/proof_views.dart';
import 'package:patient_app/src/screens/start/sign_in_screen.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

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
  KeptRecovery? _asked;
  IdentityCheck _check = IdentityCheck.waiting;
  DateTime? _lastRead;

  @override
  void initState() {
    super.initState();
    unawaited(_goOn());
  }

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  DateTime _now() => ref.read(nowProvider)();

  Future<void> _goOn() async {
    final kept = await KeptRecovery.of(ref.read(storeProvider), _now());
    if (kept == null || !mounted || _asked != null) return;
    setState(() => _asked = kept);
    await _read();
  }

  Future<void> _start() async {
    // Asked again after the app was closed: the number is typed anew.
    if (_asked != null && _phone.text.isEmpty) return await _drop();
    final phone = mobileNumber(_phone.text, _country);
    setState(() => _wrong = phone == null);
    if (phone == null) return;
    final store = ref.read(storeProvider);
    await press(
      () async {
        final (id, code) = await ref
            .read(accountRepositoryProvider)
            .startRecovery(phone);
        final asked = KeptRecovery(id: id, code: code);
        await asked.keep(store);
        _asked = asked;
        _lastRead = null;
        _check = IdentityCheck.waiting;
      },
      onError: (error) {
        final words = context.words;
        final said = isRefused(error, 'account_in_use')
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

  Future<void> _drop() async {
    setState(() => _asked = null);
    await KeptRecovery.forget(ref.read(storeProvider));
  }

  /// Every few seconds while reception reads the papers; every minute while
  /// the account's day passes.
  Future<void> _tick() async {
    final opensAt = _asked?.opensAt;
    final last = _lastRead;
    final now = _now();
    if (opensAt != null &&
        last != null &&
        now.isBefore(opensAt) &&
        now.difference(last) < const Duration(minutes: 1)) {
      return;
    }
    await _read();
  }

  Future<void> _read() async {
    final asked = _asked;
    if (asked == null || _check != IdentityCheck.waiting) return;
    final store = ref.read(storeProvider);
    _lastRead = _now();
    try {
      final read = await ref.read(accountRepositoryProvider).recovery(asked.id);
      if (!mounted || _asked?.id != asked.id) return;
      switch (read.state) {
        case RecoveryState.waiting:
          final opensAt = read.opensAt;
          if (opensAt == null || opensAt == asked.opensAt) return;
          final opening = asked.opening(opensAt);
          setState(() => _asked = opening);
          await opening.keep(store);
        case RecoveryState.expired:
          setState(() => _check = IdentityCheck.expired);
          await KeptRecovery.forget(store);
        case RecoveryState.stopped:
          setState(() => _check = IdentityCheck.stopped);
          await KeptRecovery.forget(store);
        case RecoveryState.done:
          if (read.token case final token?) await _open(token);
      }
    } on AppError catch (error) {
      // Anything else is asked again in a moment.
      if (!isRefused(error, 'not_found') || !mounted) return;
      setState(() => _check = IdentityCheck.expired);
      await KeptRecovery.forget(store);
    }
  }

  /// The older account is here, in place of this empty one.
  Future<void> _open(String token) async {
    final router = GoRouter.of(context);
    final family = ref.read(familyProvider.notifier);
    final account = ref.read(accountProvider.notifier);
    final store = ref.read(storeProvider);
    await ref.read(appGateProvider.notifier).openSession(token);
    await KeptRecovery.forget(store);
    await family.refresh();
    await account.refresh();
    router.go(Routes.home);
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    if (_asked case final asked?) {
      return Every(
        SignInScreen.period,
        onTick: _tick,
        child: switch (asked.opensAt) {
          final opensAt? => _OpeningPage(
            opensAt,
            check: _check,
            onAgain: _drop,
          ),
          null => IdentityCodePage(
            asked.code,
            check: _check,
            scan: words.patientAppRecoverScan,
            onBack: _drop,
            onAgain: _start,
            busy: busy,
          ),
        },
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

/// Reception agreed, and the older account is still open on another phone.
class _OpeningPage extends ConsumerWidget {
  const new(this.opensAt, {required this.check, required this.onAgain});

  final DateTime opensAt;
  final IdentityCheck check;
  final VoidCallback onAgain;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final now = ref.watch(nowProvider)();
    return AppPage(
      title: words.patientAppRecoverTitle,
      fallback: Routes.me,
      foot: [
        if (check != IdentityCheck.waiting)
          MainButton(words.patientAppRetry, onAgain),
      ],
      children: [
        switch (check) {
          IdentityCheck.waiting => OneThing(
            glyph: ShifaGlyphs.clock,
            title: words.patientAppRecoverOpens(when: words.at(opensAt, now)),
            lines: [
              words.patientAppRecoverOpensText,
              words.patientAppRecoverOpensStay,
            ],
          ),
          IdentityCheck.expired => ShifaNotice(
            tone: ShifaStatusTone.warning,
            glyph: ShifaGlyphs.clock,
            title: words.patientAppRecoverLateTitle,
            text: words.patientAppRecoverLateText,
          ),
          IdentityCheck.stopped => ShifaNotice(
            tone: ShifaStatusTone.danger,
            glyph: ShifaGlyphs.error,
            title: words.patientAppRecoverUsedTitle,
            text: words.patientAppRecoverUsedText,
          ),
        },
      ],
    );
  }
}
