import 'package:flutter/widgets.dart';
import 'package:patient_app/src/app/sign_in.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/account/phone_proof.dart';
import 'package:patient_app/src/screens/every.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/start/proof_views.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «أثبت رقم هاتفك»: the code to send from WhatsApp, and every way it fails.
/// The same for signing in, for a new number, before a deletion and for a
/// number only a clinic has confirmed.
class ProofPage extends StatefulWidget {
  /// The proof of [code].
  const new({
    required this.now,
    required this.onWhatsApp,
    required this.onAgain,
    required this.onBack,
    this.code,
    this.proof = ProofState.waiting,
    this.sentAt,
    this.phone,
    this.trouble,
    this.troubleUntil,
    this.onDesk,
    this.onOtherPhone,
    this.stuck,
    this.onLeave,
    this.pressed,
    super.key,
  });

  /// The time.
  final DateTime Function() now;

  /// What to send; null in [trouble].
  final PhoneCode? code;

  /// How it stands.
  final ProofState proof;

  /// When WhatsApp was opened to send it.
  final DateTime? sentAt;

  /// From which number; null when the screen does not know it.
  final String? phone;

  /// Why there is no code.
  final SignInTrouble? trouble;

  /// When to try again.
  final DateTime? troubleUntil;

  /// Opens WhatsApp; `main` in [pressed].
  final VoidCallback onWhatsApp;

  /// Another code; `again` in [pressed].
  final VoidCallback onAgain;

  /// Proves it at reception; `desk` in [pressed]. Null where that cannot be.
  final VoidCallback? onDesk;

  /// Types another number; null when it must be this one.
  final VoidCallback? onOtherPhone;

  /// Said under what went wrong: what stays as it is.
  final String? stuck;

  /// A button that leaves, where no other one helps.
  final VoidCallback? onLeave;

  /// Leaves.
  final VoidCallback onBack;

  /// What is under way.
  final String? pressed;

  @override
  State<ProofPage> createState() => _ProofPageState();
}

class _ProofPageState extends State<ProofPage> {
  @override
  Widget build(BuildContext context) {
    final (foot, children) = widget.trouble == null ? _proof() : _trouble();
    return Every(
      // The late notice appears by itself.
      const Duration(seconds: 5),
      onTick: () => setState(() {}),
      child: AppPage(
        title: context.words.patientAppCodeTitle,
        onBack: widget.onBack,
        foot: foot,
        children: children,
      ),
    );
  }

  /// The way without WhatsApp, where there is one.
  List<Widget> _desk({bool main = true, String? label}) {
    final onDesk = widget.onDesk;
    if (onDesk == null) return const [];
    final words = label ?? context.words.patientAppSignInAtReception;
    final busy = widget.pressed == 'desk';
    return [
      if (main)
        MainButton(words, onDesk, busy: busy)
      else
        MainButton.light(words, onDesk, busy: busy),
    ];
  }

  List<Widget> get _stuck => [if (widget.stuck case final words?) Say(words)];

  List<Widget> get _leave => [
    if (widget.onLeave case final leave?)
      MainButton(context.words.patientAppBack, leave),
  ];

  Widget _again(String label, {bool main = true}) {
    final busy = widget.pressed == 'again';
    return main
        ? MainButton(label, widget.onAgain, busy: busy)
        : MainButton.second(label, widget.onAgain, busy: busy);
  }

  (List<Widget>, List<Widget>) _trouble() {
    final words = context.words;
    if (widget.trouble == SignInTrouble.down) {
      return (
        [
          ..._desk(),
          _again(words.patientAppRetry, main: widget.onDesk == null),
        ],
        [
          ShifaNotice(
            tone: ShifaStatusTone.warning,
            glyph: ShifaGlyphs.warning,
            title: words.patientAppCodeDownTitle,
            text: widget.onDesk == null
                ? words.patientAppCodeDownAlone
                : words.patientAppCodeDownText,
          ),
          ..._stuck,
        ],
      );
    }
    final until = widget.troubleUntil;
    return (
      [..._desk(), ..._leave],
      [
        ShifaNotice(
          tone: ShifaStatusTone.warning,
          glyph: ShifaGlyphs.clock,
          title: until == null
              ? words.patientAppCodeStopLater
              : words.patientAppCodeStopUntil(
                  time: ltr(clockText(clinicTime(until))),
                ),
          text: widget.onDesk == null
              ? words.patientAppCodeStopAlone
              : words.patientAppCodeStopText,
        ),
        ..._stuck,
      ],
    );
  }

  (List<Widget>, List<Widget>) _proof() {
    final words = context.words;
    final code = widget.code!;
    final now = widget.now();
    // The phone's clock says it too, when the server cannot.
    final proof =
        widget.proof == ProofState.waiting && !code.expiresAt.isAfter(now)
        ? ProofState.expired
        : widget.proof;
    switch (proof) {
      case ProofState.waiting || ProofState.verified:
        final sentAt = widget.sentAt;
        final late =
            sentAt != null && now.difference(sentAt) >= SignIn.lateAfter;
        return (
          [
            MainButton(
              late
                  ? words.patientAppCodeOpenAgain
                  : words.patientAppCodeOpenWhatsApp,
              widget.onWhatsApp,
              busy: widget.pressed == 'main',
            ),
            ..._desk(
              main: false,
              label: late ? null : words.patientAppPhoneNoWhatsApp,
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
        final phone = widget.phone;
        return (
          [
            MainButton(
              words.patientAppCodeSendAgain,
              widget.onWhatsApp,
              busy: widget.pressed == 'main',
            ),
            if (widget.onOtherPhone case final other?)
              MainButton.second(words.patientAppCodeChangePhone, other),
          ],
          [
            ShifaNotice(
              tone: ShifaStatusTone.danger,
              glyph: ShifaGlyphs.error,
              title: words.patientAppCodeOtherTitle,
              text: phone == null
                  ? null
                  : widget.onOtherPhone == null
                  ? words.patientAppCodeOtherOwnText(phone: phoneText(phone))
                  : words.patientAppCodeOtherText(phone: phoneText(phone)),
            ),
            ..._stuck,
          ],
        );
      case ProofState.hiddenNumber:
        return (
          [
            ..._desk(),
            ..._leave,
            if (widget.onDesk == null)
              _again(words.patientAppCodeNew, main: widget.onLeave == null),
          ],
          [
            ShifaNotice(
              tone: ShifaStatusTone.warning,
              glyph: ShifaGlyphs.eyeOff,
              title: words.patientAppCodeHiddenTitle,
              text: widget.onDesk == null
                  ? words.patientAppCodeHiddenAlone
                  : words.patientAppCodeHiddenText,
            ),
            ..._stuck,
          ],
        );
      case ProofState.expired:
        return (
          [_again(words.patientAppCodeNew)],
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

/// «أرِ هذا الرمز للاستقبال», for a proof without WhatsApp.
class CounterPage extends StatelessWidget {
  /// Shows [code] while reception is awaited.
  const new(this.code, {required this.onBack, super.key});

  /// The code.
  final CounterCode code;

  /// Leaves.
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return AppPage(
      title: words.patientAppClaimTitle,
      onBack: onBack,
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
