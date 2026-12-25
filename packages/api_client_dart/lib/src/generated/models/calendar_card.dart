// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'appointment_doctor.dart';
import 'appointment_queue.dart';
import 'appointment_reply.dart';
import 'appointment_room.dart';
import 'appointment_source.dart';
import 'appointment_status.dart';
import 'appointment_type_ref.dart';
import 'calendar_patient.dart';
import 'confirmed_via.dart';
import 'waiting_approval.dart';

part 'calendar_card.g.dart';

@JsonSerializable()
class CalendarCard {
  const CalendarCard({
    required this.approval,
    required this.branchId,
    required this.confirmedVia,
    required this.doctor,
    required this.end,
    required this.id,
    required this.overbooked,
    required this.patient,
    required this.queue,
    required this.reply,
    required this.room,
    required this.source,
    required this.start,
    required this.status,
    required this.type,
    required this.updatedAt,
    this.similar,
  });

  factory CalendarCard.fromJson(Map<String, Object?> json) =>
      _$CalendarCardFromJson(json);

  @JsonKey(includeIfNull: true)
  final WaitingApproval? approval;
  final String branchId;
  @JsonKey(includeIfNull: true)
  final ConfirmedVia? confirmedVia;
  final AppointmentDoctor doctor;
  final DateTime end;
  final String id;
  final bool overbooked;
  final CalendarPatient patient;
  @JsonKey(includeIfNull: true)
  final AppointmentQueue? queue;
  @JsonKey(includeIfNull: true)
  final AppointmentReply? reply;
  @JsonKey(includeIfNull: true)
  final AppointmentRoom? room;
  @JsonKey(includeIfNull: false)
  final bool? similar;
  final AppointmentSource source;
  final DateTime start;
  final AppointmentStatus status;
  final AppointmentTypeRef type;
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$CalendarCardToJson(this);
}
