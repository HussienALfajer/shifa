import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/account/phone_proof.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The number to prove: its country and its digits, and what is wrong with
/// them.
class PhoneFields extends StatefulWidget {
  /// Typed into [controller].
  const new({
    required this.controller,
    required this.country,
    required this.onCountry,
    this.label,
    this.wrong = false,
    this.error,
    this.onSubmitted,
    super.key,
  });

  /// The digits.
  final TextEditingController controller;

  /// The country.
  final PhoneCountry country;

  /// Another country was chosen.
  final ValueChanged<PhoneCountry> onCountry;

  /// «رقم الهاتف» without one.
  final String? label;

  /// Whether the number is none.
  final bool wrong;

  /// What else is wrong with it.
  final String? error;

  /// Done typing.
  final VoidCallback? onSubmitted;

  @override
  State<PhoneFields> createState() => _PhoneFieldsState();
}

class _PhoneFieldsState extends State<PhoneFields> {
  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final syria = widget.country == PhoneCountry.syria;
    return Stacked(
      gap: context.shifa.spacing.space5,
      children: [
        ShifaSelect(
          label: words.patientAppPhoneCountry,
          items: [
            for (final country in PhoneCountry.values)
              '${switch (country) {
                PhoneCountry.syria => words.patientAppCountrySyria,
                PhoneCountry.turkiye => words.patientAppCountryTurkiye,
              }} ${ltr('+${country.code}')}',
          ],
          selected: widget.country.index,
          onSelected: (i) => widget.onCountry(PhoneCountry.values[i]),
        ),
        ShifaTextField(
          label: widget.label ?? words.patientAppPhoneLabel,
          controller: widget.controller,
          glyph: ShifaGlyphs.phone,
          leftToRight: true,
          keyboardType: TextInputType.phone,
          textInputAction: TextInputAction.done,
          autofillHints: const [AutofillHints.telephoneNumber],
          onSubmitted: (_) => widget.onSubmitted?.call(),
          error: !widget.wrong
              ? widget.error
              : syria
              ? words.patientAppPhoneBadSyria(count: '10', start: ltr('09'))
              : words.patientAppPhoneBadTurkiye(count: '10', start: ltr('5')),
        ),
      ],
    );
  }
}

/// «رمزك، صالح حتى 09:52» and the code itself.
class CodeUntil extends StatelessWidget {
  /// [code] until its end.
  const new(this.code, {super.key});

  /// The code to send.
  final PhoneCode code;

  @override
  Widget build(BuildContext context) => Stacked(
    gap: context.shifa.spacing.space4,
    children: [
      Say.quiet(
        context.words.patientAppCodeUntil(
          time: ltr(clockText(clinicTime(code.expiresAt))),
        ),
        centred: true,
      ),
      Center(
        child: ShifaCodeCells(
          code: code.code,
          label: context.words.patientAppCodeLabel,
        ),
      ),
    ],
  );
}

/// What the patient does with the code: send it from WhatsApp, or by hand.
class CodeHowTo extends StatelessWidget {
  /// For [code].
  const new(this.code, {super.key});

  /// The code to send.
  final PhoneCode code;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    return Stacked(
      gap: context.shifa.spacing.space5,
      children: [
        Say(words.patientAppCodeHow),
        ShifaCard(
          child: Stacked(
            children: [
              Say.quiet(
                words.patientAppCodeByHand(
                  phone: phoneAbroad(code.platformPhone),
                ),
              ),
              Say.strong('«${code.phrase} ${ltr(code.code)}»'),
            ],
          ),
        ),
        Say.small(words.patientAppCodeWaiting),
      ],
    );
  }
}

/// A code reception scans, or types.
class CounterCodeView extends StatelessWidget {
  /// Shows [code] and [lines] below it.
  const new(this.code, {required this.label, required this.lines, super.key});

  /// The code.
  final CounterCode code;

  /// What the picture is, for a screen reader.
  final String label;

  /// What it is for.
  final List<Widget> lines;

  @override
  Widget build(BuildContext context) => Stacked(
    gap: context.shifa.spacing.space4,
    children: [
      Center(
        child: ShifaQrCode(value: code.qr, label: label),
      ),
      ...lines,
    ],
  );
}
