import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:patient_app/src/api/answers.dart';
import 'package:patient_app/src/data/appointments/appointment.dart';
import 'package:patient_app/src/data/doctors/doctors.dart';
import 'package:patient_app/src/data/doctors/doctors_repository.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';

/// What the patient picked: a time, or the next number of a queue.
@immutable
class Pick {
  /// The time [at].
  const new time(DateTime this.at)
    : shift = null,
      number = null,
      expectedAt = null,
      now = null;

  /// The next number of [shift].
  const new number(
    QueueShift this.shift, {
    this.number,
    this.expectedAt,
    this.now,
  }) : at = null;

  /// The time; null of a number.
  final DateTime? at;

  /// The queue; null of a time.
  final QueueShift? shift;

  /// As it stands: the booking's answer carries the one given.
  final int? number;

  /// About when the number is called.
  final DateTime? expectedAt;

  /// The number in the room now.
  final int? now;

  /// Whether it is a number.
  bool get isNumber => shift != null;

  /// When, or about when.
  DateTime? get when => at ?? expectedAt;
}

/// A time that is kept for this phone while it books.
@immutable
class HeldTime {
  /// Held until [until].
  const new({
    required this.id,
    required this.until,
    required this.extendable,
    required this.held,
    this.number,
    this.expectedAt,
    this.nearest = const [],
  });

  /// From the server's model.
  factory of(api.Hold hold) => HeldTime(
    id: hold.id,
    until: hold.until,
    extendable: hold.extendable,
    held: hold.state == api.HoldState.held,
    number: hold.number,
    expectedAt: hold.expectedAt,
    nearest: [for (final next in hold.nearest) Nearest.of(next)],
  );

  /// The server's id.
  final String id;

  /// By the server's clock, in UTC.
  final DateTime until;

  /// Whether more minutes can be asked for.
  final bool extendable;

  /// Whether it still is.
  final bool held;

  /// The number, as it stood.
  final int? number;

  /// About when the number is called.
  final DateTime? expectedAt;

  /// The nearest free times once it is not held.
  final List<Nearest> nearest;
}

/// What is about to be booked, in full.
@immutable
class BookingReview {
  /// For [givenName].
  const new({
    required this.givenName,
    required this.fullName,
    required this.fee,
    required this.needsApproval,
    required this.askShareHealth,
    this.changeUntil,
    this.decideBy,
    this.arriveBefore,
    this.bring,
    this.phone,
    this.number,
  });

  /// From the server's model.
  factory of(api.BookingReview review) {
    final name = review.person.name;
    return BookingReview(
      givenName: name.given,
      fullName: [name.given, ?name.father, name.family].join(' '),
      fee: ShownFee.of(review.fee),
      needsApproval: review.needsApproval,
      askShareHealth: review.askShareHealth,
      changeUntil: review.changeUntil,
      decideBy: review.decideBy,
      arriveBefore: switch (review.arriveBefore) {
        null => null,
        final at => review.startsAt.difference(at),
      },
      bring: review.bring,
      phone: review.branch.phone ?? review.clinic.phone,
      number: switch (review.queue) {
        null => null,
        final queue => VisitNumber.of(queue),
      },
    );
  }

  /// «سلمى».
  final String givenName;

  /// «سلمى خالد العمر».
  final String fullName;

  /// The price.
  final ShownFee fee;

  /// Whether the clinic has to agree first.
  final bool needsApproval;

  /// Whether this person's health answers wait for a yes or a no.
  final bool askShareHealth;

  /// Until when it can be changed here; null of a number.
  final DateTime? changeUntil;

  /// Until when the clinic answers.
  final DateTime? decideBy;

  /// How long before the time to be there; null of a number.
  final Duration? arriveBefore;

  /// What to have in hand.
  final String? bring;

  /// The branch's phone.
  final String? phone;

  /// The number the booking takes.
  final VisitNumber? number;
}

/// What a person said of their health, for the question whether to share it.
/// Each is null when nobody answered; an empty list says «لا شيء».
@immutable
class HealthSaid {
  /// The answers.
  const new({this.allergies, this.chronic, this.medicines, this.blood});

  /// From the server's model.
  factory of(api.PersonHealth health) => HealthSaid(
    allergies: _items(health.allergies),
    chronic: _items(health.chronic),
    medicines: _items(health.medicines),
    blood: health.blood == api.BloodGroup.unknown ? null : health.blood?.json,
  );

  static List<String>? _items(api.HealthAnswer? answer) =>
      switch (answer?.says) {
        api.HealthSays.items => answer!.items,
        api.HealthSays.none => const [],
        _ => null,
      };

  /// «بنسلين».
  final List<String>? allergies;

  /// Illnesses that stay.
  final List<String>? chronic;

  /// What they take.
  final List<String>? medicines;

  /// «A+».
  final String? blood;
}

/// Holding a time, looking at the booking and making it.
class BookingRepository {
  /// Asks [_api].
  const new(this._api);

  final api.CoreClient _api;

  /// Keeps [pick] for this phone; whatever it held before is free again.
  Future<HeldTime> hold(DoctorAt at, String typeId, Pick pick) async =>
      HeldTime.of(
        await answerOf(
          _api.publicHoldCreate(
            body: api.CreateHoldRequest(
              address: at.address,
              doctorSlug: at.slug,
              branch: at.branch,
              typeId: typeId,
              startsAt: pick.at,
              queue: switch (pick.shift) {
                null => null,
                final shift => api.HoldQueue(
                  date: shift.date,
                  shiftId: shift.shiftId,
                ),
              },
            ),
          ),
        ),
      );

  /// Whether the hold [id] still stands.
  Future<HeldTime> held(String id) async =>
      HeldTime.of(await answerOf(_api.publicHoldRead(id: id)));

  /// More minutes.
  Future<HeldTime> extend(String id) async =>
      HeldTime.of(await answerOf(_api.publicHoldExtend(id: id)));

  /// Leaves the time to others.
  Future<void> release(String id) => answerOf(_api.publicHoldRelease(id: id));

  /// What booking [holdId] for [personId] means.
  Future<BookingReview> review({
    required String holdId,
    required String personId,
  }) async => BookingReview.of(
    await answerOf(
      _api.patientBookingReview(
        body: api.ReviewBookingRequest(holdId: holdId, personId: personId),
      ),
    ),
  );

  /// Books it, once for each [id]. [booker] is the holder's name when it is
  /// for somebody else.
  Future<Appointment> book({
    required String id,
    required String holdId,
    required String personId,
    required int privacyVersion,
    String? booker,
    bool? shareHealth,
  }) async => Appointment.fromJson(
    plainJson(
      await answerOf(
        _api.patientBookingCreate(
          body: api.ConfirmBookingRequest(
            id: id,
            holdId: holdId,
            personId: personId,
            booker: booker,
            privacyVersion: privacyVersion,
            shareHealth: shareHealth,
          ),
        ),
      ),
    ),
  );

  /// What was said of [personId]'s health.
  Future<HealthSaid> healthOf(String personId) async =>
      HealthSaid.of(await answerOf(_api.patientHealth(id: personId)));
}
