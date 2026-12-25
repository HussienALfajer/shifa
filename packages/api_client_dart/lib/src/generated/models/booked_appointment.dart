// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'booking_branch.dart';
import 'booking_clinic.dart';
import 'booking_queue.dart';
import 'booking_type.dart';
import 'decline_reason.dart';
import 'ended_by.dart';
import 'fee.dart';
import 'moved_by_clinic.dart';
import 'my_appointment_act.dart';
import 'my_appointment_state.dart';
import 'my_confirmation.dart';
import 'my_doctor.dart';
import 'my_move.dart';
import 'my_person.dart';
import 'opt_in_invite.dart';

part 'booked_appointment.g.dart';

@JsonSerializable()
class BookedAppointment {
  const BookedAppointment({
    required this.allowed,
    required this.appLink,
    required this.branch,
    required this.bring,
    required this.changeUntil,
    required this.clinic,
    required this.confirmed,
    required this.decideBy,
    required this.doctor,
    required this.endedBy,
    required this.fee,
    required this.id,
    required this.move,
    required this.movedByClinic,
    required this.movesLeft,
    required this.optIn,
    required this.papers,
    required this.person,
    required this.queue,
    required this.reason,
    required this.startsAt,
    required this.state,
    required this.type,
    required this.unavailable,
    required this.updatedAt,
  });

  factory BookedAppointment.fromJson(Map<String, Object?> json) =>
      _$BookedAppointmentFromJson(json);

  final List<MyAppointmentAct> allowed;
  @JsonKey(includeIfNull: true)
  final String? appLink;
  final BookingBranch branch;
  @JsonKey(includeIfNull: true)
  final String? bring;
  @JsonKey(includeIfNull: true)
  final DateTime? changeUntil;
  final BookingClinic clinic;
  @JsonKey(includeIfNull: true)
  final MyConfirmation? confirmed;
  @JsonKey(includeIfNull: true)
  final DateTime? decideBy;
  final MyDoctor doctor;
  @JsonKey(includeIfNull: true)
  final EndedBy? endedBy;
  final Fee fee;
  final String id;
  @JsonKey(includeIfNull: true)
  final MyMove? move;
  @JsonKey(includeIfNull: true)
  final MovedByClinic? movedByClinic;
  final int movesLeft;
  @JsonKey(includeIfNull: true)
  final OptInInvite? optIn;
  final int papers;
  final MyPerson person;
  @JsonKey(includeIfNull: true)
  final BookingQueue? queue;
  @JsonKey(includeIfNull: true)
  final DeclineReason? reason;
  final DateTime startsAt;
  final MyAppointmentState state;
  final BookingType type;
  final bool unavailable;
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$BookedAppointmentToJson(this);
}
