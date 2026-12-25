import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/health.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/health/person_health.dart';
import 'package:patient_app/src/screens/file/file_people.dart';
import 'package:patient_app/src/screens/file/file_words.dart';
import 'package:patient_app/src/screens/file/health_words.dart';
import 'package:patient_app/src/screens/file/medical_page.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «من فتح ملفي في العيادة»: roles, clinics and days of the last twelve
/// months (criterion 26).
class OpeningsScreen extends StatelessWidget {
  /// Of the person [personId].
  const new({required this.personId, super.key});

  /// Whose file.
  final String personId;

  @override
  Widget build(BuildContext context) => MedicalPage(
    title: context.words.patientFileOpeningsTitle,
    builder: (_) => _Openings(personId: personId),
  );
}

class _Openings extends ConsumerStatefulWidget {
  const new({required this.personId});

  final String personId;

  @override
  ConsumerState<_Openings> createState() => _OpeningsState();
}

class _OpeningsState extends ConsumerState<_Openings> with Pressing {
  String get _id => widget.personId;

  @override
  Widget build(BuildContext context) {
    final title = context.words.patientFileOpeningsTitle;
    return LoadedPage<Family>(
      title: title,
      fallback: Routes.file,
      loaded: ref.watch(familyProvider),
      onRetry: ref.read(familyProvider.notifier).refresh,
      builder: (context, family) {
        final person = family.person(_id);
        return AppPage(
          title: title,
          fallback: Routes.file,
          lazy: true,
          children: [
            PeopleBar(
              family: family,
              selected: person,
              onPerson: (other) =>
                  context.pushReplacement(Routes.openings(other.id)),
            ),
            if (person == null)
              Say(context.words.patientAppNotFoundText)
            else if (!person.hasOpenFile)
              ClosedFile(person: person)
            else
              ..._content(),
          ],
        );
      },
    );
  }

  List<Widget> _content() {
    final words = context.words;
    final openings = ref.watch(openingsProvider(_id));
    final shown = openings.value;
    if (shown == null) {
      return [
        if (openings.isLoading)
          const Shapes(count: 2)
        else
          FailedNotice(
            error: AppError.from(openings.error ?? const ServerError()),
            onRetry: () async => ref.invalidate(openingsProvider(_id)),
          ),
      ];
    }
    final (:items, :next, :missing) = shown;
    return [
      if (missing.isNotEmpty)
        ShifaNotice(
          tone: ShifaStatusTone.warning,
          title: words.patientFileOpeningsMissing(clinics: missing.join('، ')),
        ),
      if (items.isEmpty)
        ShifaEmptyState(
          glyph: ShifaGlyphs.eye,
          title: words.patientFileOpeningsEmptyTitle,
          text: words.patientFileOpeningsEmptyText,
        )
      else ...[
        ..._months(items),
        if (next != null)
          MainButton.second(
            words.patientFileOpeningsOlder,
            () => unawaited(
              press(ref.read(openingsProvider(_id).notifier).older),
            ),
            busy: busy,
          ),
        Say.small(words.patientFileOpeningsNote),
      ],
    ];
  }

  List<Widget> _months(List<FileOpening> items) {
    final words = context.words;
    final months = <(int, int), List<FileOpening>>{};
    for (final item in items) {
      (months[(item.day.year, item.day.month)] ??= []).add(item);
    }
    return [
      for (final MapEntry(key: (year, month), value: ofMonth) in months.entries)
        Stacked(
          children: [
            Say.heading(
              words.patientFileOpeningsMonth(month: 'm$month', year: '$year'),
            ),
            ShifaRowList(
              rows: [
                for (final item in ofMonth)
                  ShifaRow(
                    title: words.openingRole(item.role),
                    subtitle: item.clinicName,
                    detail: [
                      words.weekdayDate(item.day),
                      if (item.role == OpeningRole.support)
                        words.patientFileSupportNote,
                    ].join(' · '),
                    leading: ShifaIconBox(switch (item.role) {
                      OpeningRole.doctor => ShifaGlyphs.stethoscope,
                      OpeningRole.support => ShifaGlyphs.settings,
                      _ => ShifaGlyphs.person,
                    }),
                  ),
              ],
            ),
          ],
        ),
    ];
  }
}
