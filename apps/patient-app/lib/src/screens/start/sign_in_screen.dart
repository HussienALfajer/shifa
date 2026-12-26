import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/sign_in.dart';
import 'package:patient_app/src/app/start.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/screens/every.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/start/code_step.dart';
import 'package:patient_app/src/screens/start/holder_steps.dart';
import 'package:patient_app/src/screens/start/proof_views.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// Signing in, one step at a time; the address stays the same, so that a
/// phone's back never opens a step that is over.
class SignInScreen extends ConsumerWidget {
  /// Wherever the patient stands.
  const new({super.key});

  /// How often the server is asked while a message or reception is awaited.
  static const period = Duration(seconds: 3);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final step = ref.watch(signInProvider.select((state) => state.step));
    ref.listen(signInProvider.select((state) => state.step), (_, now) {
      if (now == SignInStep.done) context.go(ref.read(afterSignInProvider));
    });
    final waits = switch (step) {
      SignInStep.code ||
      SignInStep.counter ||
      SignInStep.identity ||
      SignInStep.opening => true,
      _ => false,
    };
    final screen = switch (step) {
      SignInStep.phone => const PhoneStep(),
      SignInStep.code => const CodeStep(),
      SignInStep.counter => const CounterStep(),
      SignInStep.confirmed => const _ConfirmedStep(),
      SignInStep.birthYear => const BirthYearStep(),
      SignInStep.reception => const ReceptionStep(),
      SignInStep.newNumber => const NewNumberStep(),
      SignInStep.identity => const IdentityStep(),
      SignInStep.opening => const OpeningStep(),
      SignInStep.done => const SizedBox.expand(),
    };
    if (!waits) return screen;
    return Every(
      period,
      onTick: ref.read(signInProvider.notifier).check,
      child: screen,
    );
  }
}

/// «رقم هاتفك».
class PhoneStep extends ConsumerStatefulWidget {
  /// Before any code.
  const new({super.key});

  @override
  ConsumerState<PhoneStep> createState() => _PhoneStepState();
}

class _PhoneStepState extends ConsumerState<PhoneStep> with Pressing {
  final _phone = TextEditingController();
  PhoneCountry _country = PhoneCountry.syria;
  bool _wrong = false;

  @override
  void initState() {
    super.initState();
    final before = ref.read(signInProvider).phone;
    if (before == null) return;
    _country = PhoneCountry.values.firstWhere(
      (country) => before.startsWith('+${country.code}'),
      orElse: () => PhoneCountry.syria,
    );
    _phone.text = '0${before.substring(_country.code.length + 1)}';
  }

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  Future<void> _go(Future<void> Function(String phone) act, String name) async {
    final phone = mobileNumber(_phone.text, _country);
    setState(() => _wrong = phone == null);
    if (phone == null) return;
    await press(
      name: name,
      () => act(phone),
      onError: (error) {
        if (isRefused(error, 'privacy_changed')) {
          // Read again before it is agreed to again.
          ref.read(privacyProvider.notifier).refresh().ignore();
          ref
              .read(messageProvider.notifier)
              .say(Message(context.words.patientAppPrivacyChangedMeanwhile));
          context.go(Routes.startPrivacy);
          return true;
        }
        if (!isRefused(error, 'validation_failed')) return false;
        setState(() => _wrong = true);
        return true;
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final signIn = ref.read(signInProvider.notifier);
    final online = ref.watch(onlineProvider);
    // The booking and the search lead here too: the text comes first.
    if (signIn.agreed == null) return const _AgreeFirst();
    void start() => _go(signIn.start, 'main');
    return AppPage(
      title: words.patientAppPhoneTitle,
      fallback: Routes.startPrivacy,
      band: words.patientAppSignInOffline,
      foot: [
        MainButton(
          online ? words.patientAppPhoneGetCode : words.patientAppRetry,
          start,
          busy: pressed == 'main',
        ),
        if (online)
          MainButton.light(
            words.patientAppPhoneNoWhatsApp,
            busy
                ? null
                : () => _go((phone) => signIn.toCounter(phone: phone), 'desk'),
            busy: pressed == 'desk',
          ),
      ],
      children: [
        if (online) Say(words.patientAppPhoneIntro),
        PhoneFields(
          controller: _phone,
          country: _country,
          onCountry: (country) => setState(() => _country = country),
          wrong: _wrong,
          onSubmitted: start,
        ),
      ],
    );
  }
}

class _AgreeFirst extends StatefulWidget {
  const new();

  @override
  State<_AgreeFirst> createState() => _AgreeFirstState();
}

class _AgreeFirstState extends State<_AgreeFirst> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) context.go(Routes.startPrivacy);
    });
  }

  @override
  Widget build(BuildContext context) => const SizedBox.expand();
}

/// «أرِ هذا الرمز للاستقبال».
class CounterStep extends ConsumerWidget {
  /// While reception is awaited.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final code = ref.watch(signInProvider.select((state) => state.counter))!;
    return AppPage(
      title: words.patientAppClaimTitle,
      onBack: ref.read(signInProvider.notifier).anotherPhone,
      children: [
        CounterCodeView(
          code,
          label: words.patientAppClaimQr,
          lines: [
            Say(words.patientAppClaimScan, centred: true),
            Say.strong(
              words.patientAppClaimTyped(code: ltr(code.spaced)),
              centred: true,
            ),
            Say.small(words.patientAppClaimMinutes(count: 10), centred: true),
            Say.quiet(words.patientAppClaimElsewhere, centred: true),
          ],
        ),
      ],
    );
  }
}

class _ConfirmedStep extends ConsumerWidget {
  const new();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final signIn = ref.read(signInProvider.notifier);
    final phone = ref.watch(signInProvider.select((state) => state.phone));
    return AppPage(
      centred: true,
      onBack: signIn.goOn,
      foot: [MainButton(words.patientAppContinue, signIn.goOn)],
      children: [
        OneThing(
          glyph: ShifaGlyphs.check,
          title: words.patientAppClaimedTitle,
          lines: [words.patientAppClaimedText(phone: phoneText(phone ?? ''))],
        ),
      ],
    );
  }
}
