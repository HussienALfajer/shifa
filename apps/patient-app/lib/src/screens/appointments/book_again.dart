import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/booking.dart';
import 'package:patient_app/src/app/doctors.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/appointments/appointment_lists.dart';
import 'package:patient_app/src/data/booking/booking_repository.dart';
import 'package:patient_app/src/data/doctors/doctors_repository.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The doctor of [item] where they can be booked; null when they are not
/// listed.
DoctorAt? doctorOf(Appointment item) =>
    switch ((item.place.clinicAddress, item.doctor.slug)) {
      (final address?, final slug?) => (
        address: address,
        slug: slug,
        branch: item.place.branchSlug,
      ),
      _ => null,
    };

/// To the doctor of [item] for the same person, or to the search.
void bookAgain(BuildContext context, WidgetRef ref, Appointment item) {
  ref.read(bookForProvider.notifier).person(item.personId);
  final at = doctorOf(item);
  unawaited(
    context.push(
      at == null
          ? Routes.search
          : Routes.doctor(at.address, at.slug, branch: at.branch),
    ),
  );
}

/// «أقرب الأوقات»: a press starts the booking of that time.
class NearestTimes extends ConsumerStatefulWidget {
  /// Of [detail]'s doctor.
  const new(this.detail, {super.key});

  /// The appointment that came to nothing.
  final AppointmentDetail detail;

  @override
  ConsumerState<NearestTimes> createState() => _NearestTimesState();
}

class _NearestTimesState extends ConsumerState<NearestTimes> with Pressing {
  Future<void> _begin(DoctorAt at, Nearest next) async {
    ref
        .read(bookForProvider.notifier)
        .person(widget.detail.appointment.personId);
    final begun = await press(() async {
      final page = await ref.read(doctorsRepositoryProvider).doctor(at);
      await ref.read(bookingProvider.notifier).begin(page, pick: _pickOf(next));
    });
    if (begun && mounted) unawaited(context.push(Routes.book));
  }

  static Pick _pickOf(Nearest next) => switch (next) {
    Nearest(kind: NearestKind.number, :final queue?) => Pick.number(
      queue,
      number: next.number,
      expectedAt: next.at,
    ),
    _ => Pick.time(next.at!),
  };

  static String _label(AppWords words, Nearest next, DateTime now) =>
      next.kind == NearestKind.number
      ? words.numberOn(next.at!, next.number!, now)
      : words.at(next.at!, now);

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final now = ref.watch(nowProvider)();
    final at = doctorOf(widget.detail.appointment);
    final free = [
      for (final next in widget.detail.nearest)
        if (next.at != null &&
            (next.kind == NearestKind.slot ||
                next.kind == NearestKind.number && next.number != null))
          next,
    ];
    if (at == null || free.isEmpty) return const SizedBox.shrink();
    return Stacked(
      children: [
        Say.strong(words.patientAppNearestTimes),
        ButtonRow(
          children: [
            for (final next in free)
              ShifaButton(
                label: _label(words, next, now),
                onPressed: busy ? null : () => unawaited(_begin(at, next)),
              ),
          ],
        ),
      ],
    );
  }
}
