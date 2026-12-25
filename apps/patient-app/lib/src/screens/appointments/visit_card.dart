import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/screens/appointments/appointment_words.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// An appointment in a list: opens it, or today's turn of a number.
class VisitCard extends ConsumerWidget {
  /// The card of [item].
  const new(this.item, {super.key});

  /// Which.
  final Appointment item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final now = ref.watch(nowProvider)();
    final change = ref.watch(
      waitingChangesProvider.select((all) => all.value?[item.id]),
    );
    final turn = item.number != null && item.can(AppointmentAct.follow);
    return ShifaAppointmentCard(
      when: words.whenOf(item, now),
      person: item.fullName,
      doctor: words.doctorOf(item),
      place: words.placeOfVisit(item),
      status: words.badgeOf(item, change),
      note: change?.refused != null
          ? words.refusalOf(change!).$1
          : item.papers > 0
          ? words.patientAppVisitPapers(count: item.papers)
          : null,
      onPressed: () => unawaited(
        context.push(turn ? Routes.turn(item.id) : Routes.appointment(item.id)),
      ),
    );
  }
}
