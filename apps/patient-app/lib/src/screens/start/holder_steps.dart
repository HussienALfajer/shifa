import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/sign_in.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/account/account_repository.dart';
import 'package:patient_app/src/data/account/phone_proof.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/start/opening_page.dart';
import 'package:patient_app/src/screens/start/proof_views.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// A year as typed; null when nobody alive was born in it.
int? birthYearOf(String typed, DateTime now) {
  final year = int.tryParse(typed.trim());
  if (year == null || year < 1900 || year > clinicTime(now).year) return null;
  return year;
}

/// «خطوة حماية»: the birth year of the account's holder.
class BirthYearStep extends ConsumerStatefulWidget {
  /// The number has an account.
  const new({super.key});

  @override
  ConsumerState<BirthYearStep> createState() => _BirthYearStepState();
}

class _BirthYearStepState extends ConsumerState<BirthYearStep> with Pressing {
  final _year = TextEditingController();
  bool _noYear = false;

  @override
  void dispose() {
    _year.dispose();
    super.dispose();
  }

  Future<void> _go() async {
    final year = birthYearOf(_year.text, ref.read(nowProvider)());
    setState(() => _noYear = year == null);
    if (year == null) return;
    await press(() => ref.read(signInProvider.notifier).sayBirthYear(year));
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final state = ref.watch(signInProvider);
    final signIn = ref.read(signInProvider.notifier);
    return AppPage(
      title: words.patientAppBirthTitle,
      onBack: signIn.anotherPhone,
      foot: [
        MainButton(words.patientAppContinue, _go, busy: busy),
        MainButton.light(
          words.patientAppBirthNewNumber,
          busy ? null : signIn.askNewNumber,
        ),
      ],
      children: [
        Say(
          state.ofFamily
              ? words.patientAppBirthIntroFamily
              : words.patientAppBirthIntro,
        ),
        ShifaTextField(
          label: words.patientAppBirthYear,
          controller: _year,
          placeholder: words.patientAppBirthYearExample(year: ltr('1985')),
          leftToRight: true,
          keyboardType: TextInputType.number,
          textInputAction: TextInputAction.done,
          onSubmitted: (_) => _go(),
          error: _noYear
              ? words.patientAppYearNone
              : state.wrongYear
              ? words.patientAppBirthWrong(count: state.attemptsLeft ?? 0)
              : null,
        ),
      ],
    );
  }
}

/// «يلزم أن تمرّ بالاستقبال»: no birth year is left.
class ReceptionStep extends ConsumerStatefulWidget {
  /// Only reception opens the account.
  const new({super.key});

  @override
  ConsumerState<ReceptionStep> createState() => _ReceptionStepState();
}

class _ReceptionStepState extends ConsumerState<ReceptionStep> with Pressing {
  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final signIn = ref.read(signInProvider.notifier);
    final stopped =
        ref.watch(signInProvider.select((state) => state.identity)) ==
        IdentityCheck.stopped;
    return AppPage(
      title: words.patientAppReceptionTitle,
      centred: true,
      onBack: signIn.anotherPhone,
      foot: [
        if (!stopped)
          MainButton(
            words.patientAppShowReceptionCode,
            () => press(signIn.toIdentity),
            busy: busy,
          ),
        MainButton.light(
          words.patientAppBirthNewNumber,
          busy ? null : signIn.askNewNumber,
        ),
      ],
      children: [
        OneThing(
          glyph: ShifaGlyphs.buildings,
          tone: ShifaIconBoxTone.quiet,
          lines: [
            if (stopped)
              words.patientAppIdentityStopped
            else
              words.patientAppReceptionText,
          ],
        ),
      ],
    );
  }
}

/// «أرِ الاستقبال هويتك وهذا الرمز».
class IdentityStep extends ConsumerStatefulWidget {
  /// While reception compares the papers.
  const new({super.key});

  @override
  ConsumerState<IdentityStep> createState() => _IdentityStepState();
}

class _IdentityStepState extends ConsumerState<IdentityStep> with Pressing {
  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final signIn = ref.read(signInProvider.notifier);
    final state = ref.watch(signInProvider);
    return IdentityCodePage(
      state.counter!,
      check: state.identity ?? IdentityCheck.waiting,
      onBack: signIn.backToHolder,
      onAgain: () => press(signIn.toIdentity),
      busy: busy,
      scan: words.patientAppIdentityText,
    );
  }
}

/// «يُفتح الحساب هنا غدًا»: reception alone confirmed a number that has an
/// account.
class OpeningStep extends ConsumerStatefulWidget {
  /// While a day passes.
  const new({super.key});

  @override
  ConsumerState<OpeningStep> createState() => _OpeningStepState();
}

class _OpeningStepState extends ConsumerState<OpeningStep> with Pressing {
  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final signIn = ref.read(signInProvider.notifier);
    final state = ref.watch(signInProvider);
    return OpeningPage(
      state.opensAt,
      check: state.identity ?? IdentityCheck.waiting,
      said: (
        title: words.patientAppBirthTitle,
        opens: (at) => words.patientAppOpensTitle(when: at),
        opensText: words.patientAppOpensText,
        lateTitle: words.patientAppOpensLateTitle,
        lateText: words.patientAppOpensLateText,
        usedTitle: words.patientAppOpensUsedTitle,
        usedText: words.patientAppOpensUsedText,
      ),
      onBack: signIn.anotherPhone,
      onAgain: signIn.anotherPhone,
      onWhatsApp: signIn.anotherPhone,
      onPaper: busy ? null : () => press(signIn.toIdentity),
    );
  }
}

/// A code with an identity paper, for signing in and for an older account.
class IdentityCodePage extends StatelessWidget {
  /// Shows [code].
  const new(
    this.code, {
    required this.check,
    required this.onAgain,
    required this.scan,
    this.onBack,
    this.busy = false,
    super.key,
  });

  /// What reception scans.
  final CounterCode code;

  /// How its word stands.
  final IdentityCheck check;

  /// Asks for a new code.
  final VoidCallback onAgain;

  /// What reception does with it.
  final String scan;

  /// In place of the screen before.
  final VoidCallback? onBack;

  /// Whether a new code is on its way.
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return AppPage(
      title: words.patientAppIdentityTitle,
      onBack: onBack,
      foot: [
        if (check == IdentityCheck.expired)
          MainButton(words.patientAppCodeNew, onAgain, busy: busy),
      ],
      children: [
        switch (check) {
          IdentityCheck.waiting => CounterCodeView(
            code,
            label: words.patientAppIdentityQr,
            lines: [
              Say.strong(
                words.patientAppClaimTyped(code: ltr(code.spaced)),
                centred: true,
              ),
              Say(scan, centred: true),
              Say.small(
                words.patientAppIdentityMinutes(count: 10),
                centred: true,
              ),
            ],
          ),
          IdentityCheck.expired => ShifaNotice(
            tone: ShifaStatusTone.warning,
            glyph: ShifaGlyphs.clock,
            title: words.patientAppCodeExpiredTitle,
            text: words.patientAppCodeExpiredText(count: 10),
          ),
          IdentityCheck.stopped => ShifaNotice(
            tone: ShifaStatusTone.danger,
            glyph: ShifaGlyphs.error,
            title: words.patientAppIdentityStoppedTitle,
            text: words.patientAppIdentityStopped,
          ),
        },
      ],
    );
  }
}

/// «رقم جديد لك؟».
class NewNumberStep extends ConsumerStatefulWidget {
  /// Before the empty account.
  const new({super.key});

  @override
  ConsumerState<NewNumberStep> createState() => _NewNumberStepState();
}

class _NewNumberStepState extends ConsumerState<NewNumberStep> with Pressing {
  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final signIn = ref.read(signInProvider.notifier);
    return AppPage(
      title: words.patientAppNewNumberTitle,
      onBack: signIn.backToHolder,
      foot: [
        MainButton(
          words.patientAppNewNumberStart,
          () => press(signIn.beginAnew),
          busy: busy,
        ),
        MainButton.light(
          words.patientAppBack,
          busy ? null : signIn.backToHolder,
        ),
      ],
      children: [
        Say(words.patientAppNewNumberIntro),
        ShifaFacts(
          facts: [
            ShifaFact(ShifaGlyphs.person, words.patientAppNewNumberNothing),
            ShifaFact(
              ShifaGlyphs.lock,
              words.patientAppNewNumberCloses,
              words.patientAppNewNumberClosesText,
            ),
          ],
        ),
      ],
    );
  }
}
