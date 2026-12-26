import 'package:api_client_dart/api_client_dart.dart' as api;
import 'package:flutter/foundation.dart';
import 'package:patient_app/src/data/doctors/doctors.dart';
import 'package:patient_app/src/data/doctors/free_time.dart';
import 'package:patient_app/src/data/doctors/pages.dart';
import 'package:patient_app/src/data/family/family_person.dart';
import 'package:patient_app/src/data/store/patient_store.dart';

/// How an appointment stands.
enum AppointmentState {
  /// Booked.
  booked,

  /// The clinic has not approved it yet.
  waiting,

  /// The clinic did not approve it.
  declined,

  /// The clinic did not answer in time.
  unanswered,

  /// Called off.
  cancelled,

  /// Over, whatever became of it.
  past,
}

/// What may be done with an appointment now, as the server says.
enum AppointmentAct {
  /// To another time.
  move,

  /// Call it off, or withdraw a request.
  cancel,

  /// The same again.
  rebook,

  /// The clinic's phone.
  call,

  /// Say that one comes.
  confirm,

  /// «سجّل وصولي».
  checkIn,

  /// The branch is on the map.
  directions,

  /// Today's live turn.
  follow,
}

/// Who called an appointment off.
enum Canceller {
  /// The patient.
  patient,

  /// The clinic.
  clinic,

  /// Nobody by hand.
  system,
}

/// Why a clinic did not take a request.
enum DeclineReason {
  /// The doctor is away.
  doctorAway,

  /// Another doctor suits better.
  otherDoctor,

  /// It asks to be called.
  callUs,

  /// The day is full.
  dayFull;

  /// From the server's model.
  static DeclineReason? of(api.DeclineReason? reason) => switch (reason) {
    api.DeclineReason.doctorUnavailable => doctorAway,
    api.DeclineReason.otherDoctor => otherDoctor,
    api.DeclineReason.callUs => callUs,
    api.DeclineReason.dayFull => dayFull,
    _ => null,
  };
}

/// Where an appointment is.
@immutable
class VisitPlace {
  /// At [clinic].
  const new({
    required this.clinic,
    required this.branch,
    this.clinicAddress,
    this.branchSlug,
    this.street,
    this.landmark,
    this.phone,
    this.pin,
  });

  /// From the server's models.
  factory of(api.BookingClinic clinic, api.BookingBranch branch) => VisitPlace(
    clinic: clinic.name,
    clinicAddress: clinic.address,
    branch: branch.name,
    branchSlug: branch.slug,
    street: branch.address,
    landmark: branch.landmark,
    phone: branch.phone ?? clinic.phone,
    pin: switch (branch.pin) {
      null => null,
      final pin => (lat: pin.lat.toDouble(), lng: pin.lng.toDouble()),
    },
  );

  /// The clinic's name.
  final String clinic;

  /// Its address on the site; null while it has no page.
  final String? clinicAddress;

  /// The branch's name.
  final String branch;

  /// The branch's address under the clinic's.
  final String? branchSlug;

  /// The street and the building.
  final String? street;

  /// What it is near.
  final String? landmark;

  /// The branch's phone, or the clinic's.
  final String? phone;

  /// On the map.
  final MapPin? pin;
}

/// The doctor of an appointment.
@immutable
class VisitDoctor {
  /// The doctor [name].
  const new({required this.name, this.slug, this.specialty});

  /// From the server's model.
  factory of(api.MyDoctor doctor) => VisitDoctor(
    name: doctor.name,
    slug: doctor.slug,
    specialty: Specialty.of(doctor.specialty),
  );

  /// As the clinic writes it.
  final String name;

  /// Of their page; null once they are not listed.
  final String? slug;

  /// What they treat.
  final Specialty? specialty;
}

/// A number in a day's queue.
@immutable
class VisitNumber {
  /// The [number], called at about [expectedAt].
  const new({
    required this.shift,
    required this.number,
    required this.expectedAt,
  });

  /// From the server's model.
  factory of(api.BookingQueue queue) => VisitNumber(
    shift: QueueShift(queue.date, queue.shiftId),
    number: queue.number,
    expectedAt: queue.expectedAt,
  );

  /// Of which day and shift.
  final QueueShift shift;

  /// The number.
  final int number;

  /// About when.
  final DateTime expectedAt;
}

/// A move that was asked for: the appointment keeps its time meanwhile.
@immutable
class AskedMove {
  /// To [startsAt].
  const new({
    required this.state,
    required this.startsAt,
    required this.decideBy,
    this.reason,
  });

  /// From the server's model.
  factory of(api.MyMove move) => AskedMove(
    state: switch (move.state) {
      api.MyMoveState.waiting => AppointmentState.waiting,
      api.MyMoveState.declined => AppointmentState.declined,
      _ => AppointmentState.unanswered,
    },
    startsAt: move.startsAt,
    decideBy: move.decideBy,
    reason: DeclineReason.of(move.reason),
  );

  /// [AppointmentState.waiting], declined or unanswered.
  final AppointmentState state;

  /// The time asked for.
  final DateTime startsAt;

  /// Until when the clinic answers.
  final DateTime decideBy;

  /// Why not.
  final DeclineReason? reason;
}

/// One appointment of the family, whoever booked it.
@immutable
class Appointment {
  /// The appointment [id].
  const new({
    required this.id,
    required this.personId,
    required this.givenName,
    required this.fullName,
    required this.relation,
    required this.place,
    required this.doctor,
    required this.typeId,
    required this.typeName,
    required this.minutes,
    required this.startsAt,
    required this.number,
    required this.fee,
    required this.state,
    required this.allowed,
    required this.updatedAt,
    this.cancelledBy,
    this.move,
    this.decideBy,
    this.reason,
    this.changeUntil,
    this.movesLeft = 0,
    this.bring,
    this.confirmedAt,
    this.movedFrom,
    this.unavailable = false,
    this.papers = 0,
  });

  /// Reads the server's own JSON, also as the store kept it.
  factory fromJson(Json json) =>
      Appointment.of(api.MyAppointment.fromJson(json));

  /// From the server's model.
  factory of(api.MyAppointment item) {
    final name = item.person.name;
    return Appointment(
      id: item.id,
      personId: item.person.id,
      givenName: name.given,
      fullName: [name.given, ?name.father, name.family].join(' '),
      relation: relationOf(item.person.relation),
      place: VisitPlace.of(item.clinic, item.branch),
      doctor: VisitDoctor.of(item.doctor),
      typeId: item.type.id,
      typeName: item.type.name,
      minutes: item.type.minutes,
      startsAt: item.startsAt,
      number: switch (item.queue) {
        null => null,
        final queue => VisitNumber.of(queue),
      },
      fee: ShownFee.of(item.fee),
      state: switch (item.state) {
        api.MyAppointmentState.waitingApproval => AppointmentState.waiting,
        api.MyAppointmentState.declined => AppointmentState.declined,
        api.MyAppointmentState.unanswered => AppointmentState.unanswered,
        api.MyAppointmentState.cancelled => AppointmentState.cancelled,
        api.MyAppointmentState.past => AppointmentState.past,
        _ => AppointmentState.booked,
      },
      allowed: {for (final act in item.allowed) ?_acts[act]},
      updatedAt: item.updatedAt,
      cancelledBy: switch (item.endedBy) {
        api.EndedBy.patient => Canceller.patient,
        api.EndedBy.clinic => Canceller.clinic,
        null => null,
        _ => Canceller.system,
      },
      move: switch (item.move) {
        null => null,
        final move => AskedMove.of(move),
      },
      decideBy: item.decideBy,
      reason: DeclineReason.of(item.reason),
      changeUntil: item.changeUntil,
      movesLeft: item.movesLeft,
      bring: item.bring,
      confirmedAt: item.confirmed?.at,
      movedFrom: item.movedByClinic?.from,
      unavailable: item.unavailable,
      papers: item.papers,
    );
  }

  static const Map<api.MyAppointmentAct, AppointmentAct> _acts = {
    api.MyAppointmentAct.move: AppointmentAct.move,
    api.MyAppointmentAct.cancel: AppointmentAct.cancel,
    api.MyAppointmentAct.rebook: AppointmentAct.rebook,
    api.MyAppointmentAct.call: AppointmentAct.call,
    api.MyAppointmentAct.confirm: AppointmentAct.confirm,
    api.MyAppointmentAct.checkIn: AppointmentAct.checkIn,
    api.MyAppointmentAct.directions: AppointmentAct.directions,
    api.MyAppointmentAct.follow: AppointmentAct.follow,
  };

  /// The server's id.
  final String id;

  /// Whose; null of a booking this account did not make.
  final String? personId;

  /// «سلمى».
  final String givenName;

  /// «سلمى خالد العمر».
  final String fullName;

  /// What the holder calls them.
  final Relation relation;

  /// Where.
  final VisitPlace place;

  /// Whom.
  final VisitDoctor doctor;

  /// Which kind of visit.
  final String typeId;

  /// Its name.
  final String typeName;

  /// How long.
  final int minutes;

  /// The time, or a number's expected time.
  final DateTime startsAt;

  /// The number, where patients are seen by number.
  final VisitNumber? number;

  /// As it was shown at booking.
  final ShownFee fee;

  /// How it stands.
  final AppointmentState state;

  /// What may be done now.
  final Set<AppointmentAct> allowed;

  /// Sent back with a change, so that nothing unseen is changed.
  final DateTime updatedAt;

  /// Who called it off.
  final Canceller? cancelledBy;

  /// A move asked for.
  final AskedMove? move;

  /// Until when the clinic answers a request.
  final DateTime? decideBy;

  /// Why the clinic did not take it.
  final DeclineReason? reason;

  /// Until when the patient changes it here; null of a number.
  final DateTime? changeUntil;

  /// How often it can still be moved here.
  final int movesLeft;

  /// What to have in hand.
  final String? bring;

  /// When the patient said that they come.
  final DateTime? confirmedAt;

  /// Its time before the clinic moved it.
  final DateTime? movedFrom;

  /// The clinic left or is suspended.
  final bool unavailable;

  /// Papers of its visit in «ملفي».
  final int papers;

  /// Whether it is still to come: booked, or waiting for the clinic.
  bool get stands =>
      state == AppointmentState.booked || state == AppointmentState.waiting;

  /// Whether [act] is offered now.
  bool can(AppointmentAct act) => allowed.contains(act);
}
