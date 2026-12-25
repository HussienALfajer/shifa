import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/appointment_changes.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/messages.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/appointments/appointment_words.dart';
import 'package:patient_app/src/screens/doctor/doctor_parts.dart';
import 'package:patient_app/src/screens/doctor/doctor_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/pressing.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// Offers [item] to the phone's calendar.
Future<void> addToCalendar(
  AppWords words,
  WidgetRef ref,
  Appointment item,
) async {
  final messages = ref.read(messageProvider.notifier);
  final added = await ref.read(phoneProvider).addToCalendar((
    title: words.patientAppCalendarEvent(doctor: item.doctor.name),
    place: words.clinicAt(item.place.clinic, item.place.branch),
    start: item.startsAt,
    end: item.startsAt.add(Duration(minutes: item.minutes)),
  ));
  if (!added) messages.say(Message(words.patientAppNoCalendarHere));
}

/// «أكّد الحضور»: says that the patient comes. Without a connection it waits
/// and says so; a refusal shows on the appointment.
class ConfirmButton extends ConsumerStatefulWidget {
  /// For [item]; [small] beside others.
  const new(this.item, {this.label, this.small = false, super.key});

  /// Which appointment.
  final Appointment item;

  /// Other words, «يناسبني».
  final String? label;

  /// As wide as its words.
  final bool small;

  @override
  ConsumerState<ConfirmButton> createState() => _ConfirmButtonState();
}

class _ConfirmButtonState extends ConsumerState<ConfirmButton> with Pressing {
  Future<void> _confirm() async {
    final words = context.words;
    final item = widget.item;
    final who = whoOf(ref.read(familyProvider).value, item);
    // Its card may be gone once it is confirmed.
    final messages = ref.read(messageProvider.notifier);
    await press(() async {
      final changed = await ref
          .read(appointmentChangesProvider)
          .make(Change.confirm, item);
      messages.say(switch (changed) {
        ChangeDone() => Message(
          words.patientAppConfirmedSay(who: who, name: item.givenName),
        ),
        ChangeWaits() => Message(words.patientAppConfirmQueuedTitle),
        ChangeRefused() => Message(
          words.patientAppConfirmRefusedTitle,
          tone: ShifaSnackbarTone.error,
        ),
      });
    });
  }

  @override
  Widget build(BuildContext context) => ShifaButton(
    label: widget.label ?? context.words.patientAppConfirmAttend,
    variant: ShifaButtonVariant.primary,
    icon: const ShifaGlyph(ShifaGlyphs.check),
    expand: !widget.small,
    loading: busy,
    onPressed: () => unawaited(_confirm()),
  );
}

/// Where the visit is, and the ways to it.
class VisitPlaceCard extends ConsumerWidget {
  /// Of [item].
  const new(this.item, {super.key});

  /// Which appointment.
  final Appointment item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final place = item.place;
    final street = [
      ?place.street,
      if (place.landmark case final near?)
        words.patientAppLandmark(place: near),
    ].join('. ');
    return ShifaCard(
      child: Stacked(
        gap: context.shifa.spacing.space4,
        children: [
          ShifaFacts(
            facts: [
              ShifaFact(
                ShifaGlyphs.mapPin,
                words.placeOfVisit(item),
                street.isEmpty ? null : street,
              ),
              if (place.phone case final phone?)
                ShifaFact(ShifaGlyphs.phone, phoneText(phone)),
            ],
          ),
          ButtonRow(
            children: [
              if (place.pin case final pin?) DirectionsButton(pin),
              if (place.phone case final phone?) CallButton(phone),
              if (item.state == AppointmentState.booked)
                ShifaButton(
                  label: words.patientAppToCalendar,
                  icon: const ShifaGlyph(ShifaGlyphs.calendarAdd),
                  onPressed: () => unawaited(addToCalendar(words, ref, item)),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

/// A change that is still on the phone, or that the clinic did not take:
/// what it means and what can be done.
class ChangeNotice extends ConsumerStatefulWidget {
  /// Of [change], asked for before [until].
  const new(this.change, {this.until, super.key});

  /// Which.
  final WaitingChange change;

  /// «06:15 غدًا»: until when the clinic takes it.
  final String? until;

  @override
  ConsumerState<ChangeNotice> createState() => _ChangeNoticeState();
}

class _ChangeNoticeState extends ConsumerState<ChangeNotice> with Pressing {
  Future<void> _takeBack() => press(() async {
    final words = context.words;
    final messages = ref.read(messageProvider.notifier);
    final changes = ref.read(appointmentChangesProvider);
    if (!await changes.takeBack(widget.change)) {
      messages.say(Message(words.patientAppTakeBackLate));
    }
  });

  @override
  Widget build(BuildContext context) {
    final words = context.words;
    final change = widget.change;
    if (change.refused != null) {
      final (title, text) = words.refusalOf(change);
      return ShifaNotice(
        tone: ShifaStatusTone.danger,
        glyph: ShifaGlyphs.error,
        title: title,
        text: text,
        action: ButtonRow(
          children: [
            ShifaButton(
              label: words.patientAppUnderstood,
              onPressed: () => unawaited(
                ref.read(appointmentChangesProvider).acknowledge(change),
              ),
            ),
          ],
        ),
      );
    }
    final cancel = change.change == Change.cancel;
    return Stacked(
      gap: context.shifa.spacing.space5,
      children: [
        ShifaNotice(
          tone: ShifaStatusTone.warning,
          glyph: ShifaGlyphs.offline,
          title: cancel
              ? words.patientAppCancelQueuedTitle
              : words.patientAppConfirmQueuedTitle,
          text: !cancel
              ? words.patientAppConfirmQueuedText
              : switch (widget.until) {
                  null => words.patientAppCancelQueuedText,
                  final until => words.patientAppCancelQueuedUntil(when: until),
                },
        ),
        if (cancel)
          MainButton.second(
            words.patientAppCancelTakeBack,
            () => unawaited(_takeBack()),
            busy: busy,
          ),
      ],
    );
  }
}
