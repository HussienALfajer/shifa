import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/proving.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/screens/every.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/start/code_step.dart';
import 'package:patient_app/src/screens/start/proof_page.dart';
import 'package:patient_app/src/screens/start/proof_views.dart';
import 'package:patient_app/src/screens/start/sign_in_screen.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «رقم هاتفي»: another number for the account, once it is proven.
class PhoneScreen extends ConsumerStatefulWidget {
  /// The number now, and the new one.
  const new({super.key});

  @override
  ConsumerState<PhoneScreen> createState() => _PhoneScreenState();
}

class _PhoneScreenState extends ConsumerState<PhoneScreen> with Pressing {
  static final NotifierProvider<ProvingNotifier, Proving> _proof =
      provingProvider(ProofFor.newPhone);

  final _phone = TextEditingController();
  PhoneCountry _country = PhoneCountry.syria;
  bool _wrong = false;
  bool _same = false;

  ProvingNotifier get _proving => ref.read(_proof.notifier);

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  Future<void> _start() async {
    final phone = mobileNumber(_phone.text, _country);
    final own = ref.read(ownPhoneProvider).value;
    setState(() {
      _wrong = phone == null;
      _same = phone != null && phone == own;
    });
    if (phone == null || _same) return;
    await press(
      () => _proving.start(phone),
      onError: (error) {
        if (!isRefused(error, 'validation_failed')) return false;
        // A real number that is refused is the one in use.
        setState(() => _same = true);
        return true;
      },
    );
  }

  void _moved(String? phone) {
    ref
        .read(messageProvider.notifier)
        .say(
          Message(
            context.words.patientAppPhoneMoved(phone: phoneText(phone ?? '')),
            tone: ShifaSnackbarTone.success,
          ),
        );
    goBack(context, fallback: Routes.account);
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(_proof);
    ref.listen(_proof, (was, now) {
      if (now.moved && !(was?.moved ?? false)) _moved(now.phone);
    });
    if (state.used) return _used(state);
    if (!state.begun) {
      final one = ref.watch(accountProvider).value?.inOneClinic ?? false;
      return one ? _first() : _ask();
    }
    return Every(
      SignInScreen.period,
      onTick: _proving.check,
      child: ProofPage(
        now: ref.read(nowProvider),
        code: state.code,
        proof: state.proof,
        sentAt: state.sentAt,
        phone: state.phone,
        trouble: state.trouble,
        troubleUntil: state.troubleUntil,
        pressed: pressed,
        onWhatsApp: () => press(
          () => openWhatsApp(
            ref,
            context,
            _proving.openWhatsApp,
            byHand: state.code,
          ),
        ),
        onAgain: () => press(_proving.again, name: 'again'),
        onOtherPhone: _proving.drop,
        onBack: _proving.drop,
      ),
    );
  }

  /// Only a clinic has confirmed the number of now: it is proven before
  /// another takes its place (ADR-0069).
  Widget _first() {
    final words = context.words;
    return AppPage(
      title: words.patientAppSettingsPhone,
      fallback: Routes.account,
      foot: [
        MainButton(
          words.patientAppProveGo,
          () => unawaited(context.push(Routes.phoneProof)),
        ),
      ],
      children: [
        ShifaNotice(
          tone: ShifaStatusTone.info,
          glyph: ShifaGlyphs.phone,
          title: words.patientAppProveFirstTitle,
          text: words.patientAppProveFirstText,
        ),
      ],
    );
  }

  Widget _ask() {
    final words = context.words;
    final own = ref.watch(ownPhoneProvider).value;
    final masked = ref.watch(accountProvider).value?.phoneMasked;
    final now = switch (own ?? masked) {
      final phone? => phoneText(phone),
      null => null,
    };
    return AppPage(
      title: words.patientAppSettingsPhone,
      fallback: Routes.account,
      foot: [
        MainButton(
          words.patientAppPhoneGetCode,
          _start,
          busy: pressed == 'main',
        ),
      ],
      children: [
        if (now != null) Say(words.patientAppPhoneNow(phone: now)),
        PhoneFields(
          controller: _phone,
          country: _country,
          onCountry: (country) => setState(() => _country = country),
          label: words.patientAppPhoneNew,
          wrong: _wrong,
          error: _same ? words.patientAppPhoneSame : null,
          onSubmitted: _start,
        ),
        ShifaNotice(
          tone: ShifaStatusTone.info,
          glyph: ShifaGlyphs.buildings,
          title: words.patientAppPhoneClinicsTitle,
          text: words.patientAppPhoneClinicsText,
        ),
      ],
    );
  }

  /// Another account has the number: said only once it is proven.
  Widget _used(Proving state) {
    final words = context.words;
    return AppPage(
      title: words.patientAppSettingsPhone,
      onBack: _proving.drop,
      foot: [
        MainButton(
          words.patientAppPhoneUsedTake,
          () => press(_proving.take, name: 'take'),
          busy: pressed == 'take',
        ),
        MainButton.light(
          words.patientAppPhoneUsedKeep,
          busy ? null : () => goBack(context, fallback: Routes.account),
        ),
      ],
      children: [
        ShifaNotice(
          tone: ShifaStatusTone.warning,
          glyph: ShifaGlyphs.warning,
          title: words.patientAppPhoneUsedTitle(phone: phoneText(state.phone!)),
          text: words.patientAppPhoneUsedText,
        ),
        ShifaFacts(
          facts: [
            ShifaFact(ShifaGlyphs.person, words.patientAppPhoneUsedSee),
            ShifaFact(
              ShifaGlyphs.lock,
              words.patientAppPhoneUsedClosed,
              words.patientAppNewNumberClosesText,
            ),
          ],
        ),
      ],
    );
  }
}
