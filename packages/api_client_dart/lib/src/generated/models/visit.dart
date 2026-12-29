// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'addendum.dart';
import 'alert_chip.dart';
import 'applied_bundle.dart';
import 'attachment_summary.dart';
import 'clinical_action.dart';
import 'dental_in_note.dart';
import 'diagnosis.dart';
import 'mouth_access.dart';
import 'patient_head.dart';
import 'visit_appointment.dart';
import 'visit_chart_summary.dart';
import 'visit_doctor.dart';
import 'visit_follow_up.dart';
import 'visit_note_section.dart';
import 'visit_planned_follow_up.dart';
import 'visit_prescription.dart';
import 'visit_service.dart';
import 'visit_signed.dart';
import 'visit_state.dart';
import 'visit_template.dart';
import 'visit_type.dart';
import 'vitals_set.dart';

part 'visit.g.dart';

@JsonSerializable()
class Visit {
  const Visit({
    required this.addenda,
    required this.alerts,
    required this.allowed,
    required this.appointment,
    required this.attachments,
    required this.branchId,
    required this.bundles,
    required this.createdAt,
    required this.dentalInNote,
    required this.diagnoses,
    required this.doctor,
    required this.empty,
    required this.followUp,
    required this.id,
    required this.own,
    required this.patient,
    required this.plannedFollowUp,
    required this.prescriptions,
    required this.reasonForVisit,
    required this.sections,
    required this.services,
    required this.servicesVersion,
    required this.signed,
    required this.state,
    required this.summary,
    required this.supportSession,
    required this.teeth,
    required this.template,
    required this.timeZone,
    required this.updatedAt,
    required this.version,
    required this.visitType,
    required this.vitals,
  });

  factory Visit.fromJson(Map<String, Object?> json) => _$VisitFromJson(json);

  final List<Addendum> addenda;
  final List<AlertChip> alerts;
  final List<ClinicalAction> allowed;
  @JsonKey(includeIfNull: true)
  final VisitAppointment? appointment;
  final List<AttachmentSummary> attachments;
  final String branchId;
  final List<AppliedBundle> bundles;
  final DateTime createdAt;
  final List<DentalInNote> dentalInNote;
  final List<Diagnosis> diagnoses;
  final VisitDoctor doctor;
  final bool empty;
  @JsonKey(includeIfNull: true)
  final VisitFollowUp? followUp;
  final String id;
  final bool own;
  final PatientHead patient;
  @JsonKey(includeIfNull: true)
  final VisitPlannedFollowUp? plannedFollowUp;
  final List<VisitPrescription> prescriptions;
  @JsonKey(includeIfNull: true)
  final String? reasonForVisit;
  final List<VisitNoteSection> sections;
  final List<VisitService> services;
  final String servicesVersion;
  @JsonKey(includeIfNull: true)
  final VisitSigned? signed;
  final VisitState state;
  final VisitChartSummary summary;
  final bool supportSession;
  @JsonKey(includeIfNull: true)
  final MouthAccess? teeth;
  final VisitTemplate template;
  final String timeZone;
  final DateTime updatedAt;
  final int version;
  final VisitType visitType;
  final List<VitalsSet> vitals;

  Map<String, Object?> toJson() => _$VisitToJson(this);
}
