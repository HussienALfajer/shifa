import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/doctors.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/doctors/pages.dart';
import 'package:patient_app/src/screens/doctor/doctor_parts.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/sheets.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// A clinic's page: what its link and its code open.
class ClinicScreen extends ConsumerWidget {
  /// Of the clinic at [address].
  const new(this.address, {super.key});

  /// On the site.
  final String address;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final loaded = ref.watch(clinicPageProvider(address));
    final clinic = loaded.value;
    final phone = clinic?.phone;
    final byPhone =
        clinic != null && (clinic.stopped || clinic.doctors.isEmpty);
    return AppPage(
      title: words.patientAppClinicTitle,
      fallback: Routes.search,
      foot: [
        if (byPhone && phone != null)
          MainButton(
            words.patientAppCallClinic,
            () => dial(ref, phone),
            glyph: ShifaGlyphs.phone,
          ),
      ],
      children: [
        if (clinic != null)
          ..._page(context, ref, clinic)
        else if (loaded.error case final error? when !loaded.isLoading)
          _failed(context, ref, AppError.from(error))
        else
          const Shapes(),
      ],
    );
  }

  Widget _failed(BuildContext context, WidgetRef ref, AppError error) {
    final words = context.words;
    if (error case RefusedError(status: 404)) {
      return ShifaEmptyState(
        glyph: ShifaGlyphs.buildings,
        title: words.patientAppClinicGoneTitle,
        text: words.patientAppClinicGoneText,
      );
    }
    return FailedNotice(
      error: error,
      onRetry: () async =>
          ref.refresh(clinicPageProvider(address).future).ignore(),
    );
  }

  List<Widget> _page(BuildContext context, WidgetRef ref, ClinicPage clinic) {
    final words = context.words;
    final cities = {for (final branch in clinic.branches) ?branch.city};
    return [
      Stacked(
        gap: context.shifa.spacing.space1,
        children: [
          Say.title(clinic.name),
          if (cities.isNotEmpty) Say.quiet(cities.join('، ')),
        ],
      ),
      if (clinic.stopped)
        ShifaNotice(
          tone: ShifaStatusTone.info,
          glyph: ShifaGlyphs.phone,
          title: words.patientAppClinicStoppedTitle,
          text: words.patientAppClinicStoppedText,
        )
      else if (clinic.doctors.isEmpty)
        Say.quiet(words.patientAppClinicNoDoctors)
      else
        Stacked(
          children: [
            Say.heading(words.patientAppClinicDoctors),
            for (final doctor in clinic.doctors) DoctorCard(doctor),
          ],
        ),
      if (clinic.branches.isNotEmpty)
        Stacked(
          children: [
            Say.heading(words.patientAppClinicBranches),
            ShifaRowList(
              rows: [
                for (final branch in clinic.branches)
                  ShifaRow(
                    title: branch.name,
                    subtitle: branch.address,
                    detail: switch (branch.openUntil) {
                      null => words.patientAppClinicClosedNow,
                      final until => words.patientAppClinicOpenUntil(
                        time: words.clock(until),
                      ),
                    },
                    leading: const ShifaIconBox(ShifaGlyphs.mapPin),
                    onPressed: () => _branch(context, branch),
                  ),
              ],
            ),
          ],
        ),
    ];
  }

  static Future<void> _branch(BuildContext context, Branch branch) {
    final words = context.words;
    return showShifaBottomSheet<void>(
      context,
      title: branch.name,
      closeLabel: words.patientAppClose,
      builder: (context) => SheetBody(
        children: [
          ShifaFacts(
            facts: [
              if (branch.address case final street?)
                ShifaFact(ShifaGlyphs.mapPin, street, switch (branch.landmark) {
                  null => null,
                  final near => words.patientAppLandmark(place: near),
                }),
              if (branch.phone case final phone?)
                ShifaFact(ShifaGlyphs.phone, phoneText(phone)),
            ],
          ),
          ButtonRow(
            children: [
              if (branch.pin case final pin?) DirectionsButton(pin),
              if (branch.phone case final phone?) CallButton(phone),
            ],
          ),
        ],
      ),
    );
  }
}
