import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/sign_in.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/account/phone_proof.dart';
import 'package:patient_app/src/screens/every.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/start/proof_views.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «أثبت رقم هاتفك»: the code to send from WhatsApp, and every way it fails.
class CodeStep extends ConsumerStatefulWidget {
  /// After the number.
  const new({super.key});

  @override
  ConsumerState<CodeStep> createState() => _CodeStepState();
}

class _CodeStepState extends ConsumerState<CodeStep> with Pressing {
  SignIn get _signIn => ref.read(signInProvider.notifier);

  Future<void> _openWhatsApp() => press(() async {
    if (await _signIn.openWhatsApp() || !mounted) return;
    ref
        .read(messageProvider.notifier)
        .say(
          Message(
            context.words.patientAppNoWhatsAppHere,
            tone: ShifaSnackbarTone.error,
          ),
        );
  });

  Future<void> _again() => press(_signIn.again, name: 'again');

  Future<void> _toCounter() => press(_signIn.toCounter, name: 'desk');

  Widget _desk({bool main = true}) => main
      ? MainButton(
          context.words.patientAppSignInAtReception,
          _toCounter,
          busy: pressed == 'desk',
        )
      : MainButton.light(
          context.words.patientAppSignInAtReception,
          _toCounter,
          busy: pressed == 'desk',
        );

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(signInProvider);
    final (foot, children) = _parts(state);
    return Every(
      // The late notice appears by itself.
      const Duration(seconds: 5),
      onTick: () => setState(() {}),
      child: AppPage(
        title: context.words.patientAppCodeTitle,
        onBack: _signIn.anotherPhone,
        foot: foot,
        children: children,
      ),
    );
  }

  (List<Widget>, List<Widget>) _parts(SignInState state) {
    final words = context.words;
    switch (state.trouble) {
      case SignInTrouble.tooMany:
        final until = state.troubleUntil;
        return (
          [_desk()],
          [
            ShifaNotice(
              tone: ShifaStatusTone.warning,
              glyph: ShifaGlyphs.clock,
              title: until == null
                  ? words.patientAppCodeStopLater
                  : words.patientAppCodeStopUntil(
                      time: ltr(clockText(clinicTime(until))),
                    ),
              text: words.patientAppCodeStopText,
            ),
          ],
        );
      case SignInTrouble.down:
        return (
          [
            _desk(),
            MainButton.second(
              words.patientAppRetry,
              _again,
              busy: pressed == 'again',
            ),
          ],
          [
            ShifaNotice(
              tone: ShifaStatusTone.warning,
              glyph: ShifaGlyphs.warning,
              title: words.patientAppCodeDownTitle,
              text: words.patientAppCodeDownText,
            ),
          ],
        );
      case null:
        return _proof(state);
    }
  }

  (List<Widget>, List<Widget>) _proof(SignInState state) {
    final words = context.words;
    final code = state.code!;
    final now = ref.read(nowProvider)();
    // The phone's clock says it too, when the server cannot.
    final proof =
        state.proof == ProofState.waiting && !code.expiresAt.isAfter(now)
        ? ProofState.expired
        : state.proof;
    switch (proof) {
      case ProofState.waiting || ProofState.verified:
        final late = state.lateAt(now);
        return (
          [
            MainButton(
              late
                  ? words.patientAppCodeOpenAgain
                  : words.patientAppCodeOpenWhatsApp,
              _openWhatsApp,
              busy: pressed == 'main',
            ),
            if (late)
              _desk(main: false)
            else
              MainButton.light(
                words.patientAppPhoneNoWhatsApp,
                _toCounter,
                busy: pressed == 'desk',
              ),
          ],
          [
            CodeUntil(code),
            if (late)
              ShifaNotice(
                tone: ShifaStatusTone.warning,
                glyph: ShifaGlyphs.clock,
                title: words.patientAppCodeLateTitle,
                text: words.patientAppCodeLateText,
              )
            else
              CodeHowTo(code),
          ],
        );
      case ProofState.wrongSender:
        return (
          [
            MainButton(
              words.patientAppCodeSendAgain,
              _openWhatsApp,
              busy: pressed == 'main',
            ),
            MainButton.second(
              words.patientAppCodeChangePhone,
              _signIn.anotherPhone,
            ),
          ],
          [
            ShifaNotice(
              tone: ShifaStatusTone.danger,
              glyph: ShifaGlyphs.error,
              title: words.patientAppCodeOtherTitle,
              text: words.patientAppCodeOtherText(
                phone: phoneText(state.phone!),
              ),
            ),
          ],
        );
      case ProofState.hiddenNumber:
        return (
          [_desk()],
          [
            ShifaNotice(
              tone: ShifaStatusTone.warning,
              glyph: ShifaGlyphs.eyeOff,
              title: words.patientAppCodeHiddenTitle,
              text: words.patientAppCodeHiddenText,
            ),
          ],
        );
      case ProofState.expired:
        return (
          [
            MainButton(
              words.patientAppCodeNew,
              _again,
              busy: pressed == 'again',
            ),
          ],
          [
            ShifaNotice(
              tone: ShifaStatusTone.warning,
              glyph: ShifaGlyphs.clock,
              title: words.patientAppCodeExpiredTitle,
              text: words.patientAppCodeExpiredText(count: 10),
            ),
          ],
        );
    }
  }
}
