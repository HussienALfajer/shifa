import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/sign_in.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/account/phone_proof.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/start/proof_page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// Says that the phone has no WhatsApp to open. Where no reception helps, how
/// the whole message of [byHand] is sent instead.
Future<void> openWhatsApp(
  WidgetRef ref,
  BuildContext context,
  Future<bool> Function() open, {
  PhoneCode? byHand,
}) async {
  final words = context.words;
  if (await open()) return;
  ref
      .read(messageProvider.notifier)
      .say(
        Message(
          byHand == null
              ? words.patientAppNoWhatsAppHere
              : words.patientAppNoWhatsAppAlone(
                  phone: phoneAbroad(byHand.platformPhone),
                  message: '«${byHand.phrase} ${ltr(byHand.code)}»',
                ),
          tone: ShifaSnackbarTone.error,
        ),
      );
}

/// [ProofPage] of a sign-in.
class CodeStep extends ConsumerStatefulWidget {
  /// After the number.
  const new({super.key});

  @override
  ConsumerState<CodeStep> createState() => _CodeStepState();
}

class _CodeStepState extends ConsumerState<CodeStep> with Pressing {
  @override
  Widget build(BuildContext context) {
    final state = ref.watch(signInProvider);
    final signIn = ref.read(signInProvider.notifier);
    return ProofPage(
      now: ref.read(nowProvider),
      code: state.code,
      proof: state.proof,
      sentAt: state.sentAt,
      phone: state.phone,
      trouble: state.trouble,
      troubleUntil: state.troubleUntil,
      pressed: pressed,
      onWhatsApp: () =>
          press(() => openWhatsApp(ref, context, signIn.openWhatsApp)),
      onAgain: () => press(signIn.again, name: 'again'),
      onDesk: () => press(signIn.toCounter, name: 'desk'),
      onOtherPhone: signIn.anotherPhone,
      onBack: signIn.anotherPhone,
    );
  }
}
