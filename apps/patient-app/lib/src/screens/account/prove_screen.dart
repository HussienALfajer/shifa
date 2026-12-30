import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/account.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/proving.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/session_proof.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/screens/every.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/start/code_step.dart';
import 'package:patient_app/src/screens/start/proof_page.dart';
import 'package:patient_app/src/screens/start/sign_in_screen.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «أثبت رقمي»: the account's own number, which only a clinic has confirmed,
/// proven from the phone itself. It goes back to where it was opened from.
class ProveScreen extends ConsumerStatefulWidget {
  /// Before the code, and the code.
  const new({super.key});

  @override
  ConsumerState<ProveScreen> createState() => _ProveScreenState();
}

class _ProveScreenState extends ConsumerState<ProveScreen> with Pressing {
  static final NotifierProvider<ProvingNotifier, Proving> _proof =
      provingProvider(ProofFor.session);

  ProvingNotifier get _proving => ref.read(_proof.notifier);

  @override
  void initState() {
    super.initState();
    unawaited(Future.microtask(() => mounted ? _proving.resume() : null));
  }

  /// The code stays on the phone: the page goes on with it when it is opened
  /// again, and the home page asks about a message that was sent.
  void _leave() {
    ref.invalidate(unfinishedProofProvider);
    goBack(context, fallback: Routes.account);
  }

  void _proven() {
    ref
        .read(messageProvider.notifier)
        .say(
          Message(
            context.words.patientAppProveDone,
            tone: ShifaSnackbarTone.success,
          ),
        );
    goBack(context, fallback: Routes.account);
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(_proof);
    // Whole when it was typed here, else as the server masks it.
    final phone =
        ref.watch(ownPhoneProvider).value ??
        ref.watch(accountProvider).value?.phoneMasked;
    ref.listen(_proof, (was, now) {
      if (now.proven && !(was?.proven ?? false)) _proven();
    });
    if (!state.begun) return _ask(phone);
    return Every(
      SignInScreen.period,
      onTick: _proving.check,
      child: ProofPage(
        now: ref.read(nowProvider),
        code: state.code,
        proof: state.proof,
        sentAt: state.sentAt,
        phone: phone,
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
        stuck: context.words.patientAppProveStuck,
        onLeave: _leave,
        onBack: _leave,
      ),
    );
  }

  Widget _ask(String? phone) {
    final words = context.words;
    return AppPage(
      title: words.patientAppCodeTitle,
      fallback: Routes.account,
      foot: [
        MainButton(
          words.patientAppPhoneGetCode,
          () => press(() => _proving.start(null)),
          busy: pressed == 'main',
        ),
      ],
      children: [
        Stacked(
          gap: context.shifa.spacing.space2,
          children: [
            Say(words.patientAppProveIntro),
            if (phone != null) Say.strong(phoneText(phone)),
          ],
        ),
        Stacked(
          gap: context.shifa.spacing.space3,
          children: [
            Say.strong(words.patientAppProveAfter),
            ShifaFacts(
              facts: [
                ShifaFact(ShifaGlyphs.buildings, words.patientAppProveAll),
                ShifaFact(ShifaGlyphs.check, words.patientAppProveAnswer),
                ShifaFact(
                  ShifaGlyphs.lock,
                  words.patientAppProveOthers,
                  words.patientAppProveOthersText,
                ),
              ],
            ),
          ],
        ),
        Say.small(words.patientAppProveNoWhatsApp),
      ],
    );
  }
}
