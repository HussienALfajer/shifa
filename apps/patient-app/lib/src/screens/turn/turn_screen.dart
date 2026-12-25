import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/app/appointments.dart';
import 'package:patient_app/src/app/cached.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/app/this_phone.dart';
import 'package:patient_app/src/app/turn.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/appointments/turn.dart';
import 'package:patient_app/src/screens/appointments/appointment_words.dart';
import 'package:patient_app/src/screens/appointments/visit_parts.dart';
import 'package:patient_app/src/screens/doctor/doctor_parts.dart';
import 'package:patient_app/src/screens/loaded_view.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/sheets.dart';
import 'package:patient_app/src/screens/turn/live.dart';
import 'package:patient_app/src/screens/turn/turn_ends.dart';
import 'package:patient_app/src/screens/turn/turn_sheets.dart';
import 'package:patient_app/src/screens/turn/turn_words.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The live turn of an appointment on its day (board `A11bLive`): the same
/// figures as on the clinic's screen.
class TurnScreen extends ConsumerStatefulWidget {
  /// Of the appointment [id].
  const new(this.id, {super.key});

  /// Which.
  final String id;

  @override
  ConsumerState<TurnScreen> createState() => _TurnScreenState();
}

class _TurnScreenState extends ConsumerState<TurnScreen> with Pressing {
  Future<void> _refresh() async {
    await (
      ref.read(turnProvider(widget.id).notifier).refresh(),
      ref.read(appointmentProvider(widget.id).notifier).refresh(),
    ).wait;
  }

  void _moved() {
    final turn = ref.read(turnProvider(widget.id)).value;
    if (turn?.over ?? false) return;
    unawaited(ref.read(turnProvider(widget.id).notifier).again());
  }

  @override
  Widget build(BuildContext context) {
    final loaded = ref.watch(turnProvider(widget.id));
    final detail = ref.watch(appointmentProvider(widget.id));
    final item = detail.value?.appointment;
    final turn = loaded.value;
    if (loaded.error case RefusedError(:final code, :final status)
        when code == 'not_today' || status == 404) {
      return NotToday(item);
    }
    if (item == null || turn == null) {
      final failed = loaded.failed || detail.failed;
      return AppPage(
        title: item == null ? context.words.patientAppTurnTitle : _title(item),
        children: [
          if (failed)
            FailedNotice(
              error: (loaded.error ?? detail.error)!,
              onRetry: _refresh,
            )
          else
            const Shapes(count: 2),
        ],
      );
    }
    return Live(
      turns: {widget.id},
      onMoved: _moved,
      child: switch (turn.state) {
        TurnState.called => TurnCalled(item, turn, title: _title(item)),
        TurnState.coming ||
        TurnState.waiting ||
        TurnState.stopped => _moving(item, turn, loaded),
        _ => TurnEnded(item, turn, title: _title(item)),
      },
    );
  }

  String _title(Appointment item) =>
      context.words.patientAppTurnOf(name: item.givenName);

  Widget _moving(Appointment item, Turn turn, Loaded<Turn> loaded) {
    final words = context.words;
    final who = whoOf(ref.watch(familyProvider).value, item);
    final phone = item.place.phone;
    final offline = !ref.watch(onlineProvider);
    final old = loaded.stale || offline;
    final change = ref.watch(
      waitingChangesProvider.select((all) => all.value?[item.id]),
    );
    final leaving = change != null && change.refused == null;
    final number = turn.yours ?? item.number?.number;
    return AppPage(
      // What a change came to stands at the top: the page starts there.
      key: ValueKey((change?.change, change?.refused)),
      title: _title(item),
      band: words.patientAppTurnStaleBand,
      foot: [
        if (old && phone != null)
          MainButton.second(
            words.patientAppCallClinic,
            () => unawaited(dial(ref, phone)),
            glyph: ShifaGlyphs.phone,
          ),
      ],
      children: [
        if (change != null) ChangeNotice(change),
        ShifaTurnView(
          number: number,
          time: words.clock(item.startsAt),
          now: turn.now,
          ahead: turn.ahead,
          // Of a time it is known already: it stands above.
          expected: switch (turn.expectedAt) {
            final at? when number != null || at != item.startsAt => words.clock(
              at,
            ),
            _ => null,
          },
          status: old
              ? words.turnAsOf(turn.readAt)
              : words.turnBadge(turn, who),
          note: old
              ? words.patientAppTurnReadAt(time: words.clock(turn.readAt))
              : words.patientAppTurnFresh,
          labels: words.turnLabels(who, item.givenName, number),
        ),
        Stacked(
          gap: 0,
          children: [
            Say.quiet(
              [item.doctor.name, ?words.roomOf(item, turn)].join(' · '),
              centred: true,
            ),
            Say.quiet(words.placeOfVisit(item), centred: true),
          ],
        ),
        ..._notes(item, turn, who),
        if (!old && turn.canSetAlerts) ...[
          if (ref.watch(thisPhoneProvider).silent)
            ShifaNotice(
              tone: ShifaStatusTone.warning,
              glyph: ShifaGlyphs.bell,
              title: words.patientAppTurnSilentTitle,
              text: words.patientAppTurnSilentText,
            ),
          TurnAlerts(item, turn),
        ],
        if (!old && turn.canCheckIn)
          MainButton.second(
            words.patientAppArrived,
            () => unawaited(context.push(Routes.checkIn(item.id))),
            glyph: ShifaGlyphs.check,
          ),
        if (!leaving) _acts(item, turn, callable: !old),
      ],
    );
  }

  List<Widget> _notes(Appointment item, Turn turn, String who) {
    final words = context.words;
    final arrived = turn.state == TurnState.waiting;
    final ahead = turn.ahead;
    final delay = turn.delay;
    if (turn.state == TurnState.stopped) {
      return [
        ShifaNotice(
          tone: ShifaStatusTone.warning,
          glyph: ShifaGlyphs.clock,
          title: words.patientAppStoppedTitle,
          text: words.patientAppStoppedText,
        ),
      ];
    }
    return [
      if (turn.arrival == Arrival.undone && !arrived)
        ShifaNotice(
          tone: ShifaStatusTone.warning,
          glyph: ShifaGlyphs.person,
          title: words.patientAppUndoneTitle,
          text: turn.yours == null
              ? words.patientAppUndoneTextTime
              : words.patientAppUndoneText(number: ltr('${turn.yours}')),
        ),
      if (delay != null || turn.delayReason != null)
        ShifaNotice(
          tone: ShifaStatusTone.warning,
          glyph: ShifaGlyphs.clock,
          title: delay == null || delay == Duration.zero
              ? words.patientAppTurnLateSome(doctor: item.doctor.name)
              : words.patientAppTurnLate(
                  doctor: item.doctor.name,
                  minutes: words.patientAppMinutes(count: delay.inMinutes),
                ),
          text: [
            if (turn.delayReason case final reason?)
              words.patientAppTurnLateReason(reason: reason.name),
            words.patientAppTurnLateText,
          ].where((line) => line.isNotEmpty).join(' '),
        ),
      if (!arrived && ahead == null && turn.yours == null)
        Say(words.patientAppTurnAheadLater, centred: true),
      if (arrived)
        Say(words.patientAppArrivedText, centred: true)
      else if (turn.isNear && ahead != null)
        ShifaNotice(
          tone: ShifaStatusTone.info,
          glyph: ShifaGlyphs.clock,
          title: words.patientAppTurnNearTitle(who: who),
          text: ahead == 0
              ? words.patientAppTurnNearNone(who: who)
              : words.patientAppTurnNearText(who: who, count: ahead),
        )
      else if (turn.now == null &&
          ref.read(nowProvider)().isBefore(turn.shiftStartsAt))
        Say(
          words.patientAppTurnBegins(
            doctor: item.doctor.name,
            time: words.clock(turn.shiftStartsAt),
          ),
          centred: true,
        ),
    ];
  }

  /// [callable]: the clinic's phone is not at the foot already.
  Widget _acts(Appointment item, Turn turn, {required bool callable}) {
    final words = context.words;
    return ButtonRow(
      children: [
        if (item.place.pin case final pin?) DirectionsButton(pin),
        if (item.place.phone case final phone? when callable) CallButton(phone),
        if (turn.canCancel)
          ShifaButton(
            label: item.number == null
                ? words.patientAppCancel
                : words.patientAppCancelNumber,
            variant: ShifaButtonVariant.ghost,
            loading: pressed == 'cancel',
            onPressed: () => unawaited(_cancel(item)),
          ),
      ],
    );
  }

  Future<void> _cancel(Appointment item) async {
    final words = context.words;
    final who = whoOf(ref.read(familyProvider).value, item);
    final number = item.number?.number;
    final sure = await confirmSheet(
      context,
      title: number == null
          ? words.patientAppCancelAsk(who: who, name: item.givenName)
          : words.patientAppCancelNumberAsk(who: who, name: item.givenName),
      body: [
        Say(
          number == null
              ? words.patientAppCancelAskText(
                  when: words.whenOf(item, ref.read(nowProvider)()),
                  doctor: item.doctor.name,
                )
              : words.patientAppCancelNumberText(
                  number: ltr('$number'),
                  doctor: item.doctor.name,
                ),
        ),
      ],
      confirm: number == null
          ? words.patientAppCancel
          : words.patientAppCancelNumber,
      cancel: words.patientAppKeepIt,
    );
    if (!sure || !mounted) return;
    await press(
      () => ref.read(appointmentChangesProvider).make(Change.cancel, item),
      name: 'cancel',
    );
  }
}
