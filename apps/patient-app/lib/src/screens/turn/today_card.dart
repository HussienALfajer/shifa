import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/appointments/appointment_lists.dart';
import 'package:patient_app/src/data/appointments/turn.dart';
import 'package:patient_app/src/screens/appointments/appointment_words.dart';
import 'package:patient_app/src/screens/appointments/visit_card.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/turn/turn_words.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// Today's turn on «الرئيسية»: its figures, or the call.
class TodayCard extends ConsumerWidget {
  /// Of [today]; [old] when the phone only remembers it.
  const new(this.today, {required this.old, super.key});

  /// The appointment and its turn.
  final TurnToday today;

  /// Without a connection.
  final bool old;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final (:appointment, :turn) = today;
    final item = appointment;
    final change = ref.watch(
      waitingChangesProvider.select((all) => all.value?[item.id]),
    );
    if (turn == null || change != null || turn.over) return VisitCard(item);
    void open() => unawaited(context.push(Routes.turn(item.id)));
    if (turn.state == TurnState.called && !old) {
      return _CalledCard(item, turn, onOpen: open);
    }
    final who = whoOf(ref.watch(familyProvider).value, item);
    final number = turn.yours ?? item.number?.number;
    final leaveAt = turn.leaveAt;
    final travel = turn.travel;
    return ShifaTurnCard(
      number: number,
      time: words.clock(item.startsAt),
      now: turn.now,
      ahead: turn.ahead,
      expected: turn.expectedAt == null ? null : words.clock(turn.expectedAt!),
      status: old ? words.turnAsOf(turn.readAt) : words.turnBadge(turn, who),
      about: [
        if (who == 'self') item.givenName,
        item.doctor.name,
        ?words.roomOf(item, turn),
      ].join(' · '),
      note: !old && leaveAt != null && travel != null
          ? words.patientAppTurnLeaveBy(
              time: words.clock(leaveAt),
              minutes: words.travelTime(travel),
            )
          : null,
      labels: words.turnLabels(who, item.givenName, number),
      onPressed: open,
    );
  }
}

class _CalledCard extends StatelessWidget {
  const new(this.item, this.turn, {required this.onOpen});

  final Appointment item;
  final Turn turn;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final number = turn.yours ?? item.number?.number;
    return Stacked(
      children: [
        ShifaCalledCard(
          title: words.patientAppTurnGo(room: turn.room),
          detail: [
            item.givenName,
            if (number != null)
              words.patientAppTurnNumber(number: ltr('$number')),
            if (words.roomOf(item, turn) != null) item.doctor.name,
          ].join(' · '),
        ),
        MainButton(words.patientAppOpenTurn, onOpen),
      ],
    );
  }
}
