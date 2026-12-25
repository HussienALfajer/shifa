import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:patient_app/src/app/booking.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/book/book_parts.dart';
import 'package:patient_app/src/screens/doctor/doctor_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The end of a booking: booked, a number taken, or asked for.
class BookedView extends ConsumerWidget {
  /// The last screen of the booking.
  const new({super.key});

  Future<void> _go(BuildContext context, WidgetRef ref, String to) async {
    unawaited(ref.read(bookingProvider.notifier).leave());
    context.go(to);
  }

  Future<void> _toCalendar(
    AppWords words,
    WidgetRef ref,
    Appointment booked,
  ) async {
    final messages = ref.read(messageProvider.notifier);
    final added = await ref.read(phoneProvider).addToCalendar((
      title: words.patientAppCalendarEvent(doctor: booked.doctor.name),
      place: words.clinicAt(booked.place.clinic, booked.place.branch),
      start: booked.startsAt,
      end: booked.startsAt.add(Duration(minutes: booked.minutes)),
    ));
    if (!added) messages.say(Message(words.patientAppNoCalendarHere));
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final state = ref.watch(bookingProvider);
    final booked = state.booked!;
    final now = ref.read(nowProvider)();
    final whom = Whom(ref, state);
    final number = booked.number;
    final waiting = booked.state == AppointmentState.waiting;
    final at = words.patientAppBookedAt(
      doctor: booked.doctor.name,
      place: words.clinicAt(booked.place.clinic, booked.place.branch),
    );
    final title = waiting
        ? words.patientAppBookPendingTitle
        : number == null
        ? words.patientAppBookedTitle(who: whom.key, name: whom.name)
        : words.patientAppBookedNumber(
            who: whom.key,
            name: whom.name,
            number: ltr('${number.number}'),
          );
    final when = number == null
        ? appointmentWhen(words, booked.startsAt, now)
        : words.around(number.expectedAt, now);
    final arrive = state.review?.arriveBefore;
    void go(String to) => unawaited(_go(context, ref, to));
    return AppPage(
      centred: true,
      onBack: () => go(Routes.appointments),
      foot: waiting
          ? [
              MainButton(
                words.patientAppToAppointments,
                () => go(Routes.appointments),
              ),
            ]
          : number == null
          ? [
              MainButton(
                words.patientAppContinue,
                () => go(Routes.appointments),
              ),
              MainButton.light(
                words.patientAppAddToCalendar,
                () => _toCalendar(words, ref, booked),
                glyph: ShifaGlyphs.calendarAdd,
              ),
            ]
          : [
              if (booked.can(AppointmentAct.follow))
                MainButton(
                  words.patientAppFollowTurn,
                  () => go(Routes.turn(booked.id)),
                )
              else
                MainButton(
                  words.patientAppContinue,
                  () => go(Routes.appointments),
                ),
              MainButton.light(
                words.patientAppShareIt,
                () => ref.read(phoneProvider).share('$title\n$when\n$at'),
                glyph: ShifaGlyphs.share,
              ),
            ],
      children: [
        Stacked(
          gap: context.shifa.spacing.space4,
          children: [
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: waiting
                  ? const ShifaIconBox.large(
                      ShifaGlyphs.hourglass,
                      tone: ShifaIconBoxTone.warning,
                    )
                  : const ShifaBookedMark(),
            ),
            Say.title(title),
            Say.heading(when),
            if (waiting)
              Say.quiet(switch (booked.decideBy) {
                null => at,
                final by => words.patientAppBookPendingText(
                  who: whom.key,
                  name: whom.name,
                  when: words.until(by, now),
                ),
              })
            else ...[
              Say.quiet(at),
              if (number != null)
                Say.quiet(words.patientAppBookedNumberText)
              else if (arrive != null)
                Say.quiet(
                  '${words.patientAppReviewArrive(count: arrive.inMinutes)}.',
                ),
              if (booked.bring case final bring?)
                Say.quiet(words.patientAppBring(what: bring)),
            ],
          ],
        ),
      ],
    );
  }
}
