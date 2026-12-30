// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'appointment_reply.dart';
import 'appointment_source.dart';
import 'appointment_status.dart';
import 'arrived_by.dart';
import 'confirmed_via.dart';
import 'emergency_reason.dart';
import 'no_show_by.dart';
import 'queue_entry_invoice.dart';
import 'queue_entry_patient.dart';
import 'queue_entry_type.dart';
import 'queue_entry_visit.dart';
import 'queue_mark.dart';
import 'waiting_approval.dart';

part 'queue_entry.g.dart';

@JsonSerializable()
class QueueEntry {
  const QueueEntry({
    required this.ahead,
    required this.appointmentId,
    required this.approval,
    required this.arrivedAt,
    required this.arrivedBy,
    required this.calledAt,
    required this.confirmedVia,
    required this.emergencyReason,
    required this.expectedAt,
    required this.inRoomSince,
    required this.marks,
    required this.noShowAt,
    required this.noShowBy,
    required this.patient,
    required this.recallCount,
    required this.reply,
    required this.slotStart,
    required this.source,
    required this.status,
    required this.ticketNumber,
    required this.type,
    this.invoice,
    this.invoices,
    this.similar,
    this.visit,
  });

  factory QueueEntry.fromJson(Map<String, Object?> json) =>
      _$QueueEntryFromJson(json);

  @JsonKey(includeIfNull: true)
  final int? ahead;
  final String appointmentId;
  @JsonKey(includeIfNull: true)
  final WaitingApproval? approval;
  @JsonKey(includeIfNull: true)
  final DateTime? arrivedAt;
  @JsonKey(includeIfNull: true)
  final ArrivedBy? arrivedBy;
  @JsonKey(includeIfNull: true)
  final DateTime? calledAt;
  @JsonKey(includeIfNull: true)
  final ConfirmedVia? confirmedVia;
  @JsonKey(includeIfNull: true)
  final EmergencyReason? emergencyReason;
  @JsonKey(includeIfNull: true)
  final DateTime? expectedAt;
  @JsonKey(includeIfNull: true)
  final DateTime? inRoomSince;
  @JsonKey(includeIfNull: false)
  final QueueEntryInvoice? invoice;
  @JsonKey(includeIfNull: false)
  final List<QueueEntryInvoice>? invoices;
  final List<QueueMark> marks;
  @JsonKey(includeIfNull: true)
  final DateTime? noShowAt;
  @JsonKey(includeIfNull: true)
  final NoShowBy? noShowBy;
  final QueueEntryPatient patient;
  final int recallCount;
  @JsonKey(includeIfNull: true)
  final AppointmentReply? reply;
  @JsonKey(includeIfNull: false)
  final bool? similar;
  @JsonKey(includeIfNull: true)
  final DateTime? slotStart;
  final AppointmentSource source;
  final AppointmentStatus status;
  @JsonKey(includeIfNull: true)
  final int? ticketNumber;
  final QueueEntryType type;
  @JsonKey(includeIfNull: false)
  final QueueEntryVisit? visit;

  Map<String, Object?> toJson() => _$QueueEntryToJson(this);
}
