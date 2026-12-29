import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/opened_paper.dart';
import 'package:patient_app/src/app/phone_screen.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/clinic_time.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/papers/paper.dart';
import 'package:patient_app/src/screens/file/file_words.dart';
import 'package:patient_app/src/screens/file/medical_page.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// A prescription as the pharmacist reads it across the counter: large, the
/// medicine first, on a screen that stays lit (criteria 25, 61).
class PharmacyScreen extends StatelessWidget {
  /// Of the prescription [id].
  const new({required this.id, super.key});

  /// Its id.
  final String id;

  @override
  Widget build(BuildContext context) => MedicalPage(
    title: context.words.patientFileTitle,
    fallback: Routes.paper(id),
    builder: (_) => _Pharmacy(id: id),
  );
}

class _Pharmacy extends ConsumerStatefulWidget {
  const new({required this.id});

  final String id;

  @override
  ConsumerState<_Pharmacy> createState() => _PharmacyState();
}

class _PharmacyState extends ConsumerState<_Pharmacy> {
  late final PhoneScreen _screen = ref.read(phoneScreenProvider);

  @override
  void initState() {
    super.initState();
    _screen.stayLit(on: true).ignore();
  }

  @override
  void dispose() {
    _screen.stayLit(on: false).ignore();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final view = ref.watch(openedPaperProvider(widget.id));
    final opened = view.paper;
    final fallback = Routes.paper(widget.id);
    // Void or taken back while it was open: nothing is left to hand over.
    if (opened == null || opened.paper.cancelled || view.trouble != null) {
      return AppPage(
        title: words.patientFileTitle,
        fallback: fallback,
        children: [
          if (view.loading)
            const Shapes(count: 1)
          else
            ShifaEmptyState(
              glyph: ShifaGlyphs.eyeOff,
              title: words.patientFileGoneTitle,
              text: words.patientFileGoneText,
            ),
        ],
      );
    }
    final paper = opened.paper;
    final person = ref.watch(familyProvider).value?.person(paper.personId);
    return AppPage(
      title: words.paperTitle(paper, of: null),
      fallback: fallback,
      children: [
        // Whose it is, whole: the bar cuts a long name.
        if (person != null)
          Say.heading(words.patientFilePharmacyTitle(name: person.name.full)),
        Say.strong(
          [
            if (opened.number case final number?)
              words.patientFilePharmacyNumber(number: ltr(number)),
            ltr(dateText(paper.day)),
          ].join(' · '),
        ),
        for (final line in opened.lines) _Medicine(line),
        Say.quiet(
          [
            ?paper.doctorName,
            paper.clinicName,
            if (opened.clinicPhone case final phone?) phoneText(phone),
          ].join(' · '),
        ),
        Say.small(words.patientFileStayLitNote),
      ],
    );
  }
}

class _Medicine extends StatelessWidget {
  const new(this.line);

  final MedicineLine line;

  @override
  Widget build(BuildContext context) {
    final shifa = context.shifa;
    final words = context.words;
    final quantity = line.quantity;
    return Container(
      padding: EdgeInsetsDirectional.only(top: shifa.spacing.space4),
      decoration: BoxDecoration(
        border: Border(
          top: BorderSide(
            color: shifa.colors.borderStrong,
            width: shifa.shapes.borderDefault,
          ),
        ),
      ),
      child: Stacked(
        gap: shifa.spacing.space1,
        children: [
          // Large already: at twice the size a name would break inside a word,
          // which a pharmacist may misread.
          MediaQuery.withClampedTextScaling(
            maxScaleFactor: 1.3,
            child: Text(
              [line.name, ?line.strength].join('\n'),
              // A medicine's name reads left to right; it stands where the
              // Arabic line begins.
              textDirection: _latin(line.name)
                  ? TextDirection.ltr
                  : TextDirection.rtl,
              textAlign: TextAlign.right,
              style: shifa.typography.titleMd.copyWith(
                color: shifa.colors.textDefault,
              ),
            ),
          ),
          Say([?line.form, line.directions].join(' · ')),
          if (quantity != null)
            Say.quiet(words.patientFilePharmacyQuantity(quantity: '$quantity')),
        ],
      ),
    );
  }

  static bool _latin(String name) => name.startsWith(RegExp('[A-Za-z0-9]'));
}
