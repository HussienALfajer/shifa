// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'appointment_allowed.dart';
import 'appointment_detail_patient.dart';
import 'appointment_doctor.dart';
import 'appointment_end_reason.dart';
import 'appointment_history_entry.dart';
import 'appointment_online.dart';
import 'appointment_queue.dart';
import 'appointment_reply.dart';
import 'appointment_room.dart';
import 'appointment_source.dart';
import 'appointment_status.dart';
import 'appointment_type_ref.dart';
import 'confirmed_via.dart';
import 'decline_reason.dart';
import 'freed_place.dart';
import 'late_arrival.dart';
import 'queue_day_refusal.dart';
import 'similar_chart.dart';
import 'waiting_approval.dart';

part 'cancelled_appointment.g.dart';

@JsonSerializable()
class CancelledAppointment {
  const CancelledAppointment({
    required this.allowed,
    required this.approval,
    required this.branchId,
    required this.cancelReason,
    required this.cancelledAt,
    required this.cancelledByName,
    required this.clinicPhone,
    required this.confirmedVia,
    required this.dayRefusal,
    required this.declineReason,
    required this.doctor,
    required this.end,
    required this.freed,
    required this.history,
    required this.id,
    required this.lateArrival,
    required this.note,
    required this.online,
    required this.overbooked,
    required this.patient,
    required this.queue,
    required this.reply,
    required this.room,
    required this.similar,
    required this.source,
    required this.start,
    required this.status,
    required this.type,
    required this.updatedAt,
  });

  factory CancelledAppointment.fromJson(Map<String, Object?> json) =>
      _$CancelledAppointmentFromJson(json);

  final AppointmentAllowed allowed;
  @JsonKey(includeIfNull: true)
  final WaitingApproval? approval;
  final String branchId;
  @JsonKey(includeIfNull: true)
  final AppointmentEndReason? cancelReason;
  @JsonKey(includeIfNull: true)
  final DateTime? cancelledAt;
  @JsonKey(includeIfNull: true)
  final String? cancelledByName;
  @JsonKey(includeIfNull: true)
  final String? clinicPhone;
  @JsonKey(includeIfNull: true)
  final ConfirmedVia? confirmedVia;
  @JsonKey(includeIfNull: true)
  final QueueDayRefusal? dayRefusal;
  @JsonKey(includeIfNull: true)
  final DeclineReason? declineReason;
  final AppointmentDoctor doctor;
  final DateTime end;
  @JsonKey(includeIfNull: true)
  final FreedPlace? freed;
  final List<AppointmentHistoryEntry> history;
  final String id;
  @JsonKey(includeIfNull: true)
  final LateArrival? lateArrival;
  @JsonKey(includeIfNull: true)
  final String? note;
  @JsonKey(includeIfNull: true)
  final AppointmentOnline? online;
  final bool overbooked;
  final AppointmentDetailPatient patient;
  @JsonKey(includeIfNull: true)
  final AppointmentQueue? queue;
  @JsonKey(includeIfNull: true)
  final AppointmentReply? reply;
  @JsonKey(includeIfNull: true)
  final AppointmentRoom? room;
  @JsonKey(includeIfNull: true)
  final SimilarChart? similar;
  final AppointmentSource source;
  final DateTime start;
  final AppointmentStatus status;
  final AppointmentTypeRef type;
  final DateTime updatedAt;

  Map<String, Object?> toJson() => _$CancelledAppointmentToJson(this);
}
