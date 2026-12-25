import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:patient_app/src/app/booking.dart';
import 'package:patient_app/src/app/family.dart';
import 'package:patient_app/src/app/providers.dart';
import 'package:patient_app/src/app/routes.dart';
import 'package:patient_app/src/core/phone_number.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/screens/doctor/doctor_words.dart';
import 'package:patient_app/src/screens/page.dart';
import 'package:patient_app/src/screens/when.dart';
import 'package:patient_app/src/screens/words.dart';
import 'package:shifa_ui/shifa_ui.dart';

/// How long the time is still held at [now]; null when none is.
Duration? holdLeft(BookingState state, DateTime now) {
  final left = state.endsAt?.difference(now);
  return left == null || left.isNegative ? null : left;
}

/// A step of the booking: which of the four it is, what it asks, and how
/// long the time is held.
class BookPage extends ConsumerWidget {
  /// Step [step] of four; no bar without one.
  const new({
    required this.children,
    this.step,
    this.foot = const [],
    this.held = false,
    this.byNumber,
    super.key,
  });

  /// Whether a number is booked; as chosen so far unless said.
  final bool? byNumber;

  /// From 1.
  final int? step;

  /// What scrolls.
  final List<Widget> children;

  /// The buttons.
  final List<Widget> foot;

  /// Whether the foot begins with the time left.
  final bool held;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final state = ref.watch(bookingProvider);
    final left = held ? holdLeft(state, ref.read(nowProvider)()) : null;
    final byNumber = this.byNumber ?? state.pick?.isNumber ?? false;
    final time = left == null ? '' : ltr(minutesText(left));
    return AppPage(
      title: byNumber
          ? words.patientAppBookNumberTitle
          : words.patientAppBookTitle,
      band: words.patientAppBookOffline,
      onBack: () => leaveOrBack(context, ref),
      foot: [
        if (left != null)
          Say.strong(
            byNumber
                ? words.patientAppHoldNumber(time: time)
                : words.patientAppHoldTime(time: time),
            centred: true,
          ),
        ...foot,
      ],
      children: [
        if (step case final step?)
          ShifaStepBar(
            step: step,
            of: 4,
            label: words.patientAppBookStep(step: '$step', of: '4'),
          ),
        ...children,
      ],
    );
  }
}

/// One step back, or out of the booking.
void leaveOrBack(BuildContext context, WidgetRef ref) {
  final booking = ref.read(bookingProvider.notifier);
  if (booking.back()) return;
  unawaited(booking.leave());
  goBack(context, fallback: Routes.search);
}

/// «4:31».
String minutesText(Duration left) =>
    '${left.inMinutes}:${'${left.inSeconds % 60}'.padLeft(2, '0')}';

/// What is being booked: when, whom and where.
class BookSummary extends ConsumerWidget {
  /// Of the booking under way.
  const new({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final words = context.words;
    final state = ref.watch(bookingProvider);
    final now = ref.read(nowProvider)();
    final page = state.page!;
    final pick = state.pick!;
    final at = pick.when;
    final number = state.review?.number?.number ?? pick.number;
    final expected = pick.isNumber ? numberTimeOf(state) : null;
    return ShifaPanel(
      child: Stacked(
        gap: context.shifa.spacing.space1,
        children: [
          if (at != null)
            Say.heading(
              pick.isNumber && number != null
                  ? words.numberOn(at, number, now)
                  : appointmentWhen(words, at, now),
            ),
          if (expected != null)
            Say.quiet(
              words.patientAppNumberExpected(time: words.clock(expected)),
            ),
          Say.quiet(
            [
              page.doctor.name,
              words.specialtyName(page.doctor.specialty),
            ].where((part) => part.isNotEmpty).join(' · '),
          ),
          Say.quiet(words.clinicAt(page.doctor.clinic, page.branch?.name)),
        ],
      ),
    );
  }
}

/// About when the number of [state] is called, as last heard.
DateTime? numberTimeOf(BookingState state) =>
    state.review?.number?.expectedAt ??
    state.hold?.expectedAt ??
    state.pick?.expectedAt;

/// Whom the booking is for: the person's own words.
class Whom {
  /// Of [state], from the family in [ref].
  new(WidgetRef ref, BookingState state)
    : person = ref.watch(familyProvider).value?.person(state.personId ?? ''),
      _name = state.review?.givenName;

  /// Who; null while the family is not known.
  final FamilyPerson? person;
  final String? _name;

  /// «سلمى».
  String get name => person?.name.given ?? _name ?? '';

  /// `self`, `f` or `m`.
  String get key => switch (person) {
    null => 'm',
    final person when person.isHolder => 'self',
    final person => person.female ? 'f' : 'm',
  };
}

/// The clinic's phone, wherever it is known from.
String? clinicPhoneOf(BookingState state) => switch (state.stop) {
  ByPhoneStop(:final phone?) => phone,
  _ => state.review?.phone ?? state.page?.phone,
};
