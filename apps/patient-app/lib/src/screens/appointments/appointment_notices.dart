import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/l10n/generated/app_words.dart';
import 'package:patient_app/src/screens/appointments/appointment_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// The top of an appointment: when, how it stands, whose, and with whom.
class AppointmentHead extends ConsumerWidget {
  /// Of [item].
  const new(this.item, {this.badge, super.key});

  /// Which.
  final Appointment item;

  /// How it stands.
  final ShifaBadge? badge;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final spacing = context.shifa.spacing;
    return Stacked(
      gap: spacing.space4,
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: spacing.space3,
          runSpacing: spacing.space2,
          children: [
            Say.title(words.whenOf(item, ref.watch(nowProvider)())),
            ?badge,
          ],
        ),
        Row(
          spacing: spacing.space3,
          children: [
            ShifaAvatar(name: item.fullName, decorative: true),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Say.strong(item.fullName),
                  Say.quiet(words.doctorOf(item)),
                ],
              ),
            ),
          ],
        ),
      ],
    );
  }
}

/// What there is to know about [item] at [now]; [changing] while a change of
/// it is on its way.
List<Widget> appointmentNotices(
  AppWords words,
  Appointment item,
  DateTime now, {
  required bool changing,
}) {
  Widget note(
    String title,
    String? text, {
    ShifaGlyphData glyph = ShifaGlyphs.info,
    ShifaStatusTone tone = ShifaStatusTone.info,
  }) => ShifaNotice(tone: tone, glyph: glyph, title: title, text: text);

  if (item.unavailable) {
    return [
      note(
        words.patientAppUnavailableTitle,
        [
          words.patientAppUnavailableText,
          if (item.place.phone case final phone?) phoneText(phone),
        ].join(' '),
        glyph: ShifaGlyphs.phone,
        tone: ShifaStatusTone.warning,
      ),
    ];
  }
  final reason = switch (item.reason) {
    null => null,
    final reason => words.patientAppDeclineReason(reason: reason.name),
  };
  switch (item.state) {
    case AppointmentState.waiting:
      return [
        if (item.decideBy case final by? when !changing)
          Consumer(
            builder: (context, ref, _) => note(
              words.patientAppApprovalTitle(when: words.until(by, now)),
              words.patientAppApprovalText(
                who: whoOf(ref.watch(familyProvider).value, item),
                name: item.givenName,
              ),
              glyph: ShifaGlyphs.clock,
            ),
          ),
      ];
    case AppointmentState.declined:
      return [
        note(
          reason == null
              ? words.patientAppStateDeclined
              : words.patientAppClinicReason,
          reason ?? words.patientAppDeclinedText,
        ),
      ];
    case AppointmentState.unanswered:
      return [
        note(words.patientAppUnansweredTitle, words.patientAppUnansweredText),
      ];
    case AppointmentState.cancelled:
      return [
        if (item.cancelledBy == Canceller.clinic)
          note(
            words.patientAppByClinicTitle,
            reason ?? words.patientAppByClinicText,
            tone: ShifaStatusTone.warning,
          )
        else
          Say.quiet(
            words.patientAppCancelledAt(when: words.at(item.updatedAt, now)),
          ),
      ];
    case AppointmentState.past:
      return const [];
    case AppointmentState.booked:
  }
  if (changing) return const [];
  final until = item.changeUntil;
  final late = until != null && !now.isBefore(until);
  return [
    if (item.movedFrom case final from? when item.confirmedAt == null)
      note(
        words.patientAppMovedTitle,
        words.patientAppMovedText(
          from: words.exact(from),
          to: words.exact(item.startsAt),
        ),
        glyph: ShifaGlyphs.calendar,
        tone: ShifaStatusTone.warning,
      ),
    if (item.move case final move?)
      if (move.state == AppointmentState.waiting)
        note(
          words.patientAppMoveAsked(when: words.at(move.startsAt, now)),
          words.patientAppMoveAskedText(until: words.until(move.decideBy, now)),
          glyph: ShifaGlyphs.clock,
        )
      else
        note(
          move.state == AppointmentState.declined
              ? words.patientAppMoveNoTitle
              : words.patientAppMoveUnansweredTitle,
          [
            if (move.reason case final reason?)
              words.patientAppDeclineReason(reason: reason.name),
            words.patientAppMoveNoText(when: words.at(item.startsAt, now)),
          ].join(' '),
          tone: ShifaStatusTone.warning,
        ),
    if (late)
      note(
        words.patientAppLateTitle,
        words.patientAppLateText(when: words.until(until, now)),
        glyph: ShifaGlyphs.phone,
      )
    else if (item.movesLeft == 0 &&
        item.number == null &&
        item.can(AppointmentAct.cancel))
      note(
        words.patientAppMovesUsedTitle,
        words.patientAppMovesUsedText,
        glyph: ShifaGlyphs.phone,
      ),
  ];
}
