import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/app/connection_state.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/appointments/turn.dart';
import 'package:patient_app/src/screens/appointments/appointment_words.dart';
import 'package:patient_app/src/screens/appointments/book_again.dart';
import 'package:patient_app/src/screens/doctor/doctor_parts.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/turn/turn_words.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// «تفضّل إلى العيادة 2»: the whole screen, on the brand's green.
class TurnCalled extends ConsumerWidget {
  /// The call of [item].
  const new(this.item, this.turn, {required this.title, super.key});

  /// Which appointment.
  final Appointment item;

  /// How it stands.
  final Turn turn;

  /// The bar's title.
  final String title;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final calls = turn.calls;
    final phone = item.place.phone;
    final change = ref.watch(
      waitingChangesProvider.select((all) => all.value?[item.id]),
    );
    // A number given up while it was being called: where to go still comes
    // first, with what became of the cancellation under it.
    final refused = change?.refused == null ? null : change;
    final called = calls.isEmpty
        ? null
        : words.patientAppTurnCalledAt(times: words.times(calls));
    return Column(
      children: [
        ShifaAppBar(
          title: title,
          backLabel: words.patientAppBack,
          onBack: () => goBack(context),
        ),
        if (!ref.watch(onlineProvider))
          ShifaOfflineBand(text: words.patientAppTurnStaleBand),
        Expanded(
          child: ShifaCallView(
            number: turn.yours ?? item.number?.number,
            again: calls.length > 1 ? words.patientAppTurnAgain : null,
            title: words.patientAppTurnGo(room: turn.room),
            who: [
              item.givenName,
              if (words.roomOf(item, turn) != null) item.doctor.name,
            ].join(' · '),
            detail: [
              if (refused != null) words.refusalOf(refused).$1,
              ?called,
            ].join(' · '),
          ),
        ),
        if (phone != null || refused != null)
          PageFoot(
            children: [
              if (refused != null)
                MainButton(
                  words.patientAppUnderstood,
                  () => unawaited(
                    ref.read(appointmentChangesProvider).acknowledge(refused),
                  ),
                ),
              if (phone != null) _call(words.patientAppCallClinic, ref),
            ],
          ),
      ],
    );
  }

  Widget _call(String label, WidgetRef ref) => MainButton.second(
    label,
    () => unawaited(dial(ref, item.place.phone!)),
    glyph: ShifaGlyphs.phone,
  );
}

/// A turn that does not move any more: inside, passed, or over.
class TurnEnded extends ConsumerWidget {
  /// How [turn] of [item] ended.
  const new(this.item, this.turn, {required this.title, super.key});

  /// Which appointment.
  final Appointment item;

  /// How it stands.
  final Turn turn;

  /// The bar's title.
  final String title;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final who = whoOf(ref.watch(familyProvider).value, item);
    final name = item.givenName;
    final doctor = item.doctor.name;
    final phone = item.place.phone;
    final call = phone == null
        ? null
        : MainButton.light(
            words.patientAppCallClinic,
            () => unawaited(dial(ref, phone)),
            glyph: ShifaGlyphs.phone,
          );
    final home = MainButton.light(
      words.patientAppGoHome,
      () => context.go(Routes.home),
    );
    if (turn.state == TurnState.passed) return _passed(context, ref, who);
    final (glyph, tone, said, line, foot) = switch (turn.state) {
      TurnState.inside => (
        ShifaGlyphs.stethoscope,
        ShifaIconBoxTone.brand,
        words.patientAppInsideTitle(who: who, name: name),
        words.patientAppInsideText,
        const <Widget>[],
      ),
      TurnState.done => (
        ShifaGlyphs.check,
        ShifaIconBoxTone.brand,
        words.patientAppVisitOver(who: who, name: name),
        item.papers > 0
            ? words.patientAppVisitOverPapers
            : words.patientAppVisitOverText,
        [
          MainButton(words.patientAppOpenMyFile, () => context.go(Routes.file)),
          home,
        ],
      ),
      TurnState.stopped || TurnState.dayOff => (
        ShifaGlyphs.warning,
        ShifaIconBoxTone.warning,
        turn.state == TurnState.stopped
            ? words.patientAppStoppedTitle(doctor: doctor)
            : words.patientAppDayOffTitle(doctor: doctor),
        turn.state == TurnState.stopped
            ? words.patientAppStoppedText
            : words.patientAppDayOffText,
        [
          MainButton(
            words.patientAppBookOtherDay,
            () => bookAgain(context, ref, item),
          ),
          ?call,
        ],
      ),
      _ => (
        ShifaGlyphs.check,
        ShifaIconBoxTone.quiet,
        item.number == null
            ? words.patientAppTurnOffTitle
            : words.patientAppNumberCancelled(who: who),
        words.patientAppNumberCancelledText(
          who: who,
          name: name,
          doctor: doctor,
        ),
        [
          MainButton(
            words.patientAppBookOther,
            () => bookAgain(context, ref, item),
          ),
          home,
        ],
      ),
    };
    return AppPage(
      title: title,
      centred: true,
      foot: foot,
      children: [
        OneThing(glyph: glyph, tone: tone, title: said, lines: [line]),
      ],
    );
  }

  Widget _passed(BuildContext context, WidgetRef ref, String who) {
    final words = context.words;
    final shifa = context.shifa;
    final number = turn.yours ?? item.number?.number;
    final phone = item.place.phone;
    return AppPage(
      title: title,
      foot: [
        if (phone != null)
          MainButton(
            words.patientAppCallClinic,
            () => unawaited(dial(ref, phone)),
            glyph: ShifaGlyphs.phone,
          ),
      ],
      children: [
        ShifaCard(
          child: MergeSemantics(
            child: Column(
              spacing: shifa.spacing.space2,
              children: [
                if (number != null) ...[
                  Say.quiet(words.patientAppTurnMine(who: who), centred: true),
                  Text(
                    '$number',
                    style: shifa.typography.titleDisplay.copyWith(
                      color: shifa.colors.textDefault,
                      fontFeatures: shifa.typography.paragraphData.fontFeatures,
                    ),
                  ),
                ],
                words.turnBadge(turn, who),
                if (turn.now case final now?)
                  Say(
                    words.patientAppPassedNow(number: ltr('$now')),
                    centred: true,
                  ),
              ],
            ),
          ),
        ),
        Say(
          turn.calls.isEmpty
              ? words.patientAppPassedTextNoTime
              : words.patientAppPassedText(times: words.times(turn.calls)),
        ),
      ],
    );
  }
}

/// Opened before the day, or after it.
class NotToday extends ConsumerWidget {
  /// Of [item], when it is known.
  const new(this.item, {super.key});

  /// Which appointment.
  final Appointment? item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final item = this.item;
    final now = ref.watch(nowProvider)();
    final coming = item != null && item.startsAt.isAfter(now);
    return AppPage(
      title: words.patientAppTurnTitle,
      centred: true,
      foot: [
        MainButton(
          item == null
              ? words.patientAppOpenAppointments
              : words.patientAppOpenAppointment,
          () => context.go(
            item == null ? Routes.appointments : Routes.appointment(item.id),
          ),
        ),
      ],
      children: [
        OneThing(
          glyph: ShifaGlyphs.calendar,
          tone: ShifaIconBoxTone.quiet,
          title: words.patientAppNotTodayTitle,
          lines: [
            if (coming)
              words.patientAppNotTodayText(when: words.day(item.startsAt))
            else
              words.patientAppNotTodayPlain,
          ],
        ),
      ],
    );
  }
}
