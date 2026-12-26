import 'package:flutter/foundation.dart';
import 'package:patient_app/src/api/app_error.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/booking/booking_repository.dart';
import 'package:patient_app/src/data/doctors/doctors_repository.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';
import 'package:patient_app/src/data/doctors/pages.dart';

/// Where the patient stands in booking (board `A11bBook`).
enum BookStep {
  /// Nothing is being booked.
  none,

  /// 1. The kind of visit.
  type,

  /// 2. The time or the number.
  time,

  /// 3. Without an account: the way to one.
  signIn,

  /// 3. For whom.
  who,

  /// 4. What is about to be booked.
  review,

  /// Whether the clinic sees what was said of the person's health.
  share,

  /// Being booked.
  sending,

  /// Booked, or asked for.
  done,
}

/// Why the booking does not go on as it was.
@immutable
sealed class BookStop {
  const new();

  /// What a refusal of the server means; null when it is none of booking's.
  static BookStop? of(RefusedError error) => switch (error.code) {
    'slot_taken' || 'queue_full' => TakenStop([
      if (error.body['nearest'] case final List<Object?> next)
        for (final one in next)
          if (one is Map<String, Object?>) nearestOf(one),
    ]),
    'busy' => const BusyStop(),
    'online_off' => const ByPhoneStop(off: true),
    'call_clinic' => ByPhoneStop(phone: error.body['clinicPhone'] as String?),
    'limit_reached' => _limit(error.body['bookingLimit']),
    'hold_ended' => const OverStop(),
    _ => null,
  };

  static BookStop _limit(Object? limit) {
    final said = limit is Map<String, Object?>
        ? limit
        : const <String, Object?>{};
    if (said['kind'] != 'same_day') {
      return LimitStop(ofAccount: said['kind'] == 'account');
    }
    if (said['own'] case {
      'appointmentId': final String id,
      'startsAt': final String at,
    }) {
      return SameDayStop(appointmentId: id, startsAt: DateTime.tryParse(at));
    }
    return const SameDayStop();
  }
}

/// Somebody was quicker.
final class TakenStop extends BookStop {
  /// The [nearest] free times instead.
  const new(this.nearest);

  /// Up to three.
  final List<Nearest> nearest;
}

/// The minutes the time was kept for are over.
final class OverStop extends BookStop {
  /// Whether the time is [stillFree].
  const new({this.stillFree = false});

  /// Nobody took it meanwhile.
  final bool stillFree;
}

/// The person sees this doctor that day already.
final class SameDayStop extends BookStop {
  /// In the appointment [appointmentId] at [startsAt].
  const new({this.appointmentId, this.startsAt});

  /// Which; null when the server does not say.
  final String? appointmentId;

  /// When.
  final DateTime? startsAt;
}

/// As many coming appointments as the app books.
final class LimitStop extends BookStop {
  /// Of the whole account, or of the person in this clinic.
  const new({required this.ofAccount});

  /// The server's own limits (`PATIENT_BOOKING_RULES`).
  static const personInClinic = 3;

  /// See [personInClinic].
  static const account = 10;

  /// Which.
  final bool ofAccount;

  /// How many that is.
  int get count => ofAccount ? account : personInClinic;
}

/// Only the clinic itself books.
final class ByPhoneStop extends BookStop {
  /// At [phone]; [off] when the clinic stopped online booking for all.
  const new({this.phone, this.off = false});

  /// Its phone; the page's without it.
  final String? phone;

  /// Whether nobody can book online there now.
  final bool off;
}

/// Too many hold times of that day.
final class BusyStop extends BookStop {
  /// Later, or another day.
  const new();
}

/// It was not booked, and the time is still held; or nobody can say yet.
final class FailedStop extends BookStop {
  /// Whether the request never left the phone ([unsent]), or whether it may
  /// be booked all the same ([unknown]).
  const new({this.unsent = false, this.unknown = false});

  /// The server cannot have booked it.
  final bool unsent;

  /// The answer was lost, of this try or of one before it.
  final bool unknown;
}

/// The privacy text changed meanwhile: it is agreed to first.
final class PrivacyStop extends BookStop {
  /// Then it is booked.
  const new();
}

/// A booking under way.
@immutable
class BookingState {
  /// At [step].
  const new({
    this.step = BookStep.none,
    this.page,
    this.types = const [],
    this.fitting,
    this.typeId,
    this.pick,
    this.hold,
    this.endsAt,
    this.personId,
    this.review,
    this.said,
    this.stop,
    this.booked,
    this.lost = false,
  });

  /// Where.
  final BookStep step;

  /// The doctor's page it began on.
  final DoctorPage? page;

  /// The kinds of visit offered.
  final List<VisitType> types;

  /// Those the time tapped on the doctor's page has room for; null when no
  /// time was tapped there.
  final Set<String>? fitting;

  /// The kind chosen.
  final String? typeId;

  /// The time or number chosen.
  final Pick? pick;

  /// It is kept for this phone.
  final HeldTime? hold;

  /// Until when, by the phone's own clock.
  final DateTime? endsAt;

  /// For whom.
  final String? personId;

  /// What is about to be booked.
  final BookingReview? review;

  /// What the clinic would see of the person's health.
  final HealthSaid? said;

  /// Why it does not go on.
  final BookStop? stop;

  /// What was booked.
  final Appointment? booked;

  /// Whether what was kept of it could not be gone on with.
  final bool lost;

  /// The kind chosen.
  VisitType? get type => types.where((type) => type.id == typeId).firstOrNull;

  /// Whether the chosen kind fits the time that was tapped.
  bool get fits => fitting == null || fitting!.contains(typeId);

  /// The doctor, in the branch the patient chose.
  DoctorAt get at => doctorAt(page!);

  /// The same with something changed. A [stop] ends with the next change, and
  /// [free] lets go of the time.
  BookingState but({
    BookStep? step,
    String? typeId,
    Pick? pick,
    HeldTime? hold,
    DateTime? endsAt,
    String? personId,
    BookingReview? review,
    HealthSaid? said,
    BookStop? stop,
    Appointment? booked,
    bool free = false,
  }) => BookingState(
    step: step ?? this.step,
    page: page,
    types: types,
    fitting: fitting,
    typeId: typeId ?? this.typeId,
    pick: pick ?? this.pick,
    hold: free ? null : hold ?? this.hold,
    endsAt: free ? null : endsAt ?? this.endsAt,
    personId: personId ?? this.personId,
    review: review ?? this.review,
    said: said ?? this.said,
    stop: stop,
    booked: booked ?? this.booked,
  );
}

/// How the doctor of [page] is asked for, in its branch.
DoctorAt doctorAt(DoctorPage page) => (
  address: page.doctor.address,
  slug: page.doctor.slug,
  branch: page.branch?.slug,
);
