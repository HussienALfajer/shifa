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
import 'confirmed_via.dart';
import 'nearest_free.dart';
import 'needs_moving_cause.dart';
import 'needs_moving_patient.dart';
import 'waiting_approval.dart';

part 'needs_moving_item.g.dart';

@JsonSerializable()
class NeedsMovingItem {
  const NeedsMovingItem({
    required this.approval,
    required this.branchId,
    required this.cause,
    required this.causeAt,
    required this.causeDetail,
    required this.confirmedVia,
    required this.doctor,
    required this.end,
    required this.id,
    required this.nearest,
    required this.overbooked,
    required this.past,
    required this.patient,
    required this.queue,
    required this.reply,
    required this.room,
    required this.source,
    required this.start,
    required this.status,
    required this.type,
    required this.updatedAt,
  });

  factory NeedsMovingItem.fromJson(Map<String, Object?> json) =>
      _$NeedsMovingItemFromJson(json);

  @JsonKey(includeIfNull: true)
  final WaitingApproval? approval;
  final String branchId;
  final NeedsMovingCause cause;
  final DateTime causeAt;
  @JsonKey(includeIfNull: true)
  final String? causeDetail;
  @JsonKey(includeIfNull: true)
  final ConfirmedVia? confirmedVia;
  final AppointmentDoctor doctor;
  final DateTime end;
  final String id;
  @JsonKey(includeIfNull: true)
  final NearestFree? nearest;
  final bool overbooked;
  final bool past;
  final NeedsMovingPatient patient;
  @JsonKey(includeIfNull: true)
  final AppointmentQueue? queue;
  @JsonKey(includeIfNull: true)
  final AppointmentReply? reply;
  @JsonKey(includeIfNull: true)
  final AppointmentRoom? room;
  final AppointmentSource source;
  final DateTime start;
  final AppointmentStatus status;
  final AppointmentTypeRef type;
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$NeedsMovingItemToJson(this);
}
